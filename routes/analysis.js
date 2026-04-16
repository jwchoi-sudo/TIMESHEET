const express = require('express');
const router = express.Router();
const analysisController = require('../controllers/analysisController');
const { isAuthenticated } = require('../controllers/middlewares');
const { apiLimiter } = require('../middleware/rateLimiter');

// All routes require authentication
router.use(isAuthenticated);

// Page route
router.get('/', analysisController.getAnalysisPage);

// API routes (with rate limiting)
router.get('/api/clients', apiLimiter, analysisController.getClients);
router.get('/api/overall', apiLimiter, analysisController.getOverallStats);
router.get('/api/stats/:clientId', apiLimiter, analysisController.getClientStats);
router.get('/api/monthly-summary', apiLimiter, analysisController.getMonthlySummary);
router.get('/api/notes/:clientId', apiLimiter, analysisController.getClientNote);
router.post('/api/notes/:clientId', apiLimiter, analysisController.saveClientNote);

module.exports = router;
