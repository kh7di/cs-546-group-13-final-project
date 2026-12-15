import { ObjectId } from 'mongodb';
import { events } from '../config/mongoCollections.js';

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
// NOTE: this steps through time in utc, so a weekly event keeps the same utc time across daylight saving.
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

  if (recurring.unit === 'day') {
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

// true if the user has an event going on at that exact moment.
// personal events count unless they're cancelled. group and quick planning events only count once
// they're confirmed, since a tentative one might never happen.
export const isUserBusyAt = async (userId, groupIds, time) => {
  if (typeof userId !== 'string' || userId.trim().length !== 24 || !ObjectId.isValid(userId.trim())) {
    throw 'User id is not valid.';
  }
  userId = userId.trim();
  if (!Array.isArray(groupIds)) throw 'Group ids must be an array.';
  for (const groupId of groupIds) {
    if (typeof groupId !== 'string' || groupId.length !== 24 || !ObjectId.isValid(groupId)) {
      throw 'Group id is not valid.';
    }
  }
  if (!(time instanceof Date) || isNaN(time.getTime())) throw 'Time must be a valid date.';

  // the seed saves ids as ObjectIds and the proposal says strings, so match either one
  const bothForms = (id) => [id, ObjectId.createFromHexString(id)];
  const userIds = bothForms(userId);
  const groupIdForms = groupIds.flatMap(bothForms);

  let candidates = undefined;
  try {
    const eventCollection = await events();
    // an event (or a whole recurring series) that starts later can't be happening now
    candidates = await eventCollection
      .find({
        start: { $lte: time },
        $or: [
          {
            type: 'personal',
            status: { $ne: 'cancelled' },
            $or: [{ creatorId: { $in: userIds } }, { participants: { $in: userIds } }]
          },
          { type: 'quick_planning', status: 'confirmed', participants: { $in: userIds } },
          { type: 'group', status: 'confirmed', groupId: { $in: groupIdForms } }
        ]
      })
      .toArray();
  } catch (e) {
    throw new Error('Could not load your events');
  }

  // a 1ms window is "right now"
  const momentEnd = new Date(time.getTime() + 1);
  return candidates.some((event) => expandOccurrences(event, time, momentEnd).length > 0);
};
