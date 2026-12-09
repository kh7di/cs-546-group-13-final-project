import { Router } from "express";
import * as helpers from "../helpers.js";
import { createUser } from "../data/users.js";
// plan:
// GET homepage, signup page, login page, sign out page
// POST signup page, login page
// middleware functions needed...
const authRoutes = Router();

// GET /
authRoutes.route("/").get(async (req, res) => {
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
  .get(async (req, res) => {
    try{
      return res.render("signup", {
        title: "Calendar Application | Sign Up",
        style: "forms.css"
      });
    } catch(e){
      return res.status(500).json({error: "Sign up page file missing."});
    }
  })
  .post(async (req, res) => {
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
  .get(async (req, res) => {
    try{
      return res.render("login", {
        title: "Calendar Application | Log In",
        style: "forms.css"
      });
    } catch(e){
      return res.status(500).json({error: "Log in page file missing."});
    }
  })
  .post(async (req, res) => {
    
  });

// GET /signout
authRoutes.route("/signout")
  .get(async (req, res) => {
    try{
      return res.render("signout", {
        title: "Calendar Application | Sign Out"
      });
    } catch(e){
      return res.status(500).json({error: "Sign out page file missing."});
    }
  });

export default authRoutes;