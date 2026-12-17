import {getGroups} from './groups.js';
import {checkMinimum} from '../public/js/pollChecks.js';
import { ObjectId } from 'mongodb';
import { users, events } from '../config/mongoCollections.js';
import { checkId, checkPlan } from '../public/js/planChecks.js';
import { expandOccurrences, busyTimes } from './events.js';

const objectId = (id) => new ObjectId(checkId(id));

export async function inbox(userId) {
  const id = objectId(userId);
  const people = await users();
  const user = await people.findOne({ _id: id });
  if (!user) throw 'Account not found.';
  const plans = await (
    await events()
  )
    .find({
      type: 'quick_planning',
      participants: id,
      end: { $gt: new Date() },
      status: 'tentative'
    })
    .sort({ start: 1 })
    .toArray();
  const requests = user.friendRequests || [];
  const ids = requests.map((r) => r.userId).concat(plans.flatMap((p) => p.participants));
  const names = await people
    .find({ _id: { $in: ids } })
    .project({ username: 1 })
    .toArray();
  const name = (key) => names.find((u) => u._id.equals(key))?.username;
  return {
    requests: requests.map((r) => ({
      id: String(r.userId),
      username: name(r.userId),
      incoming: r.direction === 'incoming'
    })),
    plans: plans.map((p) => ({
      id: String(p._id),
      name: p.name,
      start: new Date(p.start).toISOString(),
      end: new Date(p.end).toISOString(),
      incoming: !id.equals(p.creatorId),
      username: name(p.participants.find((x) => !id.equals(x)))
    }))
  };
}

async function friend(userId, id) {
  const me = objectId(userId);
  const other = objectId(id);
  const people = await users();
  if (me.equals(other) || !(await people.findOne({ _id: me, friends: other })))
    throw 'Friends only.';
  const person = await people.findOne(
    { _id: other, friends: me },
    { projection: { username: 1, firstName: 1, lastName: 1, status: 1 } }
  );
  if (!person) throw 'Friends only.';
  return person;
}

export async function profile(userId, id) {
  const person = await friend(userId, id);
  const now = new Date();
  const schedule = await busyTimes(id, now, new Date(+now + 14 * 86400000));
  return { ...person, id, busy: schedule };
}

async function request(me, form) {
  const people = await users();
  const send = form.action === 'send';
  const target = await people.findOne(
    send ? { username: form.username } : { _id: objectId(form.id) }
  );
  if (!target) throw 'User not found.';
  const other = target._id;
  if (me.equals(other)) throw 'You cannot add yourself.';
  const requestId = new ObjectId();
  // Update the lower ID first so simultaneous requests compete for the same record.
  const pair = [me, other].sort((a, b) => String(a).localeCompare(String(b)));
  const accept = form.action === 'accept';
  async function update(id) {
    const self = id.equals(me);
    const userId = self ? other : me;
    const direction = self === send ? 'outgoing' : 'incoming';
    const filter = { _id: id, friends: { $ne: userId } };
    let change;
    if (send) {
      filter['friendRequests.userId'] = { $ne: userId };
      change = { $push: { friendRequests: { _id: requestId, userId, direction } } };
    } else {
      filter.friendRequests = { $elemMatch: { userId, direction } };
      change = { $pull: { friendRequests: { userId, direction } } };
      if (accept) change.$addToSet = { friends: userId };
    }
    const before = await people.findOneAndUpdate(filter, change);
    if (!before) throw 'Already friends, request pending or request no longer available.';
    return before;
  }
  const first = await update(pair[0]);
  try {
    await update(pair[1]);
  } catch (error) {
    const undo = send
      ? { $pull: { friendRequests: { _id: requestId } } }
      : {
          $addToSet: { friendRequests: first.friendRequests.find((r) => pair[1].equals(r.userId)) }
        };
    if (accept) undo.$pull = { friends: pair[1] };
    await people.updateOne({ _id: pair[0] }, undo);
    throw error;
  }
}

// Only the creator can edit or remove: their personal events, and plans still waiting on answers.
// The seed stores creatorId as an ObjectId, so match either form. $and keeps the remove's own $or from replacing this one.
function ownedFilter(id, me) {
  return {
    _id: objectId(id),
    creatorId: { $in: [me, String(me)] },
    $and: [{ $or: [{ type: 'personal' }, { status: 'tentative' }] }]
  };
}

// Edits change the whole series.
async function editEvent(calendar, me, id, event) {
  const filter = ownedFilter(id, me);
  const original = await calendar.findOne(filter);
  if (!original) throw 'Event not found.';
  const moved = +original.start !== +event.start || +original.end !== +event.end;
  if (original.type === 'quick_planning') {
    if (event.recurring) throw 'Quick plans cannot repeat.';
    if (moved && event.start <= new Date()) throw 'Choose a future time.';
  }
  // A new time has to be agreed to again, so only the creator's own yes is kept.
  if (original.type !== 'personal' && moved)
    Object.assign(event, { accepted: [me], declined: [], numAccept: 1 });
  const before = original.recurring;
  const after = event.recurring;
  if (before && after && before.unit === after.unit) {
    if (+original.start === +event.start) after.zone = before.zone || 'UTC';
    // Seeded weekly events repeat on several weekdays and the form has no weekday picker, so keep them.
    if (after.unit === 'week' && !before.zone && Array.isArray(before.days) && before.days.length) {
      after.days = before.days;
      delete after.zone;
    }
    // Removed occurrences still line up only if the schedule did not move.
    if (+original.start === +event.start && before.frequency === after.frequency)
      after.exceptions = before.exceptions || [];
  }
  const result = await calendar.updateOne(filter, { $set: event });
  if (!result.matchedCount) throw 'Event not found.';
}

export async function savePlan(userId, input, groupPlan) {
  const me = objectId(userId);
  const form = checkPlan(input);
  const { action, id, event, scope, start } = form;
  if (['send', 'accept', 'decline'].includes(action)) return request(me, form);
  const calendar = await events();
  if (action === 'edit') return editEvent(calendar, me, id, event);
  if (event) {
    let participants = [me];
    let groupId = null;
    let type = "personal";
    let status = "confirmed";
    let minimum = 1;
    if (action === "invite") {
      await friend(userId, id);
      participants.push(objectId(id));
      type = "quick_planning";
      status = "tentative";
      minimum = 2;
    } else if (groupPlan) {
      type = "group";
      groupId = groupPlan.groupId;
      const group = (await getGroups(userId)).find(g => g._id === String(groupId));
      if (!group) throw 'Group membership required.';
      participants = group.memberIds;
      minimum = checkMinimum(String(groupPlan.minimum), participants.length);
      if (minimum > 1) {
        status = "tentative";
      }
      if (groupPlan.pollId) {
        event.pollId = groupPlan.pollId;
      }
      event.comments = [];
    }
    await calendar.insertOne({
      ...event,
      creatorId: me,
      participants: participants,
      groupId: groupId,
      type: type,
      status: status,
      minAccept: minimum,
      numAccept: 1,
      accepted: [me],
      declined: []
    });
    return;
  }
  const _id = objectId(id);
  if (action === 'remove') {
    const filter = ownedFilter(id, me);
    const original = await calendar.findOne(filter);
    if (
      !original ||
      !expandOccurrences(original, start, new Date(+start + 1)).some((o) => +o.start === +start)
    )
      throw 'Occurrence not found.';
    if (
      !original.recurring ||
      scope === 'all' ||
      (scope === 'future' && +start === +original.start)
    )
      await calendar.deleteOne(filter);
    else if (scope === 'one')
      await calendar.updateOne(filter, { $addToSet: { 'recurring.exceptions': start } });
    else
      await calendar.updateOne(
        { ...filter, $or: [{ 'recurring.until': null }, { 'recurring.until': { $gte: start } }] },
        { $set: { 'recurring.until': new Date(+start - 1) } }
      );
    return;
  }
  // join accepts, pass declines (even after accepting), maybe takes an accept back to tentative
  const answers = {
    join: {
      from: 'tentative',
      change: { $set: { status: 'confirmed', numAccept: 2 }, $addToSet: { accepted: me } }
    },
    pass: {
      from: { $in: ['tentative', 'confirmed'] },
      change: {
        $set: { status: 'cancelled', numAccept: 1 },
        $addToSet: { declined: me },
        $pull: { accepted: me }
      }
    },
    maybe: {
      from: 'confirmed',
      change: { $set: { status: 'tentative', numAccept: 1 }, $pull: { accepted: me } }
    }
  };
  const answer = answers[action];
  if (!answer) throw 'Invalid action.';
  const result = await calendar.updateOne(
    {
      _id,
      type: 'quick_planning',
      status: answer.from,
      creatorId: { $ne: me },
      participants: me,
      end: { $gt: new Date() }
    },
    answer.change
  );
  if (!result.modifiedCount) throw 'Invitation unavailable or already answered.';
}

export { objectId, friend };
