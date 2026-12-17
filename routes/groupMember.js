import { getGroups } from "../data/groups.js";

export const getGroup = async (req, res, next) => {
  try {
    const groups = await getGroups(req.session.user._id);
    for (let group of groups) {
      if (group._id === req.params.groupId) {
        req.group = group;
        if (!group.polls) {
          group.polls = [];
        }
        for (let i = 0; i < group.polls.length; i++) {
          if (!group.polls[i]._id) {
            group.polls[i]._id = "legacy-" + i;
          }
        }
        return next();
      }
    }
    return res.status(404).render("error", {message: "Group not found."});
  } catch (e) {
    return res.status(500).render("error", {message: "Could not load the group."});
  }
};
