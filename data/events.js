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
      const next = first.plus({[unit]:k*frequency});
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
  return candidates.some((event) => expandOccurrences(event, time, momentEnd).length > 0);
};

// every occurrence on the user's calendar inside [from, to), sorted by start time. used by the calendar page.
// only the user's own events come back, never anyone else's personal events.
export const getCalendarEvents = async (userId, from, to) => {
  userId = checkIds(userId, []);
  checkDate(from, 'From');
  checkDate(to, 'To');
  if (to.getTime() <= from.getTime()) throw 'The end of the range must be after the start.';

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
  } catch (e) {
    throw new Error('Could not load your events');
  }

  const calendarEvents = [];
  for (const event of candidates) {
    // the edit form changes the whole series, so it needs where the series starts, not just this occurrence
    let series = null;
    if (event.type === 'personal') {
      series = {
        start: new Date(event.start).toISOString(),
        end: new Date(event.end).toISOString(),
        unit: event.recurring ? event.recurring.unit : '',
        frequency: event.recurring ? event.recurring.frequency : 1,
        until: event.recurring && event.recurring.until ? new Date(event.recurring.until).toISOString() : ''
      };
    }
    for (const occurrence of expandOccurrences(event, from, to)) {
      calendarEvents.push({
        id: event._id.toString(),
        name: event.name,
        description: event.description || '',
        location: event.location || '',
        type: event.type,
        status: event.status,
        groupName: event.groupId ? groupNames[event.groupId.toString()] || '' : '',
        isRecurring: Boolean(event.recurring),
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
// same math as public/js/calendar.js, the browser can't import server files so it's copied here

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TYPE_CLASSES = { personal: 'personal', group: 'group', quick_planning: 'quick-plan' };

// a bad or missing time zone falls back to the server's own, same as before
const pickTimeZone = (timeZone) => {
  if (typeof timeZone === 'string' && timeZone.trim() !== '') {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: timeZone.trim() });
      return timeZone.trim();
    } catch (e) {}
  }
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
};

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

const getOffsetMs = (date, timeZone) => {
  const parts = getZonedParts(date, timeZone);
  const asIfUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asIfUtc - Math.floor(date.getTime() / 1000) * 1000;
};

// plainDate is a utc midnight standing for a calendar day, this gives the real instant that day starts in the zone
const startOfDayIn = (plainDate, timeZone) => {
  const guess = plainDate.getTime();
  const firstOffset = getOffsetMs(new Date(guess), timeZone);
  let result = guess - firstOffset;
  // daylight saving can change between the guess and the answer
  const secondOffset = getOffsetMs(new Date(result), timeZone);
  if (secondOffset !== firstOffset) result = guess - secondOffset;
  return new Date(result);
};

const formatTime = (date, timeZone) => new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: timeZone }).format(date);

// multi day events show how they cover the day instead of a start time
const getTimeLabel = (start, end, dayStart, dayEnd, timeZone) => {
  const startsToday = start >= dayStart;
  const endsToday = end <= dayEnd;
  if (!startsToday && !endsToday) return 'All day';
  if (!startsToday) return `Until ${formatTime(end, timeZone)}`;
  return formatTime(start, timeZone);
};

// sun-sat of the current week in the user's time zone, each day with the events on it.
// used by the "this week" card on the profile
export const getWeekSchedule = async (userId, timeZone, now = new Date()) => {
  checkDate(now, 'Now');
  timeZone = pickTimeZone(timeZone);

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
    name: event.name,
    type: event.type,
    status: event.status,
    start: new Date(event.start),
    end: new Date(event.end),
    // the edit and remove buttons read this back with JSON.parse (public/js/eventActions.js).
    // {{ }} escapes the quotes, so it's safe inside the html attribute
    eventData: event.type === 'personal'
      ? JSON.stringify({
          id: event.id,
          name: event.name,
          location: event.location,
          description: event.description,
          isRecurring: event.isRecurring,
          series: event.series,
          start: event.start
        })
      : ''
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
        eventData: occurrence.eventData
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
