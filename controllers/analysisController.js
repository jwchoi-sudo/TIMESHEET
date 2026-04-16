const analysisService = require('../services/analysisService');
const logger = require('../config/logger');

/**
 * Analysis Controller
 * HTTP request/response handling for analysis features
 */
class AnalysisController {
  /**
   * Render analysis page
   */
  async getAnalysisPage(req, res, next) {
    try {
      res.render('analysis/index', {
        markdown: false,
      });
    } catch (error) {
      logger.error('Error rendering analysis page', { error: error.message });
      next(error);
    }
  }

  /**
   * Get all active clients (API endpoint)
   */
  async getClients(req, res, next) {
    try {
      const clients = await analysisService.getAllClients();
      res.json({ ok: true, clients });
    } catch (error) {
      logger.error('Error fetching clients', { error: error.message });
      next(error);
    }
  }

  /**
   * Get monthly statistics for a client (API endpoint)
   */
  async getClientStats(req, res, next) {
    try {
      const { clientId } = req.params;
      const stats = await analysisService.getClientMonthlyStats(clientId);
      res.json({ ok: true, data: stats });
    } catch (error) {
      logger.error('Error fetching client stats', {
        clientId: req.params.clientId,
        error: error.message,
      });
      next(error);
    }
  }

  /**
   * Get client note (API endpoint)
   */
  async getClientNote(req, res, next) {
    try {
      const { clientId } = req.params;
      const note = await analysisService.getClientNote(clientId);
      res.json({ ok: true, note });
    } catch (error) {
      logger.error('Error fetching client note', {
        clientId: req.params.clientId,
        error: error.message,
      });
      next(error);
    }
  }

  /**
   * Save client note (API endpoint)
   */
  async saveClientNote(req, res, next) {
    try {
      const { clientId } = req.params;
      const { clientAlias, note } = req.body;
      const username = req.user ? req.user.username : 'user';

      if (!clientAlias) {
        return res.status(400).json({ ok: false, error: 'clientAlias is required' });
      }

      const savedNote = await analysisService.saveClientNote(
        clientId,
        clientAlias,
        note || '',
        username
      );

      res.json({ ok: true, note: savedNote });
    } catch (error) {
      logger.error('Error saving client note', {
        clientId: req.params.clientId,
        error: error.message,
      });
      next(error);
    }
  }

  /**
   * Get overall statistics (API endpoint)
   */
  async getOverallStats(req, res, next) {
    try {
      const stats = await analysisService.getOverallStats();
      res.json({ ok: true, data: stats });
    } catch (error) {
      logger.error('Error fetching overall stats', { error: error.message });
      next(error);
    }
  }

  /**
   * Get monthly summary for modal (API endpoint)
   * Query: year=YYYY&month=1-12
   */
  async getMonthlySummary(req, res, next) {
    try {
      const year = Number(req.query.year);
      const month = Number(req.query.month);

      if (!Number.isInteger(year) || year < 2000 || year > 2100) {
        return res.status(400).json({ ok: false, error: 'Invalid year' });
      }
      if (!Number.isInteger(month) || month < 1 || month > 12) {
        return res.status(400).json({ ok: false, error: 'Invalid month' });
      }

      const summary = await analysisService.getMonthlyClientSummary(year, month);
      res.json({ ok: true, data: summary });
    } catch (error) {
      logger.error('Error fetching monthly summary', { error: error.message });
      next(error);
    }
  }
}

module.exports = new AnalysisController();
