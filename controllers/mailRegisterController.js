const mailRegisterService = require('../services/mailRegisterService');
const logger = require('../config/logger');
const moment = require('moment-timezone');

const SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1mo4IBoUP5Yrs3s3r8d1sn_TYkwjistyrBaLl8fx90x4/edit?usp=sharing';

class MailRegisterController {
  async getSummaryPage(req, res, next) {
    try {
      const summary = await mailRegisterService.fetchAndSummarize();
      const username = (req.user && req.user.username) || '';
      const currentHandler = /^[A-Z]{3}$/i.test(username)
        ? username.toUpperCase()
        : null;
      const fetchedAtLabel = summary.fetchedAt
        ? moment(summary.fetchedAt).tz('America/Chicago').format('YYYY-MM-DD HH:mm z')
        : '';

      res.render('mail-register', {
        markdown: false,
        summary,
        sheetUrl: SHEET_URL,
        currentHandler,
        fetchedAtLabel,
        messages: res.locals.messages || {},
      });
    } catch (error) {
      logger.error('Error rendering mail register page:', error);
      next(error);
    }
  }
}

module.exports = new MailRegisterController();
