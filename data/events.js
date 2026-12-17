import {statusBlock} from './availability.js';
import {midnight, zoneOrUTC} from '../public/js/zones.js';
import {DateTime} from 'luxon';
import { ObjectId } from 'mongodb';
import { events, users, groups } from '../config/mongoCollections.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
// a daily event that started years ago shouldn't freeze the server, so every walk stops after this many steps
const MAX_STEPS = 5000;

// adds whole months in utc. returns null when that day doesn't exist in the new month (jan 31 -> feb 31),
// those occurrences just get skipped instead of rolling over into march
const addMonths = (date, months) => {
  const result = new Date(date.getTime());
  result.setUTCMonth(result.getUTCMonth() + months);
  if (result.getUTCDate() !== date.getUTCDate()) return null;
  return result;
};

// RECURRING EVENTS
// turns one event document into every occurrence that overlaps the window [from, to).
// one-time events give back 0 or 1 occurrences. each occurrence keeps the original event's length.
// Legacy series without a zone use UTC. New personal series use their saved time zone.
export const expandOccurrences = (event, from, to) => {
  const start = new Date(event.start);
  const duration = new Date(event.end).getTime() - start.getTime();
  const fromMs = from.getTime();
  const toMs = to.getTime();
  const occurrences = [];

  // keeps an occurrence if any part of it is inside the window
  const addIfOverlaps = (occurrenceStartMs) => {
    if (occurrenceStartMs < toMs && occurrenceStartMs + duration > fromMs) {
      occurrences.push({
        start: new Date(occurrenceStartMs),
        end: new Date(occurrenceStartMs + duration)
      });
    }
  };

  if (!event.recurring) {
    addIfOverlaps(start.getTime());
    return occurrences;
  }

  const recurring = event.recurring;
  const frequency = Number.isInteger(recurring.frequency) && recurring.frequency >= 1 ? recurring.frequency : 1;

  // nothing in the window can start at or after `to`, or after the series ends
  let lastStartMs = toMs - 1;
  if (recurring.until) lastStartMs = Math.min(lastStartMs, new Date(recurring.until).getTime());

  // "delete just this occurrence" saves that occurrence's start time here
  const skipped = new Set((recurring.exceptions || []).map((date) => new Date(date).getTime()));

  // anything that started before this already ended before the window opens
  const earliestMs = fromMs - duration;

  // returns false once we're past the end, so the loops know to stop
  const consider = (occurrenceStartMs) => {
    if (occurrenceStartMs > lastStartMs) return false;
    if (occurrenceStartMs >= start.getTime() && !skipped.has(occurrenceStartMs)) {
      addIfOverlaps(occurrenceStartMs);
    }
    return true;
  };

  // New personal series keep the same local time even when the UTC offset changes.
  if (recurring.zone) {
    const first = DateTime.fromJSDate(start, {zone:recurring.zone});
    const unit = recurring.unit;
    const earliest = DateTime.fromMillis(earliestMs, {zone:recurring.zone});
    const index = Math.max(0, Math.floor(earliest.diff(first,unit).as(unit)/frequency)-1);
    for (let k=index; k<index+MAX_STEPS; k++) {
      // Keep the selected first instant. Later repeats use the earlier offset
      // during a fold and advance by the gap for a missing local hour.
      const candidate = first.plus({[unit]:k*frequency});
      const next = k === 0 ? first : candidate.getPossibleOffsets().sort((a,b) => +a - +b)[0];
      if (+next > lastStartMs) break;
      if ((unit === 'month' || unit === 'year') && next.day !== first.day) continue;
      consider(+next);
    }
  } else if (recurring.unit === 'day') {
    const step = frequency * DAY_MS;
    // jump straight to the first occurrence that could reach the window instead of walking from the start
    let k = Math.max(0, Math.floor((earliestMs - start.getTime()) / step));
    for (let i = 0; i < MAX_STEPS; i++) {
      if (!consider(start.getTime() + k * step)) break;
      k++;
    }
  } else if (recurring.unit === 'week') {
    // days uses iso numbering (1 = monday ... 7 = sunday), so weeks start on monday here too
    const startIsoDay = ((start.getUTCDay() + 6) % 7) + 1;
    const weekStartMs = start.getTime() - (startIsoDay - 1) * DAY_MS;
    let weekDays = Array.isArray(recurring.days)
      ? recurring.days.filter((day) => Number.isInteger(day) && day >= 1 && day <= 7)
      : [];
    // no days picked means it repeats on the same weekday it started on
    if (weekDays.length === 0) weekDays = [startIsoDay];
    weekDays = [...new Set(weekDays)].sort((a, b) => a - b);

    const period = frequency * WEEK_MS;
    // one cycle back is enough to catch an occurrence that started last week and is still going
    let cycle = Math.max(0, Math.floor((earliestMs - weekStartMs) / period) - 1);
    for (let i = 0; i < MAX_STEPS; i++) {
      const cycleStartMs = weekStartMs + cycle * period;
      if (cycleStartMs > lastStartMs) break;
      for (const day of weekDays) {
        if (!consider(cycleStartMs + (day - 1) * DAY_MS)) break;
      }
      cycle++;
    }
  } else if (recurring.unit === 'month' || recurring.unit === 'year') {
    const monthsPerStep = recurring.unit === 'month' ? frequency : frequency * 12;
    for (let k = 0; k < MAX_STEPS; k++) {
      const occurrence = addMonths(start, k * monthsPerStep);
      if (occurrence === null) continue;
      if (!consider(occurrence.getTime())) break;
    }
  }

  return occurrences;
};

// throws if the user id or any group id isn't a 24 character hex string, otherwise returns the trimmed user id
const checkIds = (userId, groupIds) => {
  if (typeof userId !== 'string' || userId.trim().length !== 24 || !ObjectId.isValid(userId.trim())) {
    throw 'User id is not valid.';
  }
  if (!Array.isArray(groupIds)) throw 'Group ids must be an array.';
  for (const groupId of groupIds) {
    if (typeof groupId !== 'string' || groupId.length !== 24 || !ObjectId.isValid(groupId)) {
      throw 'Group id is not valid.';
    }
  }
  return userId.trim();
};

const checkDate = (date, varName) => {
  if (!(date instanceof Date) || isNaN(date.getTime())) throw `${varName} must be a valid date.`;
};

// the mongo filter for "events on this user's calendar": their personal events, quick plans they're in,
// and events of every group they're in. cancelled ones never count.
// confirmedOnly leaves out tentative group/quick plan events (the status reset uses that, a tentative one might never happen)
const userEventsFilter = (userId, groupIds, confirmedOnly) => {
  // the seed saves ids as ObjectIds and the proposal says strings, so match either one
  const bothForms = (id) => [id, ObjectId.createFromHexString(id)];
  const userIds = bothForms(userId);
  const groupIdForms = groupIds.flatMap(bothForms);
  const sharedStatus = confirmedOnly ? 'confirmed' : { $ne: 'cancelled' };

  return {
    $or: [
      {
        type: 'personal',
        status: { $ne: 'cancelled' },
        $or: [{ creatorId: { $in: userIds } }, { participants: { $in: userIds } }]
      },
      { type: 'quick_planning', status: sharedStatus, participants: { $in: userIds } },
      { type: 'group', status: sharedStatus, groupId: { $in: groupIdForms } }
    ]
  };
};

// true if the user has a confirmed event going on at that exact moment (personal events count unless cancelled)
export const isUserBusyAt = async (userId, groupIds, time) => {
  userId = checkIds(userId, groupIds);
  checkDate(time, 'Time');

  let candidates = undefined;
  try {
    const eventCollection = await events();
    // an event (or a whole recurring series) that starts later can't be happening now
    candidates = await eventCollection
      .find({ start: { $lte: time }, ...userEventsFilter(userId, groupIds, true) })
      .toArray();
  } catch (e) {
    throw new Error('Could not load your events');
  }

  // a 1ms window is "right now"
  const momentEnd = new Date(time.getTime() + 1);
  return candidates.some(event => !(event.declined || []).some(id => String(id) === userId)
    && expandOccurrences(event, time, momentEnd).length > 0);
};

// every occurrence on the user's calendar inside [from, to), sorted by start time. used by the calendar page.
// only the user's own events come back, never anyone else's personal events.
export const getCalendarEvents = async (userId, from, to) => {
  userId = checkIds(userId, []);
  checkDate(from, 'From');
  checkDate(to, 'To');
  if (to.getTime() <= from.getTime()) throw 'The end of the range must be after the start.';
  if (+to - +from > 62 * DAY_MS) throw 'Choose a range of 62 days or less.';

  let user = undefined;
  try {
    const userCollection = await users();
    user = await userCollection.findOne(
      { _id: ObjectId.createFromHexString(userId) },
      { projection: { groups: 1 } }
    );
  } catch (e) {
    throw new Error('Could not load your account');
  }
  if (user === null) throw 'No user with that id.';

  // group events are stored on the event, not the user, so the user's groups are needed to find them
  const groupIds = (user.groups || []).map((id) => id.toString());

  let candidates = undefined;
  let groupNames = {};
  let usernames = {};
  try {
    const eventCollection = await events();
    candidates = await eventCollection
      .find({
        start: { $lt: to },
        $and: [
          userEventsFilter(userId, groupIds, false),
          // one-time events that already ended can be skipped here, recurring ones get checked below
          { $or: [{ recurring: { $ne: null } }, { end: { $gt: from } }] }
        ]
      })
      .toArray();

    if (groupIds.length > 0) {
      const groupCollection = await groups();
      const userGroups = await groupCollection
        .find(
          { _id: { $in: groupIds.map((id) => ObjectId.createFromHexString(id)) } },
          { projection: { name: 1 } }
        )
        .toArray();
      for (const group of userGroups) {
        groupNames[group._id.toString()] = group.name;
      }
    }

    // quick plans show who they're with ("dinner with @aarnav"), same as the profile's invitations list
    const otherIds = new Set();
    for (const event of candidates) {
      if (event.type !== 'quick_planning' || !Array.isArray(event.participants)) continue;
      for (const participant of event.participants) {
        const id = String(participant);
        if (id !== userId && ObjectId.isValid(id) && id.length === 24) otherIds.add(id);
      }
    }
    if (otherIds.size > 0) {
      const userCollection = await users();
      const others = await userCollection
        .find(
          { _id: { $in: [...otherIds].map((id) => ObjectId.createFromHexString(id)) } },
          { projection: { username: 1 } }
        )
        .toArray();
      for (const other of others) {
        usernames[other._id.toString()] = other.username;
      }
    }
  } catch (e) {
    throw new Error('Could not load your events');
  }

  const calendarEvents = [];
  for (const event of candidates) {
    let withUsername = '';
    if (event.type === 'quick_planning' && Array.isArray(event.participants)) {
      const other = event.participants.find((participant) => String(participant) !== userId);
      if (other !== undefined) withUsername = usernames[String(other)] || '';
    }
    // only the creator can edit or remove, and only personal events or plans nobody has agreed to yet
    const canEdit = String(event.creatorId) === userId && (event.type === 'personal' || event.status === 'tentative');
    // the invited friend answers a quick plan here too. same rules as savePlan's join/pass/maybe: not over yet, not their own.
    // 'pending' gets accept/decline, 'accepted' gets tentative/decline so they can change their mind
    const isInvitee = event.type === 'quick_planning' &&
      String(event.creatorId) !== userId &&
      Array.isArray(event.participants) &&
      event.participants.some((participant) => String(participant) === userId) &&
      new Date(event.end) > new Date();
    let inviteAnswer = '';
    if (isInvitee && event.status === 'tentative') inviteAnswer = 'pending';
    if (isInvitee && event.status === 'confirmed') inviteAnswer = 'accepted';
    // the edit form changes the whole series, so it needs where the series starts, not just this occurrence
    let series = null;
    if (canEdit) {
      series = {
        start: new Date(event.start).toISOString(),
        end: new Date(event.end).toISOString(),
        zone: event.recurring ? event.recurring.zone || 'UTC' : '',
        unit: event.recurring ? event.recurring.unit : '',
        frequency: event.recurring ? event.recurring.frequency : 1,
        until: event.recurring && event.recurring.until ? new Date(event.recurring.until).toISOString() : ''
      };
    }
    let declined = false;
    if (event.type === "group" && Array.isArray(event.declined)) {
      for (let id of event.declined) {
        if (id.toString() === userId) {
          declined = true;
        }
      }
    }
    if (declined) continue;
    for (const occurrence of expandOccurrences(event, from, to)) {
      calendarEvents.push({
        declined: declined,
        id: event._id.toString(),
        name: event.name,
        description: event.description || '',
        location: event.location || '',
        type: event.type,
        status: event.status,
        groupName: event.groupId ? groupNames[event.groupId.toString()] || '' : '',
        isRecurring: Boolean(event.recurring),
        canEdit: canEdit,
        inviteAnswer: inviteAnswer,
        withUsername: withUsername,
        series: series,
        start: occurrence.start.toISOString(),
        end: occurrence.end.toISOString()
      });
    }
  }

  calendarEvents.sort((a, b) => a.start.localeCompare(b.start));
  return calendarEvents;
};

// ---- time zone helpers for the profile's "this week" card ----
// Calendar and profile share the same local day boundaries.

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TYPE_CLASSES = { personal: 'personal', group: 'group', quick_planning: 'quick-plan' };

const getZonedParts = (date, timeZone) => {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23'
  });
  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    parts[part.type] = Number(part.value);
  }
  return parts;
};

const startOfDayIn = (day, zone) => midnight(DateTime, day, zone);

const formatTime = (date, timeZone) => new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: timeZone }).format(date);

// "10:00 – 11:15 AM". formatRange puts dates on both sides when the end is midnight (the next day),
// so those get joined by hand instead
const formatTimeRange = (start, end, dayEnd, timeZone) => {
  const a = DateTime.fromJSDate(start, {zone:timeZone});
  const b = DateTime.fromJSDate(end, {zone:timeZone});
  if (a.offset !== b.offset || a.getPossibleOffsets().length > 1 || b.getPossibleOffsets().length > 1)
    return a.toFormat('h:mm a ZZZZ') + ' – ' + b.toFormat('h:mm a ZZZZ');
  if (end < dayEnd) {
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: timeZone }).formatRange(start, end);
  }
  return `${formatTime(start, timeZone)} – ${formatTime(end, timeZone)}`;
};

// multi day events show how they cover the day instead of start and end times
const getTimeLabel = (start, end, dayStart, dayEnd, timeZone) => {
  const startsToday = start >= dayStart;
  const endsToday = end <= dayEnd;
  if (!startsToday && !endsToday) return 'All day';
  if (!startsToday) return `Until ${formatTime(end, timeZone)}`;
  if (!endsToday) return `${formatTime(start, timeZone)} onward`;
  return formatTimeRange(start, end, dayEnd, timeZone);
};

// sun-sat of the current week in the user's time zone, each day with the events on it.
// used by the "this week" card on the profile
export const getWeekSchedule = async (userId, timeZone, now = new Date()) => {
  checkDate(now, 'Now');
  timeZone = zoneOrUTC(timeZone);

  const todayParts = getZonedParts(now, timeZone);
  const today = new Date(Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day));

  // 8 day starts so the last day has an end too
  const plainDays = [];
  const dayStarts = [];
  for (let i = 0; i < 8; i++) {
    const plainDay = new Date(today.getTime());
    plainDay.setUTCDate(today.getUTCDate() - today.getUTCDay() + i);
    plainDays.push(plainDay);
    dayStarts.push(startOfDayIn(plainDay, timeZone));
  }

  const weekEvents = await getCalendarEvents(userId, dayStarts[0], dayStarts[7]);
  const occurrences = weekEvents.map((event) => ({
    // only what's shown changes, eventData below keeps the real name for the edit form
    name: event.withUsername ? `${event.name} with @${event.withUsername}` : event.name,
    type: event.type,
    status: event.status,
    start: new Date(event.start),
    end: new Date(event.end),
    // the edit and remove buttons read this back with JSON.parse (public/js/eventActions.js).
    // {{ }} escapes the quotes, so it's safe inside the html attribute
    eventData: event.canEdit
      ? JSON.stringify({
          id: event.id,
          type: event.type,
          name: event.name,
          location: event.location,
          description: event.description,
          isRecurring: event.isRecurring,
          series: event.series,
          start: event.start
        })
      : '',
    respondId: event.inviteAnswer ? event.id : '',
    isAccepted: event.inviteAnswer === 'accepted'
  }));

  const week = [];
  for (let i = 0; i < 7; i++) {
    const dayStart = dayStarts[i];
    const dayEnd = dayStarts[i + 1];
    const dayEvents = occurrences
      .filter((occurrence) => occurrence.start < dayEnd && occurrence.end > dayStart)
      .map((occurrence) => ({
        name: occurrence.name,
        time: getTimeLabel(occurrence.start, occurrence.end, dayStart, dayEnd, timeZone),
        typeClass: TYPE_CLASSES[occurrence.type] || 'personal',
        isTentative: occurrence.status === 'tentative',
        eventData: occurrence.eventData,
        respondId: occurrence.respondId,
        isAccepted: occurrence.isAccepted
      }));
    week.push({
      name: DAY_NAMES[i],
      date: plainDays[i].getUTCDate(),
      isToday: plainDays[i].getTime() === today.getTime(),
      events: dayEvents
    });
  }
  return week;
};

// Combine adjacent blocks so the group never sees individual event details.
export async function busyTimes(id, from, to) {
  const person = await (await users()).findOne({_id:new ObjectId(checkIds(id, []))}, {
    projection:{status:1, statusFromCalendar:1, statusUpdatedAt:1}
  });
  if (!person) throw 'Member not found.';
  const calendar = await getCalendarEvents(id, from, to);
  const blocks = calendar.filter(event => !event.declined)
    .map(event => ({start:Date.parse(event.start), end:Date.parse(event.end)}));
  const manual = statusBlock(person);
  if (manual) blocks.push(manual);
  blocks.sort((a,b) => a.start - b.start);
  const result = [];
  for (const block of blocks) {
    const start = Math.max(+from,block.start);
    const end = Math.min(+to,block.end);
    if (end <= start) continue;
    const previous = result.at(-1);
    if (previous && start <= previous.end) previous.end = Math.max(previous.end,end);
    else result.push({start,end});
  }
  return result.map(block => ({
    start:new Date(block.start).toISOString(), end:new Date(block.end).toISOString()
  }));
}
