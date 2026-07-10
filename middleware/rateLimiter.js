const rateLimit = require('express-rate-limit');

// 일반 API 요청 제한
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15분
  max: 1000, // 최대 1000 요청
  message: {
    ok: false,
    error: 'Too many requests from this IP, please try again later.'
  },
  standardHeaders: true, // `RateLimit-*` 헤더 반환
  legacyHeaders: false, // `X-RateLimit-*` 헤더 비활성화
});

// 로그인 시도 제한 (더 엄격)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15분
  max: 5, // 최대 5회 시도
  message: {
    ok: false,
    error: 'Too many login attempts, please try again after 15 minutes.'
  },
  skipSuccessfulRequests: true, // 성공한 요청은 카운트에서 제외
});

// Timesheet 생성/수정 제한
const timesheetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1시간
  max: 500, // 최대 500회
  message: {
    ok: false,
    error: 'Too many timesheet submissions, please try again later.'
  },
});

module.exports = {
  apiLimiter,
  loginLimiter,
  timesheetLimiter
};
