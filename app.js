// Load env first
require('dotenv').config();

// Core
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const logger = require('morgan');

// Security / Templates
const helmet = require('helmet');                 // (선택) 기본 보안 헤더
const csrf = require('csurf');                    // CSRF protection
const expressLayouts = require('express-ejs-layouts');

// Auth
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcrypt');

// Controllers / Session
const { isAuthenticated, configureSession } = require('./controllers/middlewares');

// Routers
const indexRouter = require('./routes/index');
const markdownRouter = require('./routes/auditguide');

// App
const app = express();

/* ---------------------------------------------------
 * 1) View engine & layout
 * --------------------------------------------------- */
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
app.use(expressLayouts);
app.set('layout', 'layouts/layout'); // views/layouts/layout.ejs

/* ---------------------------------------------------
 * 2) Logger / parsers / cookies
 * --------------------------------------------------- */
app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

/* ---------------------------------------------------
 * 3) Static (CSRF보다 반드시 앞에!)
 *    개발 중 캐시를 약하게 해서 최신 파일을 바로 받도록 설정
 * --------------------------------------------------- */
const isDev = process.env.NODE_ENV !== 'production';
app.locals.assetVersion = isDev ? Date.now() : (require('./package.json').version || Date.now());
app.use(
  express.static(path.join(__dirname, 'public'), {
    etag: !isDev,
    lastModified: !isDev,
    maxAge: isDev ? 0 : '1d',
    setHeaders: (res) => {
      if (isDev) res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    },
  })
);

/* ---------------------------------------------------
 * 4) Session → Passport → CSRF (순서 매우 중요!)
 * --------------------------------------------------- */
app.use(configureSession());
app.use(passport.initialize());
app.use(passport.session());

// CSRF (세션 기반). 기본적으로 GET/HEAD/OPTIONS는 허용됨.
app.use(csrf());

/* ---------------------------------------------------
 * 5) res.locals (모든 뷰에서 사용 가능)
 * --------------------------------------------------- */
app.use((req, res, next) => {
  try {
    res.locals.csrfToken = req.csrfToken(); // EJS에서 <%= csrfToken %>
  } catch {
    res.locals.csrfToken = null;
  }
  // layout에서 캐시버스트
  res.locals.assetVersion = app.locals.assetVersion;
  next();
});

/* ---------------------------------------------------
 * 6) (선택) Helmet - 필요하면 주석 해제
 * --------------------------------------------------- */
// app.use(helmet());

/* ---------------------------------------------------
 * 7) DB
 * --------------------------------------------------- */
const mongoose = require('mongoose');
const MongodbURI = process.env.MONGODB_URI;
mongoose.connect(MongodbURI);
const db = mongoose.connection;

db.on('error', (err) => {
  console.error('MongoDB connection error:', err);
});
db.once('open', () => {
  console.log('Connected to MongoDB');
});

/* ---------------------------------------------------
 * 8) Passport Local Strategy
 *    - 시작 시 동기 해시 생성으로 레이스컨디션 제거
 * --------------------------------------------------- */
const users = [
  {
    id: 1,
    username: 'user',
    passwordHash: bcrypt.hashSync(process.env.PASSWORD || 'changeme', 10),
  },
];

passport.use(
  new LocalStrategy((username, password, done) => {
    const user = users.find((u) => u.username === username);
    if (!user) return done(null, false, { message: 'Incorrect username.' });

    const ok = bcrypt.compareSync(password, user.passwordHash);
    if (!ok) return done(null, false, { message: 'Incorrect password.' });
    return done(null, user);
  })
);

passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser((id, done) => {
  const user = users.find((u) => u.id === id);
  done(null, user || false);
});

/* ---------------------------------------------------
 * 9) Routes
 * --------------------------------------------------- */

// 로그인 페이지
app.get('/', async (req, res, next) => {
  try {
    const markdown = false;
    res.render('entry', { markdown }); // entry.ejs에서 <%= csrfToken %> hidden 사용
  } catch (err) {
    next(err);
  }
});

// 로그인 처리 (폼에 name="_csrf" 포함)
app.post(
  '/',
  (req, res, next) => next(),
  passport.authenticate('local', { failureRedirect: '/' }),
  (req, res) => {
    const page = req.query.page || 1;
    const limit = req.query.limit || 1000;
    res.redirect(`/index?page=${page}&limit=${limit}`);
  }
);

// 보호된 라우트
app.use('/index', isAuthenticated, indexRouter);
app.use('/auditguide', isAuthenticated, markdownRouter);

// (옵션) 임시 페이지
app.get('/schedule', isAuthenticated, (req, res, next) => res.render('schedule'));
app.get('/temp', isAuthenticated, (req, res, next) => res.render('temp'));

/* ---------------------------------------------------
 * 10) CSRF/기타 에러 핸들러
 * --------------------------------------------------- */
app.use((err, req, res, next) => {
  if (err.code === 'EBADCSRFTOKEN') {
    // CSRF 실패
    if (req.accepts('json')) return res.status(403).json({ ok: false, error: 'Invalid CSRF token' });
    // 플래시 쓰신다면: req.flash('error', 'Security check failed. Please refresh and try again.');
    return res.status(403).render('error', { message: 'Invalid CSRF token', error: err });
  }
  next(err);
});

/* ---------------------------------------------------
 * 11) 404 & 일반 에러 핸들러
 * --------------------------------------------------- */
const createError = require('http-errors');

app.use((req, res, next) => next(createError(404)));

app.use((err, req, res, next) => {
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};
  res.status(err.status || 500);
  res.render('error');
});

module.exports = app;