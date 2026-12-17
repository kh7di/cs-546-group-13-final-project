import * as helpers from "/helpers.js";

let signupForm = document.getElementById("signup-form");
let loginForm = document.getElementById("login-form");
let createGroupForm = document.getElementById("creategroup-form");
let groupInviteForm = document.getElementById("groupinvite-form");

let errorsWrapper = document.getElementById("errors-wrapper");
let errorList = document.getElementById("errorList");

if(signupForm){
  signupForm.addEventListener("submit", (e) => {
    errorList.replaceChildren();   // no errors. start from scratch!
    let collectErrors = [];

    let firstName = document.getElementById("firstName").value;
    let lastName = document.getElementById("lastName").value;
    let email = document.getElementById("email").value;
    let username = document.getElementById("username").value;
    let password = document.getElementById("password").value;
    let confirmPassword = document.getElementById("confirmPassword").value;
  
    try {
      firstName = helpers.validateFirstName(firstName);
    } catch(err){ collectErrors.push(err); }
    try{
      lastName = helpers.validateLastName(lastName);
    } catch(err){ collectErrors.push(err); }
    
    try{
      email = helpers.validateEmail(email);
    } catch(err){ collectErrors.push(err); }

    try{
      username = helpers.validateUsername(username);
    } catch(err){ collectErrors.push(err); }

    try{
      password = helpers.validatePassword(password);
    } catch(err){ collectErrors.push(err); }

    try{
      confirmPassword = helpers.validatePassword(confirmPassword);
    } catch(err){ collectErrors.push("Check your confirmation password."); }

    if(password !== confirmPassword) collectErrors.push("Passwords must match.");

    if(collectErrors.length > 0){
      e.preventDefault();
      collectErrors.forEach((err) => {
        const li = document.createElement("li");
        li.classList.add("error");
        li.textContent = err;
        errorList.appendChild(li);
      });
      errorsWrapper.hidden = false;
      return;
    }
    errorsWrapper.hidden = true;
  });
};

if(loginForm){
  loginForm.addEventListener("submit", (e) => {
    errorList.replaceChildren();   // no errors. start from scratch!
    let collectErrors = [];

    let username = document.getElementById("username").value;
    let password = document.getElementById("password").value;
    try{
      username = helpers.validateUsername(username);
    } catch(err){ collectErrors.push(err); }

    try{
      password = helpers.verifyLoginPassword(password);
    } catch(err){ collectErrors.push(err); }

    if(collectErrors.length > 0){
      e.preventDefault();
      collectErrors.forEach((err) => {
        const li = document.createElement("li");
        li.classList.add("error");
        li.textContent = err;
        errorList.appendChild(li);
      });
      errorsWrapper.hidden = false;
      return;
    }
    errorsWrapper.hidden = true;
  });
}

if(createGroupForm){
  createGroupForm.addEventListener("submit", (e) => {
    errorList.replaceChildren();
    let collectErrors = [];

    let groupName = document.getElementById("groupName").value;
    let groupDescription = document.getElementById("groupDescription").value;
    let invitees = Array.from(createGroupForm.querySelectorAll('input[name="invitees"]:checked')).map((box) => box.value);

    try{
      groupName = helpers.validateGroupName(groupName);
    } catch(err){ collectErrors.push(err); }

    try{
      groupDescription = helpers.validateGroupDescription(groupDescription);
    } catch(err){ collectErrors.push(err); }

    try{
      invitees = helpers.validateInvitees(invitees);
    } catch(err){ collectErrors.push(err); }

    if(collectErrors.length > 0){
      e.preventDefault();
      collectErrors.forEach((err) => {
        const li = document.createElement("li");
        li.classList.add("error");
        li.textContent = err;
        errorList.appendChild(li);
      });
      errorsWrapper.hidden = false;
      return;
    }
    errorsWrapper.hidden = true;
  });
}

if(groupInviteForm){
  groupInviteForm.addEventListener("submit", (e) => {
    errorList.replaceChildren();
    let collectErrors = [];

    let invitees = Array.from(groupInviteForm.querySelectorAll('input[name="invitees"]:checked')).map((box) => box.value);

    try{
      invitees = helpers.validateNewInvitees(invitees);
    } catch(err){ collectErrors.push(err); }

    if(collectErrors.length > 0){
      e.preventDefault();
      collectErrors.forEach((err) => {
        const li = document.createElement("li");
        li.classList.add("error");
        li.textContent = err;
        errorList.appendChild(li);
      });
      errorsWrapper.hidden = false;
      return;
    }
    errorsWrapper.hidden = true;
  });
}
