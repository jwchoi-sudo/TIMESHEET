/**
 * 환경 변수 검증 모듈
 * 필수 환경 변수가 설정되지 않은 경우 앱 시작을 중단합니다.
 */

require('dotenv').config();

const requiredEnvVars = [
  'MONGODB_URI',
  'SESSION_SECRET',
  'PASSWORD'
];

/**
 * 환경 변수 검증 함수
 * 필수 환경 변수가 없으면 에러 메시지를 출력하고 프로세스를 종료합니다.
 */
function validateEnv() {
  const missingVars = [];

  requiredEnvVars.forEach(varName => {
    if (!process.env[varName]) {
      missingVars.push(varName);
    }
  });

  if (missingVars.length > 0) {
    console.error('\n❌ 필수 환경 변수가 설정되지 않았습니다:');
    missingVars.forEach(varName => {
      console.error(`   - ${varName}`);
    });
    console.error('\n.env 파일을 확인하고 필수 환경 변수를 설정해주세요.\n');
    process.exit(1);
  }

  console.log('✅ 환경 변수 검증 완료');
}

module.exports = {
  validateEnv
};
