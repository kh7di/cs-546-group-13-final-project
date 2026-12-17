// lowkey just copied all my helper funcs from lab 10 -khadi

export const validateFirstName = (firstName) => {
  if(!firstName)
    throw "First name must be provided."
  if(typeof firstName !== "string")
    throw "First name must be a string."
  
  firstName = firstName.trim();
  if(firstName.length === 0)
    throw "First name must not be empty after trimming."
  if((/[^a-zA-Z]/).test(firstName))
    throw "First name must only contain letters."
  if(firstName.length < 2 || firstName.length > 20)
    throw "First name must be 2-20 characters long."

  return firstName;
};

export const validateLastName = (lastName) => {
  if(!lastName)
    throw "Last name must be provided."
  if(typeof lastName !== "string")
    throw "Last name must be a string."
  
  lastName = lastName.trim();
  if(lastName.length === 0)
    throw "Last name must not be empty after trimming."
  if((/[^a-zA-Z]/).test(lastName))
    throw "Last name must only contain letters."
  if(lastName.length < 2 || lastName.length > 20) 
    throw "Last name must be 2-20 characters long."

  return lastName;
};

export const validateUsername = (username) => {
  if(!username)
    throw "Username must be provided."
  if(typeof username !== "string") 
    throw "Username must be a string."
  
  username = username.trim();
  if(username.length === 0)
    throw "Username must not be empty after trimming."
  if((/[^\w]|_/).test(username))
    throw "Username must only contain letters and digits."
  if(username.length < 5 || username.length > 15) 
    throw "Username must be 5-15 characters long."

  return username;
};

export const validateEmail = (email) => {
  if(!email)
    throw "Email must be provided."
  if(typeof email !== "string")
    throw "Email must be a string.";

  email = email.trim();
  if(email === "")
    throw "Email cannot be empty after trimming.";

  let emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if(!emailRegex.test(email)) throw "Email must be valid."
  return email;
};
// DO NOT TRIM!!!
export const validatePassword = (password) => {
  if(!password)
    throw "Both passwords must be provided."
  if(typeof password !== "string") 
    throw "Password must be a string."
  if(password.trim().length === 0)
    throw "Password must not be empty."
  if(password.length < 8)
    throw "Password must be at least 8 characters long."
  if(/\s/.test(password)) 
    throw "Password cannot contain any whitespace."
  if(!/[A-Z]/.test(password)) 
    throw "Password must contain at least one uppercase letter."
  if(!/[a-z]/.test(password)) 
    throw "Password must contain at least one lowercase letter."
  if(!/\d/.test(password)) 
    throw "Password must contain at least one digit."
  if(!/[^\w\s]|_/.test(password))
    throw "Password must contain at least one special character."

  return password;
};

export const verifyLoginPassword = (password) => {
  if(!password)
    throw "Password must be provided.";
  if(typeof password !== "string")
    throw "Password must be a string.";
  if(password.trim().length === 0)
    throw "Password must not be empty.";

  return password;
};

// used by the status dropdown on the client and the PATCH /api/users/me/status route on the server
export const validateStatus = (status) => {
  if(!status)
    throw "Status must be provided."
  if(typeof status !== "string")
    throw "Status must be a string."

  status = status.trim().toLowerCase();
  if(status.length === 0)
    throw "Status must not be empty after trimming."
  if(!["free", "busy", "away"].includes(status))
    throw "Status must be free, busy, or away."

  return status;
};

export const verifyFieldsInObject = (obj, fields) => {
  if(!obj || typeof obj !== "object" || Array.isArray(obj))
    throw "Request body must be a JSON object.";

  const missingField = fields.find(field => !Object.hasOwn(obj, field) || obj[field] === undefined);
  if(missingField !== undefined)
    throw "Missing fields in request body!";
};

export const validateGroupName = (groupName) => {
  if(!groupName)
    throw "Group name must be provided."
  if(typeof groupName !== "string") 
    throw "Group name must be a string."
  
  groupName = groupName.trim();
  if(groupName.length === 0)
    throw "Group name must not be empty after trimming."
  if((/[^\w]|_/).test(groupName))
    throw "Group name must only contain letters and digits."    // might change. we need exclamation points.
  if(groupName.length < 5 || groupName.length > 20) 
    throw "Group name must be 5-20 characters long."

  return groupName;
};

export const validateGroupDescription = (groupDescription) => {
  if(!groupDescription)
    throw "Group description must be provided."
  if(typeof groupDescription !== "string")
    throw "Group description must be a string."
  
  groupDescription = groupDescription.trim();
  if(groupDescription.length === 0)
    throw "Group description must not be empty after trimming."
  if(groupDescription.length > 100)
    throw "Group description cannot be more than 100 characters after trimming."
  // i copied the notes verification from lab 6 for this, so this prob doesnt matter so i just commented it out in case we do care
  // if(!(/^(?!.*(.)\1\1\1\1)/).test(groupDescription))
  //   throw "Group description cannot have the same character repeating 5 or more times consecutively."

  return groupDescription;
};

export const verifyId = (id) => {
  if(!id)
    throw "ID must be provided.";
  if(typeof id !== "string")
    throw "ID must be a string.";

  id = id.trim();
  if(id.length === 0)
    throw "ID cannot be empty after trimming.";     // cant give bunch of spaces.
  // the browser loads this file too and can't import mongodb, so check for 24 hex characters by hand.
  // (ObjectId.isValid would also accept any 12 character string anyway)
  if(id.length !== 24 || [...id].some((char) => !"0123456789abcdefABCDEF".includes(char)))
    throw "Invalid MongoDB ID";                // not right mongodb format

  return id;
};

export const validateInvitees = (invitees) => {
  if(invitees === undefined || invitees === null)
    return [];
  if(typeof invitees === "string")
    invitees = [invitees];
  if(!Array.isArray(invitees))
    throw "Invited friends must be a list.";

  let cleaned = [];
  for(const invitee of invitees){
    let id;
    try{
      id = verifyId(invitee).toLowerCase();
    } catch(e){
      throw "Every invited friend must be one of your friends.";
    }
    if(cleaned.includes(id))
      throw "You can't invite the same friend twice.";
    cleaned.push(id);
  }

  return cleaned;
};

export const validateNewInvitees = (invitees) => {
  invitees = validateInvitees(invitees);
  if(invitees.length === 0)
    throw "Choose at least one friend to invite.";

  return invitees;
};

export const validateInviteResponse = (response) => {
  if(!response)
    throw "Choose to join or decline the group.";
  if(typeof response !== "string")
    throw "Invite response must be a string.";

  response = response.trim().toLowerCase();
  if(!["accept", "decline"].includes(response))
    throw "Invite response must be accept or decline.";

  return response;
};