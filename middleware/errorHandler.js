/**
 * 중앙화된 에러 핸들링 미들웨어
 * 모든 에러를 일관된 방식으로 처리합니다.
 */

const AppError = require('../utils/AppError');
const logger = require('../config/logger');

/**
 * 개발 환경에서의 에러 응답 포맷
 */
const sendErrorDev = (err, res) => {
  res.status(err.statusCode).json({
    status: err.status,
    error: err,
    message: err.message,
    stack: err.stack
  });
};

/**
 * 프로덕션 환경에서의 에러 응답 포맷
 */
const sendErrorProd = (err, res) => {
  // 운영 에러인 경우: 신뢰할 수 있는 에러이므로 클라이언트에 메시지 전달
  if (err.isOperational) {
    res.status(err.statusCode).json({
      status: err.status,
      message: err.message
    });
  } else {
    // 프로그래밍 에러인 경우: 에러 세부 정보를 노출하지 않음
    logger.error('ERROR 💥', err);
    res.status(500).json({
      status: 'error',
      message: 'Something went wrong!'
    });
  }
};

/**
 * MongoDB 중복 키 에러 처리
 */
const handleDuplicateFieldsDB = (err) => {
  const value = err.errmsg.match(/(["'])(\\?.)*?\1/)[0];
  const message = `Duplicate field value: ${value}. Please use another value!`;
  return new AppError(message, 400);
};

/**
 * MongoDB 유효성 검사 에러 처리
 */
const handleValidationErrorDB = (err) => {
  const errors = Object.values(err.errors).map(el => el.message);
  const message = `Invalid input data. ${errors.join('. ')}`;
  return new AppError(message, 400);
};

/**
 * MongoDB Cast 에러 처리 (잘못된 ID 형식)
 */
const handleCastErrorDB = (err) => {
  const message = `Invalid ${err.path}: ${err.value}`;
  return new AppError(message, 400);
};

/**
 * 메인 에러 핸들러 미들웨어
 */
const errorHandler = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  // 에러 로깅
  logger.error(`${err.statusCode} - ${err.message}`, {
    error: err,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    user: req.user ? req.user.id : 'anonymous'
  });

  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(err, res);
  } else {
    let error = { ...err };
    error.message = err.message;

    // MongoDB 에러 처리
    if (error.name === 'CastError') error = handleCastErrorDB(error);
    if (error.code === 11000) error = handleDuplicateFieldsDB(error);
    if (error.name === 'ValidationError') error = handleValidationErrorDB(error);

    sendErrorProd(error, res);
  }
};

module.exports = errorHandler;
