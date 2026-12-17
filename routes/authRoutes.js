import {checkZone} from '../public/js/zones.js';
import {inbox} from '../data/planning.js';
import { Router } from "express";
import * as helpers from "../helpers.js";
import { createUser, authenticateUser, getFriendStatuses } from "../data/users.js";
import { requireAuthentication, redirectIfAuthenticated } from "../middleware.js"
import { getGroups, getGroupInvites } from "../data/groups.js"
import { getWeekSchedule } from "../data/events.js";
// plan:
// GET homepage, signup page, login page, sign out page
// POST signup page, login page
// middleware functions needed...
const authRoutes = Router();

// GET /
authRoutes.route("/").get(redirectIfAuthenticated, async (req, res) => {
  try{
    return res.render("home", {
      title: "Overlap",
      style: "home.css"
    });
  } catch(e){
    return res.status(500).json({error: "Home page file missing."});
  }
});

// GET /signup, POST /signup
authRoutes.route("/signup")
  .get(redirectIfAuthenticated, async (req, res) => {
    try{
      return res.render("signup", {
        title: "Overlap | Sign Up",
        style: "forms.css"
      });
    } catch(e){
      return res.status(500).json({error: "Sign up page file missing."});
    }
  })
  .post(redirectIfAuthenticated, async (req, res) => {
    try{
      helpers.verifyFieldsInObject(req.body, ["firstName", "lastName", "username", "email", "password", "confirmPassword"]);
    } catch(e){
      return res.status(400).render("error", {
        title: "Overlap | Sign Up",
        error: e,
        hasError: true
      });
    }

    // duplicate usernames checked in data/ files
    let {firstName, lastName, username, email, password, confirmPassword} = req.body;
    try {
      firstName = helpers.validateFirstName(firstName);
      lastName = helpers.validateLastName(lastName);
      username = helpers.validateUsername(username);
      email = helpers.validateEmail(email);
      password = helpers.validatePassword(password);
      confirmPassword = helpers.validatePassword(confirmPassword);
      if(password !== confirmPassword)  throw { status: 400, message: "Passwords must match." };
      
      const timeZone = checkZone(req.body.timeZone === undefined ? 'UTC' : req.body.timeZone);
      const userCreated = await createUser(firstName, lastName, username, email, password, timeZone);
      if(userCreated && userCreated.userCreated)
        return res.redirect("/login");

    } catch(err){ 
      const status = err.status || 400;
      const errorMessage = typeof err === 'string' ? err : err.message || 'Registration failed.';

      return res.status(status).render('signup', {
        title: "Overlap | Sign Up",
        selectedZone: typeof req.body.timeZone === 'string' ? req.body.timeZone : '',
        error: errorMessage,
        hasError: true,
        style: "forms.css"
      })
    }
  });

// GET /login, POST /login
authRoutes.route("/login")
  .get(redirectIfAuthenticated, async (req, res) => {
    try{
      return res.render("login", {
        title: "Overlap | Log In",
        style: "forms.css"
      });
    } catch(e){
      return res.status(500).json({error: "Log in page file missing."});
    }
  })
  .post(redirectIfAuthenticated, async (req, res) => {
    let signedIn;
    try{
      helpers.verifyFieldsInObject(req.body, ["username", "password"]);
      let {username, password} = req.body;
      username = helpers.validateUsername(username);
      password = helpers.verifyLoginPassword(password);

      const detectedZone = checkZone(req.body.timeZone === undefined ? 'UTC' : req.body.timeZone);
      signedIn = await authenticateUser(username, password, detectedZone);
    } catch(e){
      if(typeof e === "string"){
        return res.status(400).render("login", {
          title: "Overlap | Log In",
          error: e,
          hasError: true,
          style: "forms.css"
        });
      }
      return res.status(500).render("error", {
        title: "Error",
        message: e.message || "Internal server error."
      })
    }

    try{
      req.session.user = signedIn;
      return res.redirect("/profile");
    } catch(e){
      return res.status(500).render("error", {
        title: "Error",
        message: e.message || "Internal server error." // WOMP WOMP
      });
    }
  });

// GET /profile
authRoutes.route('/profile').get(requireAuthentication, async (req, res) => {
  // you can only run this if youre signed in. everyone else gets the 403 forbidden page.
  const account = req.session.user;

  // friends only see each other's name + status here, never event details
  let friends = [];
  try{
    if(account._id) friends = await getFriendStatuses(account._id);
  } catch(e){
    return res.status(500).render("error", {
      title: "Error",
      message: "Could not load your friends. Please try again later."
    });
  }

  // sun-sat in the user's time zone, each day with its events (same events as the full calendar)
  let weekDays = [];
  try{
    weekDays = await getWeekSchedule(account._id, account.timeZone);
  } catch(e){
    return res.status(500).render("error", {
      title: "Error",
      message: "Could not load your events for this week. Please try again later."
    });
  }

  try{
    const {requests,plans} = await inbox(account._id);
    const groups = await getGroups(account._id);
    const groupInvites = await getGroupInvites(account._id);
    const status = account.status || "free";
    return res.render("profile", {
      title: "Overlap | Profile",
      style: "profile.css",
      firstName: account.firstName,
      lastName: account.lastName,
      initial: account.firstName ? account.firstName[0].toUpperCase() : "?",
      username: account.username,
      email: account.email,
      timeZone: account.timeZone,
      status: status,
      statusFree: status === "free",
      statusBusy: status === "busy",
      statusAway: status === "away",
      requests, plans, friends,
      hasFriends: friends.length > 0,
      friendCount: friends.length,
      groups,
      groupCount: groups.length,
      groupInvites: groupInvites,
      hasGroupInvites: groupInvites.length > 0,
      incomingCount: requests.filter(request => request.incoming).length,
      outgoingCount: requests.filter(request => !request.incoming).length,
      weekDays: weekDays
    });
  } catch(e){
    return res.status(500).render("error", {
      title: "Error",
      message: e || "Profile page file missing."
    })
  };
});

// GET /signout
authRoutes.route("/signout").get(requireAuthentication, async (req, res) => {
  try{
    req.session.destroy();
    res.clearCookie("Cookie");
  } catch(e){
    return res.status(500).render("error", {
      title: "Error",
      message: e.message || "Internal server error." // WOMP WOMP
    });
  }

  try{
    return res.status(200).render("signout");
  } catch(e){
    return res.status(500).render("error", {
      title: "Error",
      message: e.message || "Internal server error." // WOMP WOMP
    });
  }
});

export default authRoutes;
