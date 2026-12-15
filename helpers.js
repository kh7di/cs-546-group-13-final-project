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