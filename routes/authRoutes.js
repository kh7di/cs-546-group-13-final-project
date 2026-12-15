import { Router } from "express";
import * as helpers from "../helpers.js";
import { createUser, authenticateUser, getFriendStatuses } from "../data/users.js";
import { requireAuthentication, redirectIfAuthenticated } from "../middleware.js"
import { getGroups } from "../data/groups.js"
// plan:
// GET homepage, signup page, login page, sign out page
// POST signup page, login page
// middleware functions needed...
const authRoutes = Router();

// GET /
authRoutes.route("/").get(redirectIfAuthenticated, async (req, res) => {
  try{
    return res.render("home", {
      title: "Calendar Application",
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
        title: "Calendar Application | Sign Up",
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
        title: "Calendar App | Sign Up",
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
      
      const userCreated = await createUser(firstName, lastName, username, email, password);
      if(userCreated && userCreated.userCreated)
        return res.redirect("/login");

    } catch(err){ 
      const status = err.status || 400;
      const errorMessage = typeof err === 'string' ? err : err.message || 'Registration failed.';

      return res.status(status).render('signup', {
        title: "Calendar App | Sign Up",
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
        title: "Calendar Application | Log In",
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

      signedIn = await authenticateUser(username, password);
    } catch(e){
      if(typeof e === "string"){
        return res.status(400).render("login", {
          title: "Calendar App | Log In",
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

// builds sun-sat for the current week so the profile calendar has real dates.
// uses the user's time zone if it's a valid one, otherwise falls back to the server's.
const getCurrentWeek = (timeZone) => {
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  let todayString;
  try{
    // en-CA formats as YYYY-MM-DD
    todayString = new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || undefined }).format(new Date());
  } catch(e){
    todayString = new Intl.DateTimeFormat("en-CA").format(new Date());
  }

  const today = new Date(`${todayString}T00:00:00.000Z`);
  const sunday = new Date(today);
  sunday.setUTCDate(today.getUTCDate() - today.getUTCDay());

  const week = [];
  for(let i = 0; i < 7; i++){
    const day = new Date(sunday);
    day.setUTCDate(sunday.getUTCDate() + i);
    week.push({
      name: dayNames[i],
      date: day.getUTCDate(),
      isToday: day.getTime() === today.getTime()
    });
  }
  return week;
};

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

  try{
    const friendRequests = account.friendRequests || [];
    const status = account.status || "free";
    return res.render("profile", {
      title: "Calendar App | Profile",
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
      friends: friends,
      hasFriends: friends.length > 0,
      friendCount: (account.friends || []).length,
      groups: await getGroups(account._id),
      groupCount: (account.groups || []).length,
      incomingCount: friendRequests.filter((request) => request.direction === "incoming").length,
      outgoingCount: friendRequests.filter((request) => request.direction === "outgoing").length,
      weekDays: getCurrentWeek(account.timeZone)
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