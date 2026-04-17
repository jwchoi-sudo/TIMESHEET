const AdpImportJob = require('../../model/adpImportJob');
const AdpMonthlyRow = require('../../model/adpMonthlyRow');

function assertJobId(jobId) {
  if (!jobId || typeof jobId !== 'string') {
    throw new Error('jobId is required');
  }
}

function buildJobNotFoundError(jobId) {
  const error = new Error(`ADP import job not found: ${jobId}`);
  error.code = 'ADP_IMPORT_JOB_NOT_FOUND';
  return error;
}

async function getJobOrThrow(jobId) {
  assertJobId(jobId);
  const job = await AdpImportJob.findById(jobId);
  if (!job) {
    throw buildJobNotFoundError(jobId);
  }
  return job;
}

function computeDurationMs(startedAt, finishedAt) {
  if (!startedAt || !finishedAt) {
    return undefined;
  }

  const durationMs = finishedAt.getTime() - startedAt.getTime();
  return durationMs >= 0 ? durationMs : 0;
}

async function createJob(payload) {
  const jobPayload = payload || {};
  return AdpImportJob.create({
    requestedBy: jobPayload.requestedBy,
    sourceFiles: Array.isArray(jobPayload.sourceFiles) ? jobPayload.sourceFiles : [],
    status: 'queued',
  });
}

async function claimNextQueuedJob() {
  const now = new Date();
  return AdpImportJob.findOneAndUpdate(
    { status: 'queued' },
    {
      $set: {
        status: 'running',
        startedAt: now,
        finishedAt: undefined,
        durationMs: undefined,
        errorCode: undefined,
        errorMessage: undefined,
        stderrSnippet: undefined,
      },
    },
    {
      sort: { createdAt: 1, _id: 1 },
      new: true,
    }
  );
}

async function markRunning(jobId) {
  const job = await getJobOrThrow(jobId);
  const now = new Date();

  job.status = 'running';
  job.startedAt = now;
  job.finishedAt = undefined;
  job.durationMs = undefined;
  job.errorCode = undefined;
  job.errorMessage = undefined;
  job.stderrSnippet = undefined;

  return job.save();
}

async function persistMonthlyRows(jobId, rows) {
  await getJobOrThrow(jobId);

  if (!Array.isArray(rows) || rows.length === 0) {
    return [];
  }

  const docs = rows.map((row) => ({
    ...row,
    jobId,
  }));

  return AdpMonthlyRow.insertMany(docs);
}

async function markSucceeded(jobId, summary) {
  const job = await getJobOrThrow(jobId);
  const now = new Date();

  job.status = 'succeeded';
  job.finishedAt = now;
  job.durationMs = computeDurationMs(job.startedAt, now);
  job.resultSummary = summary || {};
  job.errorCode = undefined;
  job.errorMessage = undefined;
  job.stderrSnippet = undefined;

  return job.save();
}

async function markFailed(jobId, errMeta) {
  const job = await getJobOrThrow(jobId);
  const now = new Date();
  const errorMeta = errMeta || {};

  job.status = 'failed';
  job.finishedAt = now;
  job.durationMs = computeDurationMs(job.startedAt, now);
  job.errorCode = errorMeta.errorCode;
  job.errorMessage = errorMeta.errorMessage;
  job.stderrSnippet = errorMeta.stderrSnippet;

  return job.save();
}

async function getMonthlyRowsByJobId(jobId) {
  assertJobId(jobId);
  return AdpMonthlyRow.find({ jobId }).sort({ yearMonth: 1, companyCode: 1 }).lean();
}

function buildPivotFromMonthlyRows(monthlyRows, valueKey) {
  const columns = [...new Set(monthlyRows.map((row) => row.yearMonth))].sort();
  const companyMap = new Map();

  for (const row of monthlyRows) {
    if (!companyMap.has(row.companyCode)) {
      companyMap.set(row.companyCode, {
        companyCode: row.companyCode,
        companyName: row.companyName,
        values: {},
      });
    }
    companyMap.get(row.companyCode).values[row.yearMonth] = row[valueKey] || 0;
  }

  const rows = [...companyMap.values()]
    .sort((left, right) => left.companyCode.localeCompare(right.companyCode))
    .map((companyRow) => {
      const values = {};
      for (const column of columns) {
        values[column] = companyRow.values[column] || 0;
      }
      return {
        companyCode: companyRow.companyCode,
        companyName: companyRow.companyName,
        values,
      };
    });

  return { columns, rows };
}

async function getUsagePivotByJobId(jobId) {
  assertJobId(jobId);
  const monthlyRows = await getMonthlyRowsByJobId(jobId);
  return buildPivotFromMonthlyRows(monthlyRows, 'quantitySum');
}

async function getAmountPivotByJobId(jobId) {
  assertJobId(jobId);
  const monthlyRows = await getMonthlyRowsByJobId(jobId);
  return buildPivotFromMonthlyRows(monthlyRows, 'amountSum');
}

module.exports = {
  createJob,
  claimNextQueuedJob,
  markRunning,
  persistMonthlyRows,
  markSucceeded,
  markFailed,
  getJobOrThrow,
  getMonthlyRowsByJobId,
  getUsagePivotByJobId,
  getAmountPivotByJobId,
};
