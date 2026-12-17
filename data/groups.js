import { ObjectId } from "mongodb";
import { users, groups } from "../config/mongoCollections.js";
import * as helpers from "../helpers.js"

export const getGroups = async (userId) => {
  userId = helpers.verifyId(userId);
  const userCollection = await users();
  const user = await userCollection.findOne({_id: new ObjectId(userId)});
  if (!user) {
    throw `User with id ${userId} cannot be found.`;
  }

  const groupCollection = await groups();
  let userGroupInfo = []
  for (const groupId of user.groups) {
    let groupInfo = await groupCollection.findOne({ _id: groupId });
    if (groupInfo) {
      groupInfo.databaseId = groupInfo._id;
      groupInfo._id = groupInfo._id.toString();
      let memberIds = [];
      let isMember = false;
      for (let member of groupInfo.members) {
        let memberId = member;
        if (member.userId) {
          memberId = member.userId;
        }
        memberIds.push(memberId);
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

export const savePolls = async (group) => {
  const groupCollection = await groups();
  let version = group.pollVersion;
  let nextVersion = 1;
  if (version === undefined) {
    version = null;
  } else {
    nextVersion = version + 1;
  }

  const updatedGroup = await groupCollection.findOneAndUpdate(
    {
      _id: group.databaseId,
      members: group.members,
      pollVersion: version
    },
    {
      $set: {polls: group.polls, pollVersion: nextVersion}
    }
  );

  if (updatedGroup) {
    group.pollVersion = nextVersion;
  }
  return updatedGroup;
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
