/**
 * 환경별 설정 로더
 * NODE_ENV에 따라 적절한 설정 파일을 로드합니다.
 */

const env = process.env.NODE_ENV || 'development';

let config;

try {
  if (env === 'production') {
    config = require('./production');
  } else if (env === 'test') {
    config = require('./development'); // 테스트 환경은 개발 설정 사용
  } else {
    config = require('./development');
  }
} catch (error) {
  console.error(`Failed to load config for environment: ${env}`, error);
  // 기본값으로 개발 설정 사용
  config = require('./development');
}

module.exports = config;
