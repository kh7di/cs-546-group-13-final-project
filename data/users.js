import { users } from "../config/mongoCollections.js";
import bcrypt from "bcrypt";
import * as helpers from "../helpers.js"

export const createUser = async (firstName, lastName, username, email, password) => {
  // validate inputs
  firstName = helpers.validateFirstName(firstName);
  lastName = helpers.validateLastName(lastName);
  username = helpers.validateUsername(username).toLowerCase();    // usenrames stored lowercase
  email = helpers.validateEmail(email);
  password = helpers.validatePassword(password);
  // maybe add a timezone field?

  // check for duplicate username
  const usersCollection = await users();
  const usernameTaken = await usersCollection.findOne({ username: username });
  if(usernameTaken) throw { status: 400, message: "Username is taken." };
  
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