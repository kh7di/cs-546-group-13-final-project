import {busyTimes} from '../data/events.js';
import {checkComment} from '../public/js/pollChecks.js';
import { Router } from "express";
import * as helpers from "../helpers.js";
import { getGroups, createGroup, inviteToGroup, respondToGroupInvite } from "../data/groups.js";
import { getStatuses, getFriendStatuses } from "../data/users.js";
import { requireAuthentication } from "../middleware.js";
import { getGroup } from "./groupMember.js";
import { hasAnswered } from "../data/polls.js";
import { groupEvents, answerEvent, addComment } from "../data/groupEvents.js";
import pollRoutes from "./polls.js";

const groupRoutes = Router();

const createGroupPageData = (friends, body, error) => {
  let invited = [];
  if (body && typeof body.invitees === "string") {
    invited = [body.invitees];
  } else if (body && Array.isArray(body.invitees)) {
    invited = body.invitees;
  }

  return {
    title: "Overlap | Create Group",
    style: "forms.css",
    groupName: body && typeof body.groupName === "string" ? body.groupName : "",
    groupDescription: body && typeof body.groupDescription === "string" ? body.groupDescription : "",
    friends: friends.map((friend) => ({ ...friend, invited: invited.includes(friend._id) })),
    hasFriends: friends.length > 0,
    error: error,
    hasError: Boolean(error)
  };
};

// GET / (/groups)
groupRoutes.route("/").get(requireAuthentication, async (req, res) => {
  try {
    const myGroups = await getGroups(req.session.user._id);
    return res.render("myGroups", {
      title: "My Groups",
      style: "profile.css",
      groups: myGroups
    });
  } catch (e) {
    return res.status(500).render("error", {message: "Could not load your groups."});
  }
});

// GET /create (/groups/create)
groupRoutes.route("/create")
  .get(requireAuthentication, async (req, res) => {
    let friends = [];
    try{
      friends = await getFriendStatuses(req.session.user._id);
    } catch(e){
      return res.status(500).render("error", {title: "Error", message: "Could not load your friends."});
    }
    return res.render("createGroup", createGroupPageData(friends, {}, ""));
  })
  .post(requireAuthentication, async (req, res) => {
    const body = req.body || {};

    let friends = [];
    try{
      friends = await getFriendStatuses(req.session.user._id);
    } catch(e){
      return res.status(500).render("error", {title: "Error", message: "Could not load your friends."});
    }

    try{
      helpers.verifyFieldsInObject(body, ["groupName", "groupDescription"]);
    } catch(e){
      return res.status(400).render("createGroup", createGroupPageData(friends, body, e));
    }

    let {groupName, groupDescription, invitees} = body;
    try {
      groupName = helpers.validateGroupName(groupName);
      groupDescription = helpers.validateGroupDescription(groupDescription);
      invitees = helpers.validateInvitees(invitees);

      const groupCreated = await createGroup(groupName, groupDescription, req.session.user._id, invitees);
      if(groupCreated && groupCreated.groupCreated)
        return res.redirect("/profile");
      throw { status: 500, message: "Group creation failed." };
    } catch(err){
      const status = err.status || 400;
      const errorMessage = typeof err === 'string' ? err : err.message || 'Group creation failed.';
      return res.status(status).render("createGroup", createGroupPageData(friends, body, errorMessage));
    }
  });

const isGroupOwner = (group, userId) => {
  return Boolean(group.ownerId) && group.ownerId.toString() === userId;
};

const invitePageData = async (group, userId, body, error) => {
  const friends = await getFriendStatuses(userId);
  const memberIds = group.memberIds.map((memberId) => memberId.toString());
  const invitedIds = (group.invites || []).map((invite) => invite.invitedUserId.toString());
  const eligible = friends.filter((friend) => !memberIds.includes(friend._id) && !invitedIds.includes(friend._id));

  let invited = [];
  if (body && typeof body.invitees === "string") {
    invited = [body.invitees];
  } else if (body && Array.isArray(body.invitees)) {
    invited = body.invitees;
  }

  return {
    title: "Overlap | Invite to " + group.name,
    style: "forms.css",
    group: group,
    friends: eligible.map((friend) => ({ ...friend, invited: invited.includes(friend._id) })),
    hasFriends: eligible.length > 0,
    error: error,
    hasError: Boolean(error)
  };
};

groupRoutes.route("/:groupId/invite")
  .get(requireAuthentication, getGroup, async (req, res) => {
    if (!isGroupOwner(req.group, req.session.user._id)) {
      return res.status(403).render("error", {title: "Error", message: "Only the group owner can invite people."});
    }
    try {
      return res.render("inviteToGroup", await invitePageData(req.group, req.session.user._id, {}, ""));
    } catch (e) {
      return res.status(500).render("error", {title: "Error", message: "Could not load your friends."});
    }
  })
  .post(requireAuthentication, getGroup, async (req, res) => {
    const group = req.group;
    const userId = req.session.user._id;
    const body = req.body || {};
    if (!isGroupOwner(group, userId)) {
      return res.status(403).render("error", {title: "Error", message: "Only the group owner can invite people."});
    }

    let invitees;
    try {
      invitees = helpers.validateNewInvitees(body.invitees);
      await inviteToGroup(userId, group._id, invitees);
    } catch (e) {
      let status = 400;
      let message = e;
      if (typeof e !== "string") {
        status = e && e.status ? e.status : 500;
        message = e && e.message ? e.message : "Could not send the invites.";
      }
      try {
        return res.status(status).render("inviteToGroup", await invitePageData(group, userId, body, message));
      } catch (error) {
        return res.status(500).render("error", {title: "Error", message: "Could not send the invites."});
      }
    }

    return res.redirect("/groups/" + group._id);
  });

groupRoutes.post("/:groupId/invite/respond", requireAuthentication, async (req, res) => {
  const body = req.body || {};
  let groupId;
  let response;
  try {
    groupId = helpers.verifyId(req.params.groupId);
    response = helpers.validateInviteResponse(body.response);
  } catch (e) {
    return res.status(400).render("error", {title: "Error", message: e});
  }

  try {
    const result = await respondToGroupInvite(req.session.user._id, groupId, response);
    if (result.joined) {
      return res.redirect("/groups/" + groupId);
    }
    return res.redirect("/profile");
  } catch (e) {
    if (typeof e === "string") {
      return res.status(400).render("error", {title: "Error", message: e});
    }
    return res.status(500).render("error", {title: "Error", message: "Could not respond to the group invite."});
  }
});

groupRoutes.get("/:groupId", requireAuthentication, getGroup, async (req, res) => {
  try {
    const group = req.group;
    const members = await getStatuses(group.memberIds);
    // Share only occupied intervals, even when the other member is not a friend.
    const from = new Date();
    const to = new Date(+from + 7 * 86400000);
    for (const member of members) member.busy = await busyTimes(member._id, from, to);
    const list = await groupEvents(group);
    const events = JSON.parse(JSON.stringify(list));
    const userId = req.session.user._id;
    for (let event of events) {
      event.url = "/groups/" + group._id + "/events/" + event._id.toString();
      if (event.status === "tentative" && event.accepted && event.declined) {
        event.canAnswer = !hasAnswered(event, userId);
      }
    }
    return res.render("group", {
      title: group.name,
      style: "profile.css",
      group: group,
      members: members,
      isOwner: isGroupOwner(group, userId),
      events: events
    });
  } catch (e) {
    return res.status(500).render("error", {message: "Could not load this group."});
  }
});

groupRoutes.post("/:groupId/events/:eventId", requireAuthentication, getGroup, async (req, res) => {
  try {
    const group = req.group;
    const user = req.session.user;
    const events = await groupEvents(group);
    let selected;
    for (let event of events) {
      if (event._id.toString() === req.params.eventId) {
        selected = event;
      }
    }
    if (!selected) {
      return res.status(404).render("error", {message: "Event not found."});
    }
    if (!req.body) {
      throw "Submit a response or comment.";
    }

    let saved;
    if (req.body.action === "comment") {
      saved = await addComment(selected, user, checkComment(req.body.comment));
    } else {
      if (!["accept", "decline"].includes(req.body.action)) throw "Choose accept or decline.";
      saved = await answerEvent(selected, user._id, req.body.action, group.memberIds.length);
    }
    if (!saved) {
      return res.status(409).render("error", {message: "The event changed. Refresh and try again."});
    }
    return res.redirect("/groups/" + group._id);
  } catch (e) {
    if (typeof e === "string") {
      return res.status(400).render("error", {message: e});
    }
    return res.status(500).render("error", {message: "Could not save your response."});
  }
});

groupRoutes.use(pollRoutes);

export default groupRoutes;
