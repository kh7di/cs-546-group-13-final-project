import { Router } from "express";
import * as helpers from "../helpers.js";
import { getGroups, createGroup } from "../data/groups.js";
import { requireAuthentication, redirectIfAuthenticated } from "../middleware.js"

const groupRoutes = Router();

// GET / (/groups)
groupRoutes.route("/").get(requireAuthentication, async (req, res) => {
  const myGroups = await getGroups(req.session.user._id);
  console.log(myGroups);
  try{
    return res.render("myGroups", {
      title: "Calendar Application | My Groups",
      style: "groups.css",
      myGroups: myGroups
    });
  } catch(e){
    return res.status(500).json({error: "My groups file missing."});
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

export default groupRoutes;
