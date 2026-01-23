const session = require('express-session');
const MongoStore = require('connect-mongo');

// Middleware to check authentication
function isAuthenticated(req, res, next) {
    if (req.isAuthenticated()) {
      return next();
    }
    res.redirect('/');
  }

// Middleware to configure session
function configureSession() {
  const isProduction = process.env.NODE_ENV === 'production';
  
  // 세션 스토어 설정 (프로덕션에서는 MongoDB 사용)
  let store = undefined;
  if (process.env.MONGODB_URI) {
    store = MongoStore.create({
      mongoUrl: process.env.MONGODB_URI,
      touchAfter: 24 * 3600, // 24시간마다 업데이트 (성능 최적화)
    });
  }
  
  return session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: true, // 로그인 전에도 세션 생성 (CSRF 토큰을 위해 필요)
    store: store, // MongoDB 스토어 사용 (프로덕션)
    name: 'sessionId', // 기본 'connect.sid' 대신 커스텀 이름 사용
    cookie: {
      maxAge: 5 * 60 * 60 * 1000, // 5시간
      httpOnly: true, // XSS 공격 방지 (JavaScript에서 쿠키 접근 불가)
      // Render.com 같은 프록시 환경에서는 trust proxy 설정과 함께 사용
      // trust proxy가 설정되어 있으면 req.secure이 올바르게 작동
      secure: isProduction, // HTTPS에서만 전송 (프로덕션 환경, trust proxy와 함께 사용)
      // Render.com 프록시 환경에서는 sameSite를 'lax'로 유지
      // 같은 도메인 내에서만 작동하므로 'lax'가 적절함
      sameSite: 'lax', // CSRF 공격 방지
      // sameSite 옵션:
      // - 'strict': 같은 사이트에서만 쿠키 전송 (가장 엄격)
      // - 'lax': GET 요청은 외부 사이트에서도 허용 (일반적으로 권장)
      // - 'none': 모든 사이트에서 허용 (secure: true 필수, 크로스 도메인 필요 시)
      // 프로덕션 환경에서 프록시를 통한 요청을 위해 'lax' 사용
    },
    // 세션 하이재킹 방지를 위한 추가 설정
    rolling: true, // 요청마다 세션 만료 시간 갱신
  });
}

module.exports = {
  isAuthenticated,
  configureSession,
  // Add other controller functions as needed
};
