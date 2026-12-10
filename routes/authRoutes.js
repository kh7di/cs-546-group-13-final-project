import { Router } from "express";
import * as helpers from "../helpers.js";
import { createUser, authenticateUser } from "../data/users.js";
import { requireAuthentication, redirectIfAuthenticated } from "../middleware.js"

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

// GET /profile
authRoutes.route('/profile').get(requireAuthentication, async (req, res) => {
  // you can only run this if youre signed in. everyone else gets the 403 forbidden page.
  const account = req.session.user;
  try{
    return res.render("profile", {
      title: "Calendar App | Profile",
      firstName: account.firstName,
      username: account.username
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