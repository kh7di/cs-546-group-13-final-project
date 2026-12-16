import { Router } from "express";
import * as helpers from "../helpers.js";
import { getGroups, createGroup } from "../data/groups.js";
import { getStatuses } from "../data/users.js";
import { requireAuthentication } from "../middleware.js";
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
        title: "Calendar Application | Create Group",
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
        title: "Calendar App | Create Group",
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
        title: "Calendar App | Create Group",
        error: errorMessage,
        hasError: true,
        style: "forms.css"
      })
    }
  });

groupRoutes.get("/:groupId", requireAuthentication, async (req, res) => {
  try {
    const myGroups = await getGroups(req.session.user._id);
    for (let group of myGroups) {
      if (group._id === req.params.groupId) {
        const members = await getStatuses(group.memberIds);
        return res.render("group", {
          title: group.name,
          style: "profile.css",
          group: group,
          members: members
        });
      }
    }
    return res.status(404).render("error", {message: "Group not found."});
  } catch (e) {
    return res.status(500).render("error", {message: "Could not load this group."});
  }
});

groupRoutes.use(pollRoutes);

export default groupRoutes;
