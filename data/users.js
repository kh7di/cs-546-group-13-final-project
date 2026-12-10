import { users } from "../config/mongoCollections.js";
import bcrypt from "bcrypt";
import * as helpers from "../helpers.js"

export const createUser = async (firstName, lastName, username, email, password) => {
  // validate inputs
  firstName = helpers.validateFirstName(firstName);
  lastName = helpers.validateLastName(lastName);
  username = helpers.validateUsername(username).toLowerCase();    // usenrames stored lowercase
  email = helpers.validateEmail(email).toLowerCase();             // emails stores lowercase
  password = helpers.validatePassword(password);
  // maybe add a timezone field?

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
    timeZone: "",
    status: "",
    friends: [],
    friendRequests: [],
    groups: []
  }

  const insertInfo = await usersCollection.insertOne(user);
  if(!insertInfo.acknowledged || !insertInfo.insertedId)
    throw { status: 500, message: "Could not create user." };
  
  return {userCreated: true};
};

export const authenticateUser = async (username, password) => {
  username = helpers.validateUsername(username).toLowerCase();    // query db with lowercase username
  password = helpers.verifyLoginPassword(password);

  const usersCollection = await users();
  const existingUser = await usersCollection.findOne({ username: username });
  if(!existingUser) throw "Either the username or password is invalid.";
  const correctPassword = await bcrypt.compare(password, existingUser.hashedPassword);
  if(!correctPassword) throw "Either the username or password is invalid.";

  return {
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
