/**
 * SharePoint REST 엔드포인트.
 * 세션 로그인 사용자만 호출할 수 있으며, 응답은 항상 JSON입니다.
 *
 * GET /api/sharepoint/site
 * GET /api/sharepoint/lists/:listId/items
 * GET /api/sharepoint/drives/:driveId/files?folderPath=
 * GET /api/sharepoint/drives/:driveId/items/:itemId/download
 */

const express = require('express');
const AppError = require('../utils/AppError');
const logger = require('../config/logger');
const { getSharePointService } = require('../services/sharePointService');

const router = express.Router();

function isApiAuthenticated(req) {
  return typeof req.isAuthenticated === 'function' && req.isAuthenticated();
}

function sendRouteError(res, err, req) {
  const statusCode = err && err.statusCode ? err.statusCode : 500;
  const operational = err instanceof AppError && err.isOperational;
  const message = operational ? err.message : 'SharePoint request failed';

  logger.error('SharePoint route error', {
    statusCode,
    message: err && err.message,
    path: req.originalUrl,
    method: req.method,
  });

  res.set('Cache-Control', 'no-store');
  res.status(statusCode).json({
    status: statusCode >= 500 ? 'error' : 'fail',
    message,
  });
}

function sendData(res, data) {
  res.set('Cache-Control', 'no-store');
  res.status(200).json({ status: 'success', data });
}

router.get('/site', async (req, res) => {
  if (!isApiAuthenticated(req)) {
    return res.status(401).json({ status: 'fail', message: 'Authentication required' });
  }
  try {
    const data = await getSharePointService().getSiteInfo();
    return sendData(res, data);
  } catch (err) {
    return sendRouteError(res, err, req);
  }
});

router.get('/lists/:listId/items', async (req, res) => {
  if (!isApiAuthenticated(req)) {
    return res.status(401).json({ status: 'fail', message: 'Authentication required' });
  }
  try {
    const data = await getSharePointService().getListItems(req.params.listId, req.query);
    return sendData(res, data);
  } catch (err) {
    return sendRouteError(res, err, req);
  }
});

router.get('/drives/:driveId/files', async (req, res) => {
  if (!isApiAuthenticated(req)) {
    return res.status(401).json({ status: 'fail', message: 'Authentication required' });
  }
  try {
    const folderPath = req.query.folderPath;
    const data = await getSharePointService().getDriveFiles(req.params.driveId, folderPath);
    return sendData(res, data);
  } catch (err) {
    return sendRouteError(res, err, req);
  }
});

router.get('/drives/:driveId/items/:itemId/download', async (req, res) => {
  if (!isApiAuthenticated(req)) {
    return res.status(401).json({ status: 'fail', message: 'Authentication required' });
  }
  try {
    const data = await getSharePointService().getFileDownloadUrl(req.params.driveId, req.params.itemId);
    return sendData(res, data);
  } catch (err) {
    return sendRouteError(res, err, req);
  }
});

module.exports = router;
