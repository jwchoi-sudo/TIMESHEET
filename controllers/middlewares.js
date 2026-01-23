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
  const isProduction = process.env.NODE_ENV === 'production';
  
  return session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    name: 'sessionId', // 기본 'connect.sid' 대신 커스텀 이름 사용
    cookie: {
      maxAge: 5 * 60 * 60 * 1000, // 5시간
      httpOnly: true, // XSS 공격 방지 (JavaScript에서 쿠키 접근 불가)
      secure: isProduction, // HTTPS에서만 전송 (프로덕션 환경)
      sameSite: 'lax', // CSRF 공격 방지 (strict보다 호환성 좋음)
      // sameSite 옵션:
      // - 'strict': 같은 사이트에서만 쿠키 전송 (가장 엄격)
      // - 'lax': GET 요청은 외부 사이트에서도 허용 (일반적으로 권장)
      // - 'none': 모든 사이트에서 허용 (secure: true 필수)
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
