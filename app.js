// Load env first and validate
require('dotenv').config();

// Windows: Node may default to 127.0.0.1 DNS stub which refuses SRV lookups.
// Must run before connect-mongo / mongoose (session store connects at startup).
const dns = require('dns');
const dnsServers = dns.getServers();
if (dnsServers.length === 0 || dnsServers.every((s) => s.startsWith('127.'))) {
  dns.setServers(['8.8.8.8', '1.1.1.1', ...dnsServers]);
}

const { validateEnv } = require('./config/env');
validateEnv(); // 필수 환경 변수 검증

// Core
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const methodOverride = require('method-override');
const { methodFromBody } = require('./utils/methodOverride');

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

// Error Handling
const errorHandler = require('./middleware/errorHandler');

// Logging
const logger = require('./config/logger');

// Rate Limiting
const { apiLimiter, loginLimiter } = require('./middleware/rateLimiter');

// Routers
const indexRouter = require('./routes/index');
const markdownRouter = require('./routes/auditguide');
const healthRouter = require('./routes/health');
const adminRouter = require('./routes/admin');
const analysisRouter = require('./routes/analysis');
const archiveRouter = require('./routes/archive');
const mailRegisterRouter = require('./routes/mailRegister');
const calendarRouter = require('./routes/calendar');
const sharePointRouter = require('./routes/sharePointRoutes');

// App
const app = express();

/* ---------------------------------------------------
 * 0) Trust Proxy (프로덕션 환경에서 프록시 신뢰 설정)
 * --------------------------------------------------- */
// Render.com 같은 플랫폼은 프록시를 사용하므로 trust proxy 설정 필요
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1); // 첫 번째 프록시를 신뢰
}
app.set('views', path.join(__dirname, 'views'));
app.set('view engine', 'ejs');
app.use(expressLayouts);
app.set('layout', 'layouts/layout'); // views/layouts/layout.ejs

/* ---------------------------------------------------
 * 2) Logger / parsers / cookies
 * --------------------------------------------------- */
// morgan을 winston과 통합
app.use(morgan('combined', {
  stream: {
    write: (message) => logger.info(message.trim())
  }
}));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(methodOverride(methodFromBody)); // PUT, DELETE 요청 지원

/* ---------------------------------------------------
 * 3) Static (CSRF보다 반드시 앞에!)
 *    개발 중 캐시를 약하게 해서 최신 파일을 바로 받도록 설정
 * --------------------------------------------------- */
const isDev = process.env.NODE_ENV !== 'production';
app.locals.assetVersion = isDev
  ? Date.now()
  : (process.env.RENDER_GIT_COMMIT || require('./package.json').version || Date.now());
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
 * 4) Session → Passport (순서 매우 중요!)
 * --------------------------------------------------- */
app.use(configureSession());
app.use(passport.initialize());
app.use(passport.session());

/* ---------------------------------------------------
 * 5) res.locals (기본 설정, CSRF 토큰은 나중에 추가)
 * --------------------------------------------------- */
app.use((req, res, next) => {
  // layout에서 캐시버스트
  res.locals.assetVersion = app.locals.assetVersion;
  // CSRF 토큰은 CSRF 미들웨어 적용 후에 설정됨
  res.locals.csrfToken = null;
  next();
});

/* ---------------------------------------------------
 * 6) Helmet - 보안 헤더 설정
 * --------------------------------------------------- */
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: ["'self'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net", "https://cdnjs.cloudflare.com"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      fontSrc: ["'self'", "https://cdnjs.cloudflare.com"],
      imgSrc: ["'self'", "data:", "https:"]
    }
  }
}));

/* ---------------------------------------------------
 * 7) DB - MongoDB 연결 관리 개선
 * --------------------------------------------------- */
const mongoose = require('mongoose');
const MongodbURI = process.env.MONGODB_URI;

// MongoDB 연결 옵션 설정
const mongooseOptions = {
  // 서버 선택 옵션
  serverSelectionTimeoutMS: 5000, // 서버 선택 타임아웃 (5초)
  socketTimeoutMS: 45000, // 소켓 타임아웃 (45초)
  
  // 연결 풀 설정
  maxPoolSize: 10, // 최대 연결 풀 크기
  minPoolSize: 5, // 최소 연결 풀 크기
  
  // 재시도 설정
  retryWrites: true, // 쓰기 작업 재시도
  retryReads: true, // 읽기 작업 재시도
};

// MongoDB 연결
mongoose.connect(MongodbURI, mongooseOptions).catch((err) => {
  logger.error('MongoDB initial connection error:', err);
});

const db = mongoose.connection;

// 재연결 관련 변수 (모듈 스코프에 유지)
let retryCount = 0;
let isReconnecting = false;
const maxRetries = 5;
const retryDelay = 5000; // 5초 대기

// 재연결 시도 함수
const attemptReconnect = async () => {
  // 이미 연결되어 있으면 재연결 불필요
  if (db.readyState === 1) {
    logger.info('MongoDB already connected, skipping reconnection');
    isReconnecting = false;
    retryCount = 0;
    return;
  }

  if (isReconnecting) {
    return; // 이미 재연결 중이면 중복 실행 방지
  }

  if (retryCount >= maxRetries) {
    logger.error('MongoDB reconnection failed after maximum retries');
    isReconnecting = false;
    return;
  }

  isReconnecting = true;
  retryCount++;
  logger.info(`MongoDB reconnection attempt ${retryCount}/${maxRetries}`);

  try {
    // 이미 연결 중이면 기다림
    if (db.readyState === 2) {
      logger.info('MongoDB connection in progress, waiting...');
      isReconnecting = false;
      return;
    }

    // 연결이 끊어진 상태에서만 재연결 시도
    if (db.readyState === 0 || db.readyState === 3) {
      await mongoose.connect(MongodbURI, mongooseOptions);
      logger.info('MongoDB reconnected successfully');
      retryCount = 0; // 성공 시 재시도 카운터 리셋
      isReconnecting = false;
    } else {
      logger.info(`MongoDB connection state: ${db.readyState}, skipping reconnect`);
      isReconnecting = false;
    }
  } catch (error) {
    logger.error(`MongoDB reconnection attempt ${retryCount} failed:`, error);
    isReconnecting = false;
    setTimeout(attemptReconnect, retryDelay);
  }
};

// 연결 이벤트 핸들러
db.once('open', () => {
  logger.info('MongoDB connection opened');
});

db.on('connected', () => {
  logger.info('MongoDB connected successfully', {
    host: db.host,
    port: db.port,
    name: db.name,
  });
  retryCount = 0; // 연결 성공 시 재시도 카운터 리셋
  isReconnecting = false;
});

db.on('disconnected', () => {
  logger.warn('MongoDB disconnected');
  // 연결이 끊어진 경우 재연결 시도
  if (!isReconnecting && (db.readyState === 0 || db.readyState === 3)) {
    setTimeout(attemptReconnect, retryDelay);
  }
});

db.on('reconnected', () => {
  logger.info('MongoDB reconnected');
  retryCount = 0;
  isReconnecting = false;
});

// 에러 핸들러 (단일 핸들러로 통합)
db.on('error', (err) => {
  logger.error('MongoDB connection error:', err);
  // 연결이 끊어진 경우에만 재연결 시도
  if (!isReconnecting && (db.readyState === 0 || db.readyState === 3)) {
    setTimeout(attemptReconnect, retryDelay);
  }
});

// Graceful shutdown - 애플리케이션 종료 시 MongoDB 연결 종료
process.on('SIGINT', async () => {
  logger.info('SIGINT received, closing MongoDB connection...');
  try {
    await mongoose.connection.close();
    logger.info('MongoDB connection closed gracefully');
    process.exit(0);
  } catch (err) {
    logger.error('Error closing MongoDB connection:', err);
    process.exit(1);
  }
});

process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, closing MongoDB connection...');
  try {
    await mongoose.connection.close();
    logger.info('MongoDB connection closed gracefully');
    process.exit(0);
  } catch (err) {
    logger.error('Error closing MongoDB connection:', err);
    process.exit(1);
  }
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
 * 9) Routes (로그인 라우트는 CSRF 전에 배치)
 * --------------------------------------------------- */

// 로그인 페이지 - 세션 초기화 및 CSRF 토큰 생성
// CSRF 미들웨어를 로그인 페이지에만 적용하여 토큰 생성
const loginCsrf = csrf();
app.get('/', loginCsrf, async (req, res, next) => {
  try {
    // 세션 초기화 (CSRF 토큰 생성을 위해 필요)
    if (!req.session.initialized) {
      req.session.initialized = true;
    }
    
    const markdown = false;
    const error = req.query.error === 'csrf' ? 'Security check failed. Please try again.' : null;
    // CSRF 토큰을 명시적으로 전달 (loginCsrf 미들웨어가 req.csrfToken()을 생성)
    const csrfToken = req.csrfToken();
    res.render('entry', { markdown, error, csrfToken }); // entry.ejs에서 <%= csrfToken %> hidden 사용
  } catch (err) {
    next(err);
  }
});

// 로그인 처리 - CSRF 검증 포함 (로그인 페이지에서 생성된 토큰 사용)
app.post(
  '/',
  loginLimiter, // Rate Limiting 적용
  loginCsrf, // 로그인 페이지에서 생성된 CSRF 토큰 검증
  passport.authenticate('local', { failureRedirect: '/' }),
  (req, res) => {
    // 로그인 성공 로깅
    logger.info(`User logged in: ${req.user.username}`, { userId: req.user.id, ip: req.ip });
    
    // 세션 ID 재생성 (세션 고정 공격 방지)
    // Passport가 이미 req.user를 설정했으므로, 세션 재생성 후에도 유지됨
    req.session.regenerate((err) => {
      if (err) {
        logger.error('Session regeneration error:', err);
        // 재생성 실패 시에도 로그인은 유지 (보안은 약간 낮아지지만 기능은 작동)
        const page = req.query.page || 1;
        const limit = req.query.limit || 1000;
        return res.redirect(`/index?page=${page}&limit=${limit}`);
      }
      
      // 세션 재생성 후 Passport 세션 복원
      req.login(req.user, (loginErr) => {
        if (loginErr) {
          logger.error('Login error after session regeneration:', loginErr);
          const page = req.query.page || 1;
          const limit = req.query.limit || 1000;
          return res.redirect(`/index?page=${page}&limit=${limit}`);
        }
        
        const page = req.query.page || 1;
        const limit = req.query.limit || 1000;
        res.redirect(`/index?page=${page}&limit=${limit}`);
      });
    });
  }
);

/* ---------------------------------------------------
 * 10) CSRF 미들웨어 (로그인 라우트 이후에 적용)
 * --------------------------------------------------- */
// CSRF (세션 기반). 기본적으로 GET/HEAD/OPTIONS는 허용됨.
app.use(csrf());

// res.locals 업데이트 (CSRF 토큰 포함)
app.use((req, res, next) => {
  try {
    res.locals.csrfToken = req.csrfToken(); // EJS에서 <%= csrfToken %>
  } catch {
    res.locals.csrfToken = null;
  }
  next();
});

const mailRegisterLocals = require('./middleware/mailRegisterLocals');
app.use(mailRegisterLocals);

// 헬스 체크 라우트 (인증 불필요, Rate Limiting 제외)
app.use('/health', healthRouter);

// 보호된 라우트 (Rate Limiting 적용)
app.use('/index', apiLimiter, isAuthenticated, indexRouter);
app.use('/auditguide', apiLimiter, isAuthenticated, markdownRouter);
app.use('/admin', adminRouter);
app.use('/analysis', analysisRouter);
app.use('/archive', archiveRouter);
app.use('/mail-register', mailRegisterRouter);
app.use('/calendar', apiLimiter, calendarRouter);
app.use('/api/sharepoint', apiLimiter, sharePointRouter);

// (옵션) 임시 페이지
app.get('/schedule', isAuthenticated, (req, res, next) => res.render('schedule'));
app.get('/temp', isAuthenticated, (req, res, next) => res.render('temp'));

/* ---------------------------------------------------
 * 10) CSRF/기타 에러 핸들러
 * --------------------------------------------------- */
app.use((err, req, res, next) => {
  if (err.code === 'EBADCSRFTOKEN') {
    // CSRF 실패 - 로그인 페이지로 리다이렉트
    logger.warn('CSRF token validation failed', { 
      path: req.path, 
      method: req.method,
      ip: req.ip,
      hasSession: !!req.session 
    });
    
    if (req.accepts('json')) {
      return res.status(403).json({ ok: false, error: 'Invalid CSRF token. Please refresh the page and try again.' });
    }
    
    // 로그인 페이지로 리다이렉트 (세션 재생성)
    if (req.path === '/' && req.method === 'POST') {
      // 로그인 페이지에서 발생한 경우 세션 재생성 후 리다이렉트
      req.session.regenerate(() => {
        res.redirect('/?error=csrf');
      });
    } else {
      return res.status(403).render('error', { 
        message: 'Security check failed. Please refresh the page and try again.', 
        error: process.env.NODE_ENV === 'development' ? err : {} 
      });
    }
    return;
  }
  next(err);
});

/* ---------------------------------------------------
 * 11) 404 & 일반 에러 핸들러
 * --------------------------------------------------- */
const createError = require('http-errors');

// 404 핸들러
app.use((req, res, next) => {
  next(createError(404, `Route ${req.originalUrl} not found`));
});

// HTML 응답을 위한 에러 핸들러 (기존 호환성 유지)
app.use((err, req, res, next) => {
  // JSON 요청인 경우 중앙화된 에러 핸들러로 전달
  if (req.accepts('json') && !req.accepts('html')) {
    return errorHandler(err, req, res, next);
  }
  
  // HTML 응답 (기존 방식 유지)
  res.locals.message = err.message;
  res.locals.error = req.app.get('env') === 'development' ? err : {};
  res.status(err.status || 500);
  res.render('error');
});

// 중앙화된 에러 핸들러 (JSON 응답 및 모든 에러 처리)
app.use(errorHandler);

module.exports = app;