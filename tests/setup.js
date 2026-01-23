// Jest setup file
// 환경 변수 설정
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/timesheet-test';
process.env.SESSION_SECRET = 'test-secret-key';
process.env.PASSWORD = 'test-password';

// MongoDB 연결 모킹 (필요시)
// jest.mock('../app', () => ({
//   // 모킹 설정
// }));
