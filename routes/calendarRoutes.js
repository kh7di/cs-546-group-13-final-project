import {zoneOrUTC} from '../public/js/zones.js';
import { Router } from 'express';
import { getCalendarEvents } from '../data/events.js';
import { requireAuthentication, requireApiAuthentication } from '../middleware.js';

const router = Router();

// month view shows 6 weeks, so anything longer than this isn't something the page would ask for
const MAX_RANGE_DAYS = 62;
const DAY_MS = 24 * 60 * 60 * 1000;

// checks one of the ?from= / ?to= values and turns it into a Date
const checkQueryDate = (value, varName) => {
  // a repeated param (?from=a&from=b) comes through as an array, so this catches that too
  if (typeof value !== 'string' || value.trim() === '') throw `${varName} must be supplied as a date string.`;
  const iso = value.trim();
  const date = new Date(iso);
  if (!Number.isFinite(+date) || (date.toISOString() !== iso && date.toISOString().slice(0,10) !== iso))
    throw `${varName} must be an ISO date or UTC timestamp.`;
  return date;
};

// GET /calendar
router.route('/calendar').get(requireAuthentication, async (req, res) => {
  const account = req.session.user;
  return res.render('calendar', {
    title: 'Overlap | Calendar',
    style: 'calendar.css',
    username: account.username,
    timeZone: zoneOrUTC(account.timeZone)
  });
});

// GET /api/events?from=<ISO date>&to=<ISO date>
// every occurrence of the logged in user's events in that range, used by public/js/calendar.js
router.route('/api/events').get(requireApiAuthentication, async (req, res) => {
  let from = undefined;
  let to = undefined;
  try {
    from = checkQueryDate(req.query.from, 'From');
    to = checkQueryDate(req.query.to, 'To');
    if (to.getTime() <= from.getTime()) throw 'The end of the range must be after the start.';
    if (to.getTime() - from.getTime() > MAX_RANGE_DAYS * DAY_MS) {
      throw `The range can't be longer than ${MAX_RANGE_DAYS} days.`;
    }
  } catch (e) {
    return res.status(400).json({ error: e });
  }

  const userId = req.session.user._id;
  if (!userId) {
    return res.status(401).json({ error: 'Your session is out of date. Please sign out and log back in.' });
  }

  let calendarEvents = undefined;
  try {
    calendarEvents = await getCalendarEvents(userId, from, to);
  } catch (e) {
    if (typeof e === 'string') return res.status(400).json({ error: e });
    return res.status(500).json({ error: 'Could not load your events. Please try again later.' });
  }

  return res.status(200).json({ events: calendarEvents });
});

export default router;
