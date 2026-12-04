import { Router } from "express";

// plan:
// GET homepage, signup page, login page, sign out page
// POST signup page, login page
// middleware functions needed...
const authRoutes = Router();

// GET /
authRoutes.route("/").get(async (req, res) => {
  try{
    return res.render("home", {
      title: "Calendar Application"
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
        title: "Calendar Application | Sign Up"
      });
    } catch(e){
      return res.status(500).json({error: "Sign up page file missing."});
    }
  })
  .post(async (req, res) => {

  });

// GET /login, POST /login
authRoutes.route("/login")
  .get(async (req, res) => {
    try{
      return res.render("login", {
        title: "Calendar Application | Log In"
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