const express = require('express');
const router = express.Router();
const mailRegisterController = require('../controllers/mailRegisterController');
const { isAuthenticated } = require('../controllers/middlewares');
const { apiLimiter } = require('../middleware/rateLimiter');

router.get(
  '/',
  apiLimiter,
  isAuthenticated,
  mailRegisterController.getSummaryPage.bind(mailRegisterController),
);

module.exports = router;
