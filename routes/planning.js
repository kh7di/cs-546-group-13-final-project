import { Router } from 'express';
import { requireAuthentication, requireApiAuthentication } from '../middleware.js';
import { checkId, checkPlan } from '../public/js/planChecks.js';
import { profile, savePlan } from '../data/planning.js';

const router = Router();
router.get('/friends/:id', requireAuthentication, async (req, res) => {
  try {
    const person = await profile(req.session.user._id, checkId(req.params.id));
    res.render('friend', { title: 'Quick planning', ...person });
  } catch (e) {
    res
      .status(typeof e === 'string' ? 403 : 500)
      .render('error', {
        title: 'Profile unavailable',
        message: 'Could not open this friend profile.'
      });
  }
});

router.post('/api/planning', requireApiAuthentication, async (req, res) => {
  try {
    if (!req.is('application/json')) throw 'Expected JSON.';
    checkPlan(req.body);
    await savePlan(req.session.user._id, req.body);
    res.json({ success: true });
  } catch (e) {
    if (typeof e === 'string') return res.status(400).json({ error: e });
    res.status(500).json({ error: 'Unable to save. Please try again.' });
  }
});
export default router;
