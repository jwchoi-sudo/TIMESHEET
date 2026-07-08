/**
 * 개발 환경 설정
 */
module.exports = {
  env: 'development',
  port: process.env.PORT || 3005,
  mongodb: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/timesheet-dev',
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    },
  },
  session: {
    secret: process.env.SESSION_SECRET || 'dev-secret-key-change-in-production',
    cookie: {
      secure: false, // 개발 환경에서는 HTTP 허용
      httpOnly: true,
      sameSite: 'lax', // 개발 환경에서는 lax
      maxAge: 24 * 60 * 60 * 1000, // 24시간
    },
  },
  logging: {
    level: 'debug',
    console: true,
    file: true,
  },
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15분
    max: 1000, // 개발 환경에서는 더 많은 요청 허용
  },
  cors: {
    origin: '*', // 개발 환경에서는 모든 origin 허용
  },
};
