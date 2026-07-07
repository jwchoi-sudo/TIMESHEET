const mailRegisterService = require('../services/mailRegisterService');

async function mailRegisterLocals(req, res, next) {
  res.locals.mailPendingCount = null;
  res.locals.mailSummaryError = null;

  if (!req.isAuthenticated || !req.isAuthenticated()) {
    return next();
  }

  try {
    const summary = await mailRegisterService.fetchAndSummarize();
    if (!summary.error) {
      res.locals.mailPendingCount = summary.totalPending;
    } else {
      res.locals.mailSummaryError = summary.error;
    }
  } catch {
    res.locals.mailPendingCount = null;
  }

  return next();
}

module.exports = mailRegisterLocals;
