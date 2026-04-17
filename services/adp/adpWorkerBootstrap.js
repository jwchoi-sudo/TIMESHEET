const logger = require('../../config/logger');
const { runOneWorkerIteration } = require('./adpWorker');

let intervalHandle = null;

/**
 * Starts a periodic ADP import worker when ADP_WORKER_INTERVAL_MS is a positive number.
 * Skips in test environment and when interval is already scheduled.
 */
function startAdpWorkerFromEnv() {
  if (process.env.NODE_ENV === 'test') {
    return;
  }

  const intervalMs = Number(process.env.ADP_WORKER_INTERVAL_MS);
  if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
    return;
  }

  if (intervalHandle) {
    return;
  }

  logger.info('ADP worker interval enabled', { intervalMs });

  const tick = async () => {
    try {
      const result = await runOneWorkerIteration();
      if (result.status === 'idle') {
        return;
      }
      logger.info('ADP worker tick completed', {
        status: result.status,
        jobId: result.jobId,
        attempts: result.attempts,
        durationMs: result.durationMs,
        errorCode: result.errorCode,
        rowCount: result.resultSummary && result.resultSummary.rowCount,
      });
    } catch (err) {
      logger.error('ADP worker tick threw', {
        message: err && err.message,
        stack: err && err.stack,
      });
    }
  };

  intervalHandle = setInterval(tick, intervalMs);
  if (typeof intervalHandle.unref === 'function') {
    intervalHandle.unref();
  }
}

module.exports = {
  startAdpWorkerFromEnv,
};
