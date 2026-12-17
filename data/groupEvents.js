import { pollResponse } from "./polls.js";
import { events } from "../config/mongoCollections.js";
import { checkComment } from "../public/js/pollChecks.js";

export const groupEvents = async (group) => {
  const calendar = await events();
  const list = await calendar.find({
    type: "group",
    groupId: { $in: [group.databaseId, group._id] },
    status: { $ne: "cancelled" }
  }).sort({start: 1}).toArray();

  return list;
};

export const answerEvent = async (event, userId, answer, memberCount) => {
  const response = pollResponse(event, userId, answer, memberCount);
  const calendar = await events();
  return await calendar.findOneAndUpdate(
    {
      _id: event._id,
      groupId: event.groupId,
      type: "group",
      status: "tentative",
      accepted: event.accepted,
      declined: event.declined
    },
    { $set: response }
  );
};

export const addComment = async (event, user, text) => {
  let previous = null;
  let comments = [];
  if (event.comments) {
    previous = event.comments;
    comments = previous.slice();
  }
  comments.push({
    userId: user._id,
    username: user.username,
    text: checkComment(text)
  });

  const calendar = await events();
  return await calendar.findOneAndUpdate(
    {
      _id: event._id,
      groupId: event.groupId,
      type: "group",
      status: { $ne: "cancelled" },
      comments: previous
    },
    { $set: {comments: comments} }
  );
};
