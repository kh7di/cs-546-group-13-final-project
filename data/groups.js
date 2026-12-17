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

export const createGroup = async (name, description, userId, inviteeIds) => {
  // validate inputs
  name = helpers.validateGroupName(name);
  description = helpers.validateGroupDescription(description);
  userId = helpers.verifyId(userId);
  inviteeIds = helpers.validateInvitees(inviteeIds);

  const userCollection = await users();
  const groupCollection = await groups();

  const user = await userCollection.findOne({_id: new ObjectId(userId)});
  if(!user) throw `User with id ${userId} cannot be found.`;

  const friendIds = (user.friends || []).map((friendId) => friendId.toString());
  for(const inviteeId of inviteeIds){
    if(inviteeId === user._id.toString())
      throw "You can't invite yourself to your own group.";
    if(!friendIds.includes(inviteeId))
      throw "You can only invite your friends to a group.";
  }

  const now = new Date();
  let group = {
    name: name,
    description: description,
    ownerId: user._id,
    members: [
      {
        _id: new ObjectId(),
        userId: user._id,
        role: "owner",
        joinedAt: now
      }
    ],
    invites: inviteeIds.map((inviteeId) => ({
      _id: new ObjectId(),
      invitedUserId: new ObjectId(inviteeId),
      invitedBy: user._id,
      sentAt: now
    })),
    createdAt: now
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

export const inviteToGroup = async (ownerId, groupId, inviteeIds) => {
  ownerId = helpers.verifyId(ownerId);
  groupId = helpers.verifyId(groupId);
  inviteeIds = helpers.validateNewInvitees(inviteeIds);
  const ownerObjectId = new ObjectId(ownerId);
  const groupObjectId = new ObjectId(groupId);

  const groupCollection = await groups();
  const group = await groupCollection.findOne({ _id: groupObjectId });
  if(!group)
    throw { status: 404, message: "Group not found." };
  if(group.ownerId.toString() !== ownerId)
    throw { status: 403, message: "Only the group owner can invite people." };

  const userCollection = await users();
  const owner = await userCollection.findOne({ _id: ownerObjectId }, { projection: { friends: 1 } });
  if(!owner)
    throw `User with id ${ownerId} cannot be found.`;

  const friendIds = (owner.friends || []).map((friendId) => friendId.toString());
  const memberIds = (group.members || []).map((member) => (member.userId ? member.userId : member).toString());
  const invitedIds = (group.invites || []).map((invite) => invite.invitedUserId.toString());
  for(const inviteeId of inviteeIds){
    if(inviteeId === ownerId)
      throw "You can't invite yourself to your own group.";
    if(!friendIds.includes(inviteeId))
      throw "You can only invite your friends to a group.";
    if(memberIds.includes(inviteeId))
      throw "One of those friends is already in this group.";
    if(invitedIds.includes(inviteeId))
      throw "One of those friends has already been invited.";
  }

  const inviteeObjectIds = inviteeIds.map((inviteeId) => new ObjectId(inviteeId));
  const now = new Date();
  const updated = await groupCollection.updateOne(
    {
      _id: groupObjectId,
      ownerId: group.ownerId,
      "invites.invitedUserId": { $nin: inviteeObjectIds },
      "members.userId": { $nin: inviteeObjectIds },
      members: { $nin: inviteeObjectIds }
    },
    {
      $push: {
        invites: {
          $each: inviteeObjectIds.map((inviteeObjectId) => ({
            _id: new ObjectId(),
            invitedUserId: inviteeObjectId,
            invitedBy: ownerObjectId,
            sentAt: now
          }))
        }
      }
    }
  );
  if(updated.modifiedCount === 0)
    throw "The group changed while you were inviting. Please try again.";

  return { invited: inviteeIds.length };
};

export const getGroupInvites = async (userId) => {
  userId = helpers.verifyId(userId);
  const userObjectId = new ObjectId(userId);

  const groupCollection = await groups();
  const invitedGroups = await groupCollection
    .find(
      { "invites.invitedUserId": userObjectId },
      { projection: { name: 1, description: 1, invites: 1 } }
    )
    .sort({ name: 1 })
    .toArray();

  const invites = invitedGroups.map((group) => ({
    group: group,
    invite: group.invites.find((invite) => invite.invitedUserId.toString() === userObjectId.toString())
  }));

  const userCollection = await users();
  const inviters = await userCollection
    .find(
      { _id: { $in: invites.map((item) => item.invite.invitedBy) } },
      { projection: { username: 1 } }
    )
    .toArray();

  return invites.map((item) => {
    const inviter = inviters.find((person) => person._id.toString() === item.invite.invitedBy.toString());
    return {
      groupId: item.group._id.toString(),
      name: item.group.name,
      description: item.group.description,
      invitedBy: inviter ? inviter.username : "a group member"
    };
  });
};

export const respondToGroupInvite = async (userId, groupId, response) => {
  userId = helpers.verifyId(userId);
  groupId = helpers.verifyId(groupId);
  response = helpers.validateInviteResponse(response);
  const userObjectId = new ObjectId(userId);
  const groupObjectId = new ObjectId(groupId);

  const groupCollection = await groups();

  if(response === "decline"){
    const declined = await groupCollection.updateOne(
      { _id: groupObjectId, "invites.invitedUserId": userObjectId },
      { $pull: { invites: { invitedUserId: userObjectId } } }
    );
    if(declined.modifiedCount === 0)
      throw "This group invite is no longer available.";
    return { joined: false };
  }

  const joined = await groupCollection.findOneAndUpdate(
    {
      _id: groupObjectId,
      "invites.invitedUserId": userObjectId,
      "members.userId": { $ne: userObjectId },
      members: { $ne: userObjectId }
    },
    {
      $pull: { invites: { invitedUserId: userObjectId } },
      $push: {
        members: {
          _id: new ObjectId(),
          userId: userObjectId,
          role: "member",
          joinedAt: new Date()
        }
      }
    },
    { returnDocument: "after" }
  );
  if(!joined)
    throw "This group invite is no longer available.";

  const userCollection = await users();
  const addToUserGroups = await userCollection.updateOne(
    { _id: userObjectId },
    { $addToSet: { groups: groupObjectId } }
  );
  if(addToUserGroups.matchedCount === 0){
    await groupCollection.updateOne(
      { _id: groupObjectId },
      { $pull: { members: { userId: userObjectId } } }
    );
    throw { status: 500, message: "Could not add the group to your groups." };
  }

  return { joined: true };
};
