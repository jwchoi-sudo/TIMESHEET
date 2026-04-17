const adpImportService = require('./adpImportService');
const { runAdpParser } = require('./adpParserRunner');

const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000;
const MAX_PARSER_ATTEMPTS = 2;
const TRANSIENT_ERROR_CODES = new Set(['ETIMEDOUT', 'ECONNRESET', 'EAI_AGAIN', 'ECONNREFUSED']);

function getErrorMessage(error) {
  if (!error) {
    return 'Unknown worker error';
  }
  return String(error.message || error);
}

function truncateSnippet(value, max = 500) {
  if (typeof value !== 'string') {
    return undefined;
  }
  return value.length > max ? value.slice(0, max) : value;
}

function isTransientError(error) {
  if (!error) {
    return false;
  }
  if (error.transient === true) {
    return true;
  }
  return TRANSIENT_ERROR_CODES.has(error.code);
}

function mapParserFailure(error, parserResult) {
  const stderrSnippet = truncateSnippet(
    parserResult && parserResult.stderr ? parserResult.stderr : error && error.stderr
  );
  return {
    errorCode: 'PARSER_EXECUTION_FAILED',
    errorMessage: getErrorMessage(error),
    stderrSnippet,
  };
}

function mapPersistFailure(error) {
  return {
    errorCode: 'RESULT_PERSIST_FAILED',
    errorMessage: getErrorMessage(error),
    stderrSnippet: undefined,
  };
}

function buildSummary(rows, parserSummary) {
  if (parserSummary && typeof parserSummary === 'object') {
    return parserSummary;
  }

  const safeRows = Array.isArray(rows) ? rows : [];
  const companyCodes = new Set();
  const months = [];
  safeRows.forEach((row) => {
    if (row && row.companyCode) {
      companyCodes.add(row.companyCode);
    }
    if (row && row.yearMonth) {
      months.push(row.yearMonth);
    }
  });
  months.sort();

  return {
    rowCount: safeRows.length,
    companyCount: companyCodes.size,
    yearMonthRange: months.length
      ? { start: months[0], end: months[months.length - 1] }
      : undefined,
  };
}

async function runParserWithRetry({ runParser, parserOptions, timeoutMs, maxAttempts }) {
  let lastError;
  let lastParserResult;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const parserResult = await runParser({
        ...parserOptions,
        timeoutMs,
      });
      lastParserResult = parserResult;

      if (!parserResult || parserResult.ok !== true) {
        const parserError = new Error('Parser execution failed');
        parserError.stderr = parserResult && parserResult.stderr;
        parserError.code = parserResult && parserResult.timedOut ? 'ETIMEDOUT' : undefined;
        if (attempt < maxAttempts && isTransientError(parserError)) {
          lastError = parserError;
          continue;
        }
        return { ok: false, attempts: attempt, error: parserError, parserResult };
      }

      return { ok: true, attempts: attempt, parserResult };
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts && isTransientError(error)) {
        continue;
      }
      return { ok: false, attempts: attempt, error, parserResult: lastParserResult };
    }
  }

  return { ok: false, attempts: maxAttempts, error: lastError, parserResult: lastParserResult };
}

async function runOneWorkerIteration(options = {}) {
  const deps = options.deps || {};
  const importService = deps.importService || adpImportService;
  const runParser = deps.runParser || runAdpParser;
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : DEFAULT_TIMEOUT_MS;
  const maxAttempts =
    Number(options.maxParserAttempts) > 0 ? Number(options.maxParserAttempts) : MAX_PARSER_ATTEMPTS;

  const startedAtMs = Date.now();
  const claimedJob = await importService.claimNextQueuedJob();
  if (!claimedJob) {
    return {
      status: 'idle',
      attempts: 0,
      durationMs: Date.now() - startedAtMs,
    };
  }

  const parserOptions = {
    ...(options.parserOptions || {}),
    ...(options.buildParserOptions ? options.buildParserOptions(claimedJob) : {}),
  };

  const parserRun = await runParserWithRetry({
    runParser,
    parserOptions,
    timeoutMs,
    maxAttempts,
  });

  if (!parserRun.ok) {
    const failMeta = mapParserFailure(parserRun.error, parserRun.parserResult);
    await importService.markFailed(claimedJob._id, failMeta);
    return {
      status: 'failed',
      jobId: String(claimedJob._id),
      attempts: parserRun.attempts,
      errorCode: failMeta.errorCode,
      durationMs: Date.now() - startedAtMs,
    };
  }

  const parserResult = parserRun.parserResult || {};
  const rows = Array.isArray(parserResult.rows) ? parserResult.rows : [];
  const summary = buildSummary(rows, parserResult.summary);

  try {
    await importService.persistMonthlyRows(claimedJob._id, rows);
  } catch (error) {
    const failMeta = mapPersistFailure(error);
    await importService.markFailed(claimedJob._id, failMeta);
    return {
      status: 'failed',
      jobId: String(claimedJob._id),
      attempts: parserRun.attempts,
      errorCode: failMeta.errorCode,
      durationMs: Date.now() - startedAtMs,
    };
  }

  await importService.markSucceeded(claimedJob._id, summary);
  return {
    status: 'succeeded',
    jobId: String(claimedJob._id),
    attempts: parserRun.attempts,
    resultSummary: summary,
    durationMs: Date.now() - startedAtMs,
  };
}

module.exports = {
  runOneWorkerIteration,
};
