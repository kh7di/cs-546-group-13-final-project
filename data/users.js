import {checkZone} from '../public/js/zones.js';
import { users } from "../config/mongoCollections.js";
import bcrypt from "bcrypt";
import * as helpers from "../helpers.js"
import { ObjectId } from "mongodb";
import { isUserBusyAt } from "./events.js";

// helpers.js also gets loaded in the browser, so it can't import mongodb. id checks live here instead.
const validateId = (id, varName) => {
  if(!id)
    throw `${varName} must be provided.`;
  if(typeof id !== "string")
    throw `${varName} must be a string.`;

  id = id.trim();
  // isValid alone accepts any 12 character string, so check for 24 hex chars too
  if(id.length !== 24 || !ObjectId.isValid(id))
    throw `${varName} is not a valid id.`;

  return id;
};

export const createUser = async (firstName, lastName, username, email, password, timeZone = "UTC") => {
  // validate inputs
  firstName = helpers.validateFirstName(firstName);
  lastName = helpers.validateLastName(lastName);
  username = helpers.validateUsername(username).toLowerCase();    // usenrames stored lowercase
  email = helpers.validateEmail(email).toLowerCase();             // emails stores lowercase
  password = helpers.validatePassword(password);
  timeZone = checkZone(timeZone);

  // check for duplicate username or email
  const usersCollection = await users();
  const usernameTaken = await usersCollection.findOne({ username: username });
  const emailTaken = await usersCollection.findOne({ email: email });

  if(usernameTaken) throw { status: 400, message: "Username is taken." };
  if(emailTaken) throw { status: 400, message: "Email is taken." };

  let hashedPassword = await bcrypt.hash(password, 12);   // 12 salt rounds, hopefully it wont take a while for it to hash.

  let user = {
    firstName: firstName,
    lastName: lastName,
    username: username,
    email: email,
    hashedPassword: hashedPassword,
    timeZone,
    status: "free",                 // everyone starts out free
    statusUpdatedAt: new Date(),    // lets the scheduler tell how old a busy/away status is
    friends: [],
    friendRequests: [],
    groups: []
  }

  let insertInfo;
  try {
    insertInfo = await usersCollection.insertOne(user);
  } catch (error) {
    if (error.code === 11000) throw {status:400, message:'Username or email is taken.'};
    throw error;
  }
  if(!insertInfo.acknowledged || !insertInfo.insertedId)
    throw { status: 500, message: "Could not create user." };
  
  return {userCreated: true};
};

export const authenticateUser = async (username, password, detectedZone = "UTC") => {
  username = helpers.validateUsername(username).toLowerCase();    // query db with lowercase username
  password = helpers.verifyLoginPassword(password);

  const usersCollection = await users();
  const existingUser = await usersCollection.findOne({ username: username });
  if(!existingUser) throw "Either the username or password is invalid.";
  const correctPassword = await bcrypt.compare(password, existingUser.hashedPassword);
  if(!correctPassword) throw "Either the username or password is invalid.";

  // Older accounts had no zone. Initialize it once, after successful authentication.
  try {
    checkZone(existingUser.timeZone);
  } catch {
    existingUser.timeZone = await updateTimeZone(existingUser._id.toString(), detectedZone);
  }
  return {
    _id: existingUser._id.toString(),   // needed to look anything up for this user later (status, friends, events)
    firstName: existingUser.firstName,
    lastName: existingUser.lastName,
    username: existingUser.username,
    email: existingUser.email,
    timeZone: existingUser.timeZone,
    status: existingUser.status,
    friends: existingUser.friends,
    friendRequests: existingUser.friendRequests,
    groups: existingUser.groups
  }
};


// only the logged in user can change their own status, so the route always passes the session's id
export const updateStatus = async (userId, status, fromCalendar = false) => {
  userId = validateId(userId, "User id");
  status = helpers.validateStatus(status);

  const usersCollection = await users();
  const updatedUser = await usersCollection.findOneAndUpdate(
    { _id: ObjectId.createFromHexString(userId) },
    { $set: { status: status, statusUpdatedAt: new Date(), statusFromCalendar: fromCalendar } },
    { returnDocument: "after", projection: { status: 1, statusUpdatedAt: 1 } }
  );
  if(!updatedUser) throw { status: 404, message: "User not found." };

  return {
    status: updatedUser.status,
    statusUpdatedAt: updatedUser.statusUpdatedAt
  };
};

// the reset button: sets the status to whatever the calendar says right now.
// busy if one of their events is happening, free if not. "away" never comes from the calendar, only from the dropdown.
export const resetStatusFromCalendar = async (userId) => {
  userId = validateId(userId, "User id");

  const usersCollection = await users();
  const user = await usersCollection.findOne(
    { _id: ObjectId.createFromHexString(userId) },
    { projection: { groups: 1 } }
  );
  if(!user) throw { status: 404, message: "User not found." };

  // group events are stored on the event, not the user, so the user's groups are needed to find them
  const groupIds = (user.groups || []).map((id) => id.toString());
  const busy = await isUserBusyAt(userId, groupIds, new Date());

  let status = "free";
  if (busy) {
    status = "busy";
  }
  return await updateStatus(userId, status, true);
};

// friends only get to see who someone is and their status, nothing about their events
export const getFriendStatuses = async (userId) => {
  userId = validateId(userId, "User id");

  const usersCollection = await users();
  const user = await usersCollection.findOne(
    { _id: ObjectId.createFromHexString(userId) },
    { projection: { friends: 1 } }
  );
  if(!user) throw { status: 404, message: "User not found." };

  // the seed stores friend ids as ObjectIds and the proposal says strings. toString() works for both.
  const friendIds = (user.friends || []).map((id) => ObjectId.createFromHexString(id.toString()));
  return await getStatuses(friendIds);
};

export const getStatuses = async (userIds) => {
  const usersCollection = await users();

  const people = await usersCollection
    .find(
      { _id: { $in: userIds } },
      { projection: { firstName: 1, lastName: 1, username: 1, status: 1 } }
    )
    .sort({ firstName: 1 })
    .toArray();

  for (let person of people) {
    person._id = person._id.toString();
    if (!person.status) {
      person.status = "free";
    }
  }

  return people;
};

export async function updateTimeZone(userId, value) {
  const _id = new ObjectId(validateId(userId, 'User'));
  const timeZone = checkZone(value);
  const result = await (await users()).updateOne({_id}, {$set:{timeZone}});
  if (!result.matchedCount) throw 'Account not found.';
  return timeZone;
}
