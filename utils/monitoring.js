const os = require('os');
const logger = require('../config/logger');

/**
 * 모니터링 유틸리티
 * 시스템 리소스 모니터링 및 메트릭 수집
 */
class Monitoring {
  /**
   * 메모리 사용량 정보 가져오기
   * @returns {Object} 메모리 사용량 정보
   */
  static getMemoryUsage() {
    const memUsage = process.memoryUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;

    return {
      process: {
        rss: memUsage.rss, // Resident Set Size (실제 메모리 사용량)
        heapTotal: memUsage.heapTotal, // 힙 총 크기
        heapUsed: memUsage.heapUsed, // 힙 사용량
        external: memUsage.external, // C++ 객체 바인딩 메모리
        arrayBuffers: memUsage.arrayBuffers, // ArrayBuffer 메모리
      },
      system: {
        total: totalMem,
        free: freeMem,
        used: usedMem,
        usagePercent: (usedMem / totalMem) * 100,
      },
    };
  }

  /**
   * CPU 정보 가져오기
   * @returns {Object} CPU 정보
   */
  static getCpuInfo() {
    const cpus = os.cpus();
    return {
      model: cpus.length > 0 ? cpus[0].model : 'Unknown',
      cores: cpus.length,
      loadAverage: os.loadavg(), // [1분, 5분, 15분] 평균 로드
    };
  }

  /**
   * 시스템 정보 가져오기
   * @returns {Object} 시스템 정보
   */
  static getSystemInfo() {
    return {
      platform: os.platform(),
      arch: os.arch(),
      hostname: os.hostname(),
      nodeVersion: process.version,
      uptime: process.uptime(),
      nodeEnv: process.env.NODE_ENV || 'development',
    };
  }

  /**
   * 종합 모니터링 정보 가져오기
   * @returns {Object} 모든 모니터링 정보
   */
  static getMetrics() {
    return {
      timestamp: new Date().toISOString(),
      memory: this.getMemoryUsage(),
      cpu: this.getCpuInfo(),
      system: this.getSystemInfo(),
    };
  }

  /**
   * 메모리 사용량이 임계값을 초과하는지 확인
   * @param {number} thresholdPercent - 임계값 (퍼센트, 기본값: 90)
   * @returns {Object} 메모리 경고 정보
   */
  static checkMemoryThreshold(thresholdPercent = 90) {
    const memory = this.getMemoryUsage();
    const isOverThreshold = memory.system.usagePercent > thresholdPercent;

    if (isOverThreshold) {
      logger.warn('Memory usage exceeds threshold', {
        usagePercent: memory.system.usagePercent.toFixed(2),
        threshold: thresholdPercent,
        used: this.formatBytes(memory.system.used),
        total: this.formatBytes(memory.system.total),
      });
    }

    return {
      isOverThreshold,
      usagePercent: memory.system.usagePercent,
      threshold: thresholdPercent,
      memory,
    };
  }

  /**
   * 프로세스 힙 사용량이 임계값을 초과하는지 확인
   * @param {number} thresholdPercent - 임계값 (퍼센트, 기본값: 80)
   * @returns {Object} 힙 경고 정보
   */
  static checkHeapThreshold(thresholdPercent = 80) {
    const memory = this.getMemoryUsage();
    const heapUsagePercent = (memory.process.heapUsed / memory.process.heapTotal) * 100;
    const isOverThreshold = heapUsagePercent > thresholdPercent;

    if (isOverThreshold) {
      logger.warn('Heap usage exceeds threshold', {
        usagePercent: heapUsagePercent.toFixed(2),
        threshold: thresholdPercent,
        heapUsed: this.formatBytes(memory.process.heapUsed),
        heapTotal: this.formatBytes(memory.process.heapTotal),
      });
    }

    return {
      isOverThreshold,
      usagePercent: heapUsagePercent,
      threshold: thresholdPercent,
      heapUsed: memory.process.heapUsed,
      heapTotal: memory.process.heapTotal,
    };
  }

  /**
   * 바이트를 읽기 쉬운 형식으로 변환
   * @param {number} bytes - 바이트 수
   * @returns {string} 포맷된 문자열
   */
  static formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * 업타임을 읽기 쉬운 형식으로 변환
   * @param {number} seconds - 초 단위 업타임
   * @returns {string} 포맷된 문자열
   */
  static formatUptime(seconds) {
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

  /**
   * 주기적으로 메모리 모니터링 (선택사항)
   * @param {number} intervalMs - 모니터링 간격 (밀리초, 기본값: 5분)
   * @param {number} memoryThreshold - 메모리 임계값 (퍼센트)
   * @param {number} heapThreshold - 힙 임계값 (퍼센트)
   * @returns {NodeJS.Timeout} 인터벌 ID
   */
  static startPeriodicMonitoring(
    intervalMs = 5 * 60 * 1000, // 5분
    memoryThreshold = 90,
    heapThreshold = 80
  ) {
    logger.info('Starting periodic monitoring', {
      interval: `${intervalMs / 1000}s`,
      memoryThreshold,
      heapThreshold,
    });

    const interval = setInterval(() => {
      const metrics = this.getMetrics();
      logger.info('Periodic monitoring check', {
        memoryUsage: `${metrics.memory.system.usagePercent.toFixed(2)}%`,
        heapUsage: `${((metrics.memory.process.heapUsed / metrics.memory.process.heapTotal) * 100).toFixed(2)}%`,
        uptime: this.formatUptime(metrics.system.uptime),
      });

      // 임계값 체크
      this.checkMemoryThreshold(memoryThreshold);
      this.checkHeapThreshold(heapThreshold);
    }, intervalMs);

    return interval;
  }
}

module.exports = Monitoring;
