const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const os = require('os');
const logger = require('../config/logger');

/**
 * 헬스 체크 엔드포인트
 * GET /health - 기본 헬스 체크
 * GET /health/detailed - 상세 헬스 체크 (메모리, CPU, DB 상태 등)
 */
router.get('/', async (req, res) => {
  try {
    // MongoDB 연결 상태 확인
    const dbState = mongoose.connection.readyState;
    const isDbConnected = dbState === 1; // 1 = connected

    const health = {
      status: isDbConnected ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      database: {
        status: isDbConnected ? 'connected' : 'disconnected',
        state: dbState, // 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
      },
    };

    const statusCode = isDbConnected ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (error) {
    logger.error('Health check error:', error);
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message,
    });
  }
});

/**
 * 상세 헬스 체크 엔드포인트
 * 메모리, CPU, 데이터베이스 상태 등 상세 정보 제공
 */
router.get('/detailed', async (req, res) => {
  try {
    const dbState = mongoose.connection.readyState;
    const isDbConnected = dbState === 1;

    // 메모리 사용량
    const memUsage = process.memoryUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;

    // CPU 정보
    const cpus = os.cpus();
    const cpuModel = cpus.length > 0 ? cpus[0].model : 'Unknown';
    const cpuCount = cpus.length;

    // MongoDB 연결 정보
    const dbInfo = {
      status: isDbConnected ? 'connected' : 'disconnected',
      state: dbState,
      host: mongoose.connection.host || 'unknown',
      name: mongoose.connection.name || 'unknown',
    };

    // 데이터베이스 연결 테스트 (간단한 쿼리)
    let dbTest = { success: false, latency: null };
    if (isDbConnected) {
      const startTime = Date.now();
      try {
        await mongoose.connection.db.admin().ping();
        dbTest.success = true;
        dbTest.latency = Date.now() - startTime;
      } catch (error) {
        dbTest.error = error.message;
      }
    }

    const health = {
      status: isDbConnected && dbTest.success ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      uptime: {
        process: process.uptime(),
        formatted: formatUptime(process.uptime()),
      },
      memory: {
        process: {
          rss: formatBytes(memUsage.rss), // Resident Set Size
          heapTotal: formatBytes(memUsage.heapTotal),
          heapUsed: formatBytes(memUsage.heapUsed),
          external: formatBytes(memUsage.external),
          arrayBuffers: formatBytes(memUsage.arrayBuffers),
        },
        system: {
          total: formatBytes(totalMem),
          free: formatBytes(freeMem),
          used: formatBytes(usedMem),
          usagePercent: ((usedMem / totalMem) * 100).toFixed(2) + '%',
        },
      },
      cpu: {
        model: cpuModel,
        cores: cpuCount,
        loadAverage: os.loadavg(), // 1분, 5분, 15분 평균 로드
      },
      database: {
        ...dbInfo,
        test: dbTest,
      },
      environment: {
        nodeVersion: process.version,
        platform: os.platform(),
        arch: os.arch(),
        nodeEnv: process.env.NODE_ENV || 'development',
      },
    };

    const statusCode = isDbConnected && dbTest.success ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (error) {
    logger.error('Detailed health check error:', error);
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error.message,
    });
  }
});

/**
 * 바이트를 읽기 쉬운 형식으로 변환
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

/**
 * 업타임을 읽기 쉬운 형식으로 변환
 */
function formatUptime(seconds) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`);

  return parts.join(' ');
}

module.exports = router;
