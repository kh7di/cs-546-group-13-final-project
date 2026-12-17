import {checkZone} from '../public/js/zones.js';
import {updateTimeZone} from '../data/users.js';
import { Router } from 'express';
import { validateStatus } from '../helpers.js';
import { updateStatus, resetStatusFromCalendar } from '../data/users.js';
import { requireApiAuthentication } from '../middleware.js';

const router = Router();

router.patch('/me/time-zone', requireApiAuthentication, async (req, res) => {
  try {
    if (!req.is('application/json') || Object.keys(req.body || {}).length !== 1)
      throw 'Send only the time zone.';
    const user = req.session.user;
    user.timeZone = await updateTimeZone(user._id, checkZone(req.body.timeZone));
    res.json({timeZone:user.timeZone});
  } catch (error) {
    if (typeof error === 'string') return res.status(400).json({error});
    res.status(500).json({error:'Could not update your time zone.'});
  }
});

// PATCH /api/users/me/status
// "me" is always whoever is logged in, so nobody can change someone else's status by swapping an id in the url
router.route('/me/status').patch(requireApiAuthentication, async (req, res) => {
  // req.body is undefined in express 5 if nothing was sent
  const body = req.body || {};

  const extraFields = Object.keys(body).filter((field) => field !== 'status');
  if (extraFields.length > 0) {
    return res.status(400).json({ error: `Unexpected field(s): ${extraFields.join(', ')}` });
  }

  let status = undefined;
  try {
    status = validateStatus(body.status);
  } catch (e) {
    return res.status(400).json({ error: e });
  }

  const userId = req.session.user._id;
  // sessions made before login started saving _id don't have one
  if (!userId) {
    return res.status(401).json({ error: 'Your session is out of date. Please sign out and log back in.' });
  }

  let result = undefined;
  try {
    result = await updateStatus(userId, status);
  } catch (e) {
    if (typeof e === 'string') return res.status(400).json({ error: e });
    if (e && e.status === 404) return res.status(404).json({ error: e.message });
    return res.status(500).json({ error: 'Could not update your status. Please try again later.' });
  }

  // keep the session in sync so the next page load shows the new status
  req.session.user.status = result.status;
  return res.status(200).json({
    status: result.status,
    statusUpdatedAt: result.statusUpdatedAt
  });
});

// POST /api/users/me/status/reset
// sets the status back to what the calendar says right now (busy during an event, free otherwise)
router.route('/me/status/reset').post(requireApiAuthentication, async (req, res) => {
  // nothing gets sent with a reset, so any field at all is a mistake
  const body = req.body || {};
  if (Array.isArray(body) || Object.keys(body).length > 0) {
    return res.status(400).json({ error: 'A status reset does not take any fields.' });
  }

  const userId = req.session.user._id;
  if (!userId) {
    return res.status(401).json({ error: 'Your session is out of date. Please sign out and log back in.' });
  }

  let result = undefined;
  try {
    result = await resetStatusFromCalendar(userId);
  } catch (e) {
    if (typeof e === 'string') return res.status(400).json({ error: e });
    if (e && e.status === 404) return res.status(404).json({ error: e.message });
    return res.status(500).json({ error: 'Could not reset your status. Please try again later.' });
  }

  req.session.user.status = result.status;
  return res.status(200).json({
    status: result.status,
    statusUpdatedAt: result.statusUpdatedAt
  });
});

export default router;
