import { Router } from "express";
import { requireAuthentication } from "../middleware.js";
import { getGroups, savePolls } from "../data/groups.js";
import { createPoll, changePoll } from "../data/polls.js";

const router = Router();

const getGroup = async (req, res, next) => {
  try {
    const groups = await getGroups(req.session.user._id);
    for (let group of groups) {
      if (group._id === req.params.groupId) {
        req.group = group;
        if (!group.polls) {
          group.polls = [];
        }
        return next();
      }
    }
    return res.status(404).render("error", {message: "Group not found."});
  } catch (e) {
    return res.status(500).render("error", {message: "Could not load the group."});
  }
};

const timeLabel = (start, end) => {
  return start.replace("T", " ") + " to " + end.replace("T", " ");
};

const showPolls = (req, res, error) => {
  const group = req.group;
  const userId = req.session.user._id;
  const url = "/groups/" + group._id + "/polls/";
  let polls = [];
  for (let i = 0; i < group.polls.length; i++) {
    const poll = group.polls[i];
    let item = {
      name: poll.name,
      creatorName: poll.creatorName,
      closed: poll.closed,
      canClose: !poll.closed && poll.creatorId === userId,
      url: url + i,
      options: []
    };
    if (poll.closed) {
      item.finalTime = timeLabel(poll.start, poll.end);
    }
    for (let j = 0; j < poll.options.length; j++) {
      const option = poll.options[j];
      item.options.push({
        choice: j,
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
  const body = req.body;
  if (body && typeof body.name === "string") {
    eventName = body.name;
  }
  for (let i = 0; i < 5; i++) {
    let row = {number: i + 1};
    if (body && Array.isArray(body.start) && Array.isArray(body.end)) {
      if (typeof body.start[i] === "string" && typeof body.end[i] === "string") {
        row.start = body.start[i];
        row.end = body.end[i];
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
    error: error
  });
};

router.get("/:groupId/polls", requireAuthentication, getGroup, (req, res) => {
  return showPolls(req, res, "");
});

const submitPoll = async (req, res) => {
  const group = req.group;
  const user = req.session.user;
  try {
    if (!req.body) {
      throw "Submit a poll or choose an option.";
    }
    if (req.params.pollId === undefined) {
      const poll = createPoll(req.body, user);
      group.polls.push(poll);
    } else {
      let poll;
      for (let i = 0; i < group.polls.length; i++) {
        if (req.params.pollId === i.toString()) {
          poll = group.polls[i];
        }
      }
      if (!poll) {
        return res.status(404).render("error", {message: "Poll not found."});
      }
      if (req.body.action === "close" && poll.creatorId !== user._id) {
        return res.status(403).render("error", {message: "Only the creator can close this poll."});
      }
      changePoll(poll, req.body.choice, req.body.action, user._id);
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

  return res.redirect("/groups/" + group._id + "/polls");
};

router.post("/:groupId/polls", requireAuthentication, getGroup, submitPoll);
router.post("/:groupId/polls/:pollId", requireAuthentication, getGroup, submitPoll);

export default router;
