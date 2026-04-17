const crypto = require('crypto');
const adpImportService = require('../services/adp/adpImportService');

function sendError(res, status, code, message, details) {
  const payload = { error: { code, message } };
  if (details !== undefined) {
    payload.error.details = details;
  }
  return res.status(status).json(payload);
}

function getUserIdentifiers(user) {
  if (!user) {
    return [];
  }

  const identifiers = [];
  if (user.id !== undefined && user.id !== null) {
    identifiers.push(String(user.id));
  }
  if (user.username) {
    identifiers.push(String(user.username));
  }
  return identifiers;
}

function isOwner(job, user) {
  const requestedBy = job && job.requestedBy !== undefined ? String(job.requestedBy) : '';
  if (!requestedBy) {
    return false;
  }
  return getUserIdentifiers(user).includes(requestedBy);
}

function mapServiceError(error) {
  if (error && error.code === 'ADP_IMPORT_JOB_NOT_FOUND') {
    return { status: 404, code: 'JOB_NOT_FOUND', message: error.message };
  }
  return { status: 500, code: 'INTERNAL_ERROR', message: 'Unexpected server error.' };
}

function renderAdpPage(req, res) {
  return res.render('adp/index', {
    csrfToken: res.locals.csrfToken || null,
    user: req.user || null,
  });
}

async function createJob(req, res) {
  const requestedBy = req.user && (req.user.username || req.user.id);
  const fileHash = crypto.createHash('sha256').update(req.file.buffer).digest('hex');

  const job = await adpImportService.createJob({
    requestedBy: String(requestedBy),
    sourceFiles: [
      {
        originalName: req.file.originalname,
        storedPath: `memory://${req.file.originalname}`,
        size: req.file.size,
        hash: fileHash,
      },
    ],
  });

  return res.status(202).json({
    jobId: String(job._id),
    status: job.status,
  });
}

async function getJob(req, res) {
  try {
    const job = await adpImportService.getJobOrThrow(req.params.jobId);
    if (!isOwner(job, req.user)) {
      return sendError(res, 403, 'FORBIDDEN', 'You do not have access to this ADP job.');
    }
    return res.json({ job });
  } catch (error) {
    const mapped = mapServiceError(error);
    return sendError(res, mapped.status, mapped.code, mapped.message);
  }
}

async function getMonthly(req, res) {
  try {
    const job = await adpImportService.getJobOrThrow(req.params.jobId);
    if (!isOwner(job, req.user)) {
      return sendError(res, 403, 'FORBIDDEN', 'You do not have access to this ADP job.');
    }
    if (job.status !== 'succeeded') {
      return sendError(res, 409, 'JOB_NOT_READY', 'ADP job is not completed yet.');
    }
    const rows = await adpImportService.getMonthlyRowsByJobId(req.params.jobId);
    return res.json({ rows });
  } catch (error) {
    const mapped = mapServiceError(error);
    return sendError(res, mapped.status, mapped.code, mapped.message);
  }
}

async function getUsagePivot(req, res) {
  try {
    const job = await adpImportService.getJobOrThrow(req.params.jobId);
    if (!isOwner(job, req.user)) {
      return sendError(res, 403, 'FORBIDDEN', 'You do not have access to this ADP job.');
    }
    if (job.status !== 'succeeded') {
      return sendError(res, 409, 'JOB_NOT_READY', 'ADP job is not completed yet.');
    }
    const pivot = await adpImportService.getUsagePivotByJobId(req.params.jobId);
    return res.json(pivot);
  } catch (error) {
    const mapped = mapServiceError(error);
    return sendError(res, mapped.status, mapped.code, mapped.message);
  }
}

async function getAmountPivot(req, res) {
  try {
    const job = await adpImportService.getJobOrThrow(req.params.jobId);
    if (!isOwner(job, req.user)) {
      return sendError(res, 403, 'FORBIDDEN', 'You do not have access to this ADP job.');
    }
    if (job.status !== 'succeeded') {
      return sendError(res, 409, 'JOB_NOT_READY', 'ADP job is not completed yet.');
    }
    const pivot = await adpImportService.getAmountPivotByJobId(req.params.jobId);
    return res.json(pivot);
  } catch (error) {
    const mapped = mapServiceError(error);
    return sendError(res, mapped.status, mapped.code, mapped.message);
  }
}

module.exports = {
  renderAdpPage,
  createJob,
  getJob,
  getMonthly,
  getUsagePivot,
  getAmountPivot,
  sendError,
};
