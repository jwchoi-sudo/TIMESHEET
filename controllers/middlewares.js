const session = require('express-session');

// Middleware to check authentication
function isAuthenticated(req, res, next) {
    if (req.isAuthenticated()) {
      return next();
    }
    res.redirect('/');
  }

// Middleware to configure session
function configureSession() {
  return session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 30 * 60 * 1000, // Set the session timeout to 30 seconds
    },
  });
}


module.exports = {
  isAuthenticated,
  configureSession,
  // Add other controller functions as needed
};
