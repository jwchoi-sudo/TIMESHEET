require('dotenv').config();

const createError = require('http-errors');
const path = require('path');
const cookieParser = require('cookie-parser');
const logger = require('morgan');
const helmet = require('helmet'); // Basic protection module
const expressLayouts = require('express-ejs-layouts');

const express = require('express');
const passport = require('passport') // Passport
const LocalStrategy = require('passport-local').Strategy

// Controllers
const {isAuthenticated, configureSession} = require('./controllers/middlewares'); // Adjust the path as needed

// Bcrypt
const bcrypt = require('bcrypt')

// APP
const app = express();

// Use express-ejs-layouts middleware
app.use(expressLayouts);

// Routing
const indexRouter = require('./routes/index');
const markdownRouter = require('./routes/auditguide');

// view engine setup
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
app.set('layout', 'layouts/layout'); // Specify the default layout file (layouts/layout.ejs)

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// Set Statics
app.use(express.static(path.join(__dirname, 'public')));

// helmet
// app.use(helmet());
// app.use(
//   helmet.contentSecurityPolicy({
//     directives: {
//       defaultSrc: ["'self'"],
//     },
//   })
// );

//MongoDB
const mongoose = require('mongoose');

const MongodbURI = process.env.MONGODB_URI
mongoose.connect(MongodbURI);
const db = mongoose.connection;

db.on('error', console.error.bind(console, 'MongoDB connection error:'));
db.once('open', () => {
  console.log('Connected to MongoDB');
});

// Handle MongoDB connection error
db.on('error', (err) => {
  console.error('MongoDB connection error:', err);
  process.exit(1); // Exit the application if unable to connect to MongoDB
});

// session
app.use(configureSession());

// Passport Local Strategy
app.use(passport.initialize())
app.use(passport.session())

// Users
const saltRounds = 10;
const users = [{
  id: 1,
  username: 'user',
  // Assume user1Password is the user's actual password
  password: process.env.PASSWORD
}];

// Generate a salt and hash password for each user
users.forEach(user => {
  bcrypt.genSalt(saltRounds, (err, salt) => {
    if (err) {
      console.error('Error generating salt:', err);
    } else {
      bcrypt.hash(user.password, salt, (err, hash) => {
        if (err) {
          console.error('Error hashing password:', err);
        } else {
          // Update the user object with the hashed password
          user.passwordHash = hash;
        }
      });
    }
  });
});

// Passport local strategy setup
passport.use(new LocalStrategy((username, password, done) => {
  const user = users.find(u => u.username === username);

  if (!user) {
    return done(null, false, { message: 'Incorrect username.' });
  }

  bcrypt.compare(password, user.passwordHash, (err, isValid) => {
    if (err) {
      return done(err);
    }

    if (!isValid) {
      return done(null, false, { message: 'Incorrect password.' });
    }

    return done(null, user);
  });
}));

// Serialize user to store in session
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserialize user from session
passport.deserializeUser((id, done) => {
  const user = users.find(u => u.id === id);
  done(null, user);
});

app.get('/', async function(req, res, next) {
  try {
    const markdown = false;
    res.render('entry', {markdown});
  } catch (error) {
    // Handle any errors here
    next(error);
  }
});

app.post('/', function(req, res, next) {
  next(); // Continue to passport.authenticate
}, passport.authenticate('local', {
  failureRedirect: '/',
}), function(req, res) {
  console.log("Authentication successful.");

  // 쿼리 파라미터 유지
  const page = req.query.page || 1;
  const limit = req.query.limit || 100;
  res.redirect(`/index?page=${page}&limit=${limit}`);
});

app.use('/index', isAuthenticated, indexRouter);
app.use('/auditguide', isAuthenticated, markdownRouter);

// Under Construction
app.get('/schedule', function(req, res, next) {
  try {
    res.render('schedule');
  } catch (error) {
    // Handle any errors here
    next(error);
  }
});

// Under Construction
app.get('/temp', function(req, res, next) {
  try {
    res.render('temp');
  } catch (error) {
    // Handle any errors here
    next(error);
  }
});


// catch 404 and forward to error handler
app.use(function(req, res, next) {
  next(createError(404));
});

// error handler
app.use(function(err, req, res, next) {
  // set locals, only providing error in development
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};

  // render the error page
  res.status(err.status || 500);
  res.render('error');
});

module.exports = app;
