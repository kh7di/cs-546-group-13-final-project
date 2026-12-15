// logs for every request!
export const requestLogger = (req, res, next) => {
  let request = `[${new Date().toUTCString()}]: ${req.method} ${req.path} (${(req.session && req.session.user) ? `Authenticated` : `Non-Authenticated`})`;
  console.log(request);
  next();
};

// used for
// GET /profile
// GET /signout
// for any calendar/group views too

// If NOT authenticated -> redirect to /signin
// If authenticated -> next()
// checks if someone is signed in. if not, go sign in!
export const requireAuthentication = (req, res, next) => {
  if(!req.session.user){
    return res.redirect("/login");
  }
  return next(); 
};


// GET  /login
// POST /login
// GET  /signup
// POST /signup
//
// If NOT authenticated -> next() (you can sign in or register.)
// If authenticated -> redirect to /profile
// check if someone is signed in. if they are, they cant move on.
export const redirectIfAuthenticated = (req, res, next) => {
  if(req.session?.user){
    return res.redirect("/profile");
  }
  return next();
};

// same idea as requireAuthentication, but for the /api routes.
// fetch() calls want json back with a 401, not a redirect to the login page.
export const requireApiAuthentication = (req, res, next) => {
  if(!req.session.user){
    return res.status(401).json({ error: "You must be logged in to do that." });
  }
  return next();
};
