import { Router } from "express";
import * as helpers from "../helpers.js";
import { getGroups, createGroup } from "../data/groups.js";
import { getStatuses } from "../data/users.js";
import { requireAuthentication } from "../middleware.js";
import { getGroup } from "./groupMember.js";
import { hasAnswered } from "../data/polls.js";
import { groupEvents, answerEvent, addComment } from "../data/groupEvents.js";
import pollRoutes from "./polls.js";

const groupRoutes = Router();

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
    try{
      return res.render("createGroup", {
        title: "Overlap | Create Group",
        style: "forms.css"
      });
    } catch(e){
      return res.status(500).json({error: "Create groups file missing."});
    }
  })
  .post(requireAuthentication, async (req, res) => {
    try{
      helpers.verifyFieldsInObject(req.body, ["groupName", "groupDescription"]);
    } catch(e){
            console.log(e);

      return res.status(400).render("error", {
        title: "Overlap | Create Group",
        error: e,
        hasError: true
      });
    }

    let {groupName, groupDescription} = req.body;
    try {
      groupName = helpers.validateGroupName(groupName);
      groupDescription = helpers.validateGroupDescription(groupDescription);

      const groupCreated = await createGroup(groupName, groupDescription, req.session.user._id);
      if(groupCreated && groupCreated.groupCreated)
        return res.redirect("/profile");

    } catch(err){ 
      const status = err.status || 400;
      const errorMessage = typeof err === 'string' ? err : err.message || 'Group creation failed.';
      console.log(err);
      return res.status(status).render('createGroup', {
        title: "Overlap | Create Group",
        error: errorMessage,
        hasError: true,
        style: "forms.css"
      })
    }
  });

groupRoutes.get("/:groupId", requireAuthentication, getGroup, async (req, res) => {
  try {
    const group = req.group;
    const members = await getStatuses(group.memberIds);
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
      saved = await addComment(selected, user, req.body.comment);
    } else {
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
