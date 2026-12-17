import {openingsFor} from '../data/scheduler.js';
import {checkRange} from '../public/js/scheduleChecks.js';
import {checkPoll} from '../public/js/pollChecks.js';
import { Router } from "express";
import { requireAuthentication } from "../middleware.js";
import { getGroup } from "./groupMember.js";
import { savePolls } from "../data/groups.js";
import { createPoll, changePoll, pollTime } from "../data/polls.js";
import { checkMinimum } from "../public/js/pollChecks.js";
import { events } from "../config/mongoCollections.js";
import { savePlan } from "../data/planning.js";

const router = Router();

const timeLabel = (start, end) => {
  return start.replace("T", " ") + " to " + end.replace("T", " ");
};

const showPolls = (req, res, error) => {
  const group = req.group;
  const userId = req.session.user._id;
  const url = "/groups/" + group._id + "/polls/";
  let minimums = [];
  for (let i = 0; i < group.memberIds.length; i++) {
    minimums.push({number: group.memberIds.length - i});
  }

  let polls = [];
  for (let i = 0; i < group.polls.length; i++) {
    const poll = group.polls[i];
    let item = {
      name: poll.name,
      location: poll.location,
      description: poll.description,
      minimums: minimums.map(option => ({...option,
        selected: req.conflict === poll._id && req.body.minimum === String(option.number)
      })),
      creatorName: poll.creatorName,
      closed: poll.closed,
      conflict: req.conflict === poll._id,
      canClose: !poll.closed && poll.creatorId === userId,
      url: url + poll._id,
      options: []
    };
    if (poll.closed) {
      item.start = pollTime(poll.start);
      item.end = pollTime(poll.end);
      item.finalTime = timeLabel(poll.start, poll.end);
    }
    for (let j = 0; j < poll.options.length; j++) {
      const option = poll.options[j];
      item.options.push({
        selected: req.conflict === poll._id && req.body.choice === String(j),
        choice: j,
        start: pollTime(option.start),
        end: pollTime(option.end),
        time: timeLabel(option.start, option.end),
        count: option.votes.length,
        voted: option.votes.includes(userId),
        open: !poll.closed,
        url: item.url
      });
    }
    polls.push(item);
  }

  let rows = [];
  let eventName = "";
  let location = "";
  let description = "";
  const body = req.body;
  if (body && typeof body.name === "string") {
    eventName = body.name;
  }
  if (body && typeof body.location === "string") {
    location = body.location;
  }
  if (body && typeof body.description === "string") {
    description = body.description;
  }
  for (let i = 0; i < 5; i++) {
    let row = {number: i + 1};
    if (body && Array.isArray(body.localStart) && Array.isArray(body.localEnd)) {
      if (typeof body.localStart[i] === "string" && typeof body.localEnd[i] === "string") {
        row.start = body.localStart[i];
        row.end = body.localEnd[i];
      }
    }
    rows.push(row);
  }

  return res.render("polls", {
    title: "Group polls",
    style: "profile.css",
    groupName: group.name,
    groupId: group._id,
    polls: polls,
    rows: rows,
    eventName: eventName,
    location: location,
    description: description,
    error: error
  });
};

router.get("/:groupId/polls", requireAuthentication, getGroup, (req, res) => {
  return showPolls(req, res, "");
});

const submitPoll = async (req, res) => {
  const group = req.group;
  const user = req.session.user;
  let closingPoll;
  let eventInput;
  try {
    if (!req.body) {
      throw "Submit a poll or choose an option.";
    }
    if (req.params.pollId === undefined) {
      checkPoll(req.body);
      const poll = createPoll(req.body, user);
      let version = 0;
      if (group.pollVersion) {
        version = group.pollVersion;
      }
      poll._id = group._id + "-" + version;
      group.polls.push(poll);
    } else {
      let poll;
      for (let i = 0; i < group.polls.length; i++) {
        if (req.params.pollId === group.polls[i]._id) {
          poll = group.polls[i];
        }
      }
      if (!poll) {
        return res.status(404).render("error", {message: "Poll not found."});
      }
      if (req.body.action === "close" && poll.creatorId !== user._id) {
        return res.status(403).render("error", {message: "Only the creator can close this poll."});
      }
      let minimum;
      if (req.body.action === "close") {
        minimum = checkMinimum(req.body.minimum, group.memberIds.length);
        const option = poll.options.find((item,i) => String(i) === req.body.choice);
        if (!option || poll.closed) throw 'Choose an option in an open poll.';
        const range = checkRange(pollTime(option.start), pollTime(option.end));
        if (req.body.override !== 'yes') {
          const free = await openingsFor(group.memberIds.map(String), range, range.to - range.from);
          if (!free.length) {
            req.conflict = poll._id;
            res.status(409);
            return showPolls(req, res, 'A member is busy. Pick another time or confirm the conflict below.');
          }
        }
      }
      changePoll(poll, req.body.choice, req.body.action, user._id);
      if (req.body.action === "close") {
        closingPoll = poll;
        poll.minimum = minimum;
        eventInput = {
          action: "personal",
          name: poll.name,
          description: "",
          location: "",
          start: pollTime(poll.start),
          end: pollTime(poll.end),
          unit: ""
        };
        if (poll.description) {
          eventInput.description = poll.description;
        }
        if (poll.location) {
          eventInput.location = poll.location;
        }
      }
    }
  } catch (e) {
    if (typeof e === "string") {
      res.status(400);
      return showPolls(req, res, e);
    }
    return res.status(500).render("error", {message: "Could not process the poll."});
  }

  try {
    const saved = await savePolls(group);
    if (!saved) {
      return res.status(409).render("error", {
        message: "The group or its polls changed. Reload the polls page and try again."
      });
    }
  } catch (e) {
    return res.status(500).render("error", {message: "Could not save the poll."});
  }

  if (closingPoll) {
    try {
      await savePlan(user._id, eventInput, {
        groupId: group.databaseId,
        pollId: closingPoll._id,
        minimum: closingPoll.minimum
      });
    } catch (e) {
      try {
        const calendar = await events();
        const existing = await calendar.findOne({
          groupId: group.databaseId,
          pollId: closingPoll._id,
          type: "group"
        });
        if (existing) {
          return res.redirect("/groups/" + group._id);
        }
        closingPoll.closed = false;
        closingPoll.start = null;
        closingPoll.end = null;
        closingPoll.minimum = null;
        const reopened = await savePolls(group);
        if (reopened) {
          return res.status(500).render("error", {message: "The event could not be saved. Voting is open again."});
        }
      } catch (error) {
        return res.status(500).render("error", {message: "Could not verify the event. Check the group page."});
      }
      return res.status(409).render("error", {message: "The poll changed. Check the group page."});
    }
    return res.redirect("/groups/" + group._id);
  }

  return res.redirect("/groups/" + group._id + "/polls");
};

router.post("/:groupId/polls", requireAuthentication, getGroup, submitPoll);
router.post("/:groupId/polls/:pollId", requireAuthentication, getGroup, submitPoll);

export default router;
