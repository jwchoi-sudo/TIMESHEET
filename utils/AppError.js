/**
 * 커스텀 애플리케이션 에러 클래스
 * 운영 에러와 프로그래밍 에러를 구분하기 위해 사용됩니다.
 */
class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
