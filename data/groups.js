import { ObjectId } from "mongodb";
import { users, groups } from "../config/mongoCollections.js";
import * as helpers from "../helpers.js"

export const getGroups = async (userId) => {
  userId = helpers.verifyId(userId);
  const userCollection = await users();
  const user = await userCollection.findOne({_id: new ObjectId(userId)});
  if(!user) throw `User with id ${userId} cannot be found.`;


  const groupCollection = await groups();
  let userGroupInfo = []
  for (const groupId of user.groups) {
    let groupInfo = await groupCollection.findOne({ _id: groupId });
    if (groupInfo) {
      groupInfo._id = groupInfo._id.toString();
      let memberIds = [];
      for (let member of groupInfo.members) {
        // Seeded groups store membership records. New groups store just the id.
        if (member.userId) {
          memberIds.push(member.userId);
        } else {
          memberIds.push(member);
        }
      }

      let isMember = false;
      for (let memberId of memberIds) {
        if (memberId.toString() === userId) {
          isMember = true;
        }
      }
      if (isMember) {
        groupInfo.memberIds = memberIds;
        userGroupInfo.push(groupInfo);
      }
    }
  }

  return userGroupInfo;
};

export const createGroup = async (name, description, userId) => {
  // validate inputs
  name = helpers.validateGroupName(name);
  description = helpers.validateGroupDescription(description);

  const userCollection = await users();
  const groupCollection = await groups();

  const user = await userCollection.findOne({_id: new ObjectId(userId)});
  if(!user) throw `User with id ${userId} cannot be found.`;

  let group = {
    name: name,
    description: description,
    ownerId: user._id,
    members: [user._id],
    invites: [],
    createdAt: new Date()
  }

  const addToGroupCollection = await groupCollection.insertOne(group);
  if(!addToGroupCollection.acknowledged || !addToGroupCollection.insertedId)
    throw { status: 500, message: "Could not create group." };
  
  const addToUserGroups = await userCollection.findOneAndUpdate(
    {_id: user._id},
    {
      $push: {groups: addToGroupCollection.insertedId}
    },
    {returnDocument: "after"}
  );

  if(!addToUserGroups)
    throw { status: 500, message: "Could not add group to your groups."};
  
  return {groupCreated: true};
};
