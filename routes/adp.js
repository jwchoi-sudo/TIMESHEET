const express = require('express');
const adpController = require('../controllers/adpController');
const { uploadAdpPdf, validateAdpUpload } = require('../middleware/validators/adpValidator');

const router = express.Router();

function requireApiAuth(req, res, next) {
  if (!req.user) {
    return adpController.sendError(res, 401, 'UNAUTHENTICATED', 'Authentication is required.');
  }
  return next();
}

function requireUiAuth(req, res, next) {
  if (!req.user) {
    return res.redirect('/');
  }
  return next();
}

router.get('/', requireUiAuth, adpController.renderAdpPage);
router.post('/jobs', requireApiAuth, uploadAdpPdf, validateAdpUpload, adpController.createJob);
router.get('/jobs/:jobId', requireApiAuth, adpController.getJob);
router.get('/jobs/:jobId/monthly', requireApiAuth, adpController.getMonthly);
router.get('/jobs/:jobId/pivot/usage', requireApiAuth, adpController.getUsagePivot);
router.get('/jobs/:jobId/pivot/amount', requireApiAuth, adpController.getAmountPivot);

router.use((err, req, res, next) => {
  if (err && err.errorCode === 'UNSUPPORTED_MEDIA_TYPE') {
    return adpController.sendError(res, 415, err.errorCode, err.message, err.details);
  }
  return next(err);
});

module.exports = router;
