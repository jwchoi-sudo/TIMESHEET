const timesheetService = require('../services/timesheetService');
const dataService = require('../services/dataService');
const logger = require('../config/logger');

/**
 * Timesheet 컨트롤러
 * HTTP 요청/응답 처리
 */
class TimesheetController {
  /**
   * Timesheet 목록 페이지 렌더링
   */
  async getTimesheets(req, res, next) {
    try {
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 1000;
      const filter = req.query.filter || '';

      const result = await timesheetService.getTimesheets({ page, limit, filter });
      const data = await dataService.getAllData();

      res.render('index', {
        markdown: false,
        employee: data.employee,
        company: data.clients,
        project: data.projects,
        activity: data.activities,
        timesheets: result.timesheets,
        moment: require('moment-timezone'),
        total: result.pagination.total,
        page: result.pagination.page,
        limit: result.pagination.limit,
        totalPages: result.pagination.totalPages,
        hasPrevPage: result.pagination.hasPrevPage,
        hasNextPage: result.pagination.hasNextPage,
        filter: result.filter,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Timesheet 수정 페이지 렌더링
   */
  async getEditPage(req, res, next) {
    try {
      const timesheetId = req.params.id;
      const timesheet = await timesheetService.getTimesheetById(timesheetId);
      const data = await dataService.getAllData();

      // ChangeLog는 changelog 컨트롤러에서 처리
      const ChangeLog = require('../model/changeLog');
      const changelog = await ChangeLog.find({ documentId: timesheetId });

      res.render('edit', {
        employee: data.employee,
        company: data.clients,
        project: data.projects,
        activity: data.activities,
        timesheet,
        changelog,
        moment: require('moment-timezone'),
        markdown: false,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Timesheet 생성
   */
  async createTimesheet(req, res, next) {
    try {
      const saved = await timesheetService.createTimesheet(req.body);
      logger.info('Timesheet created', { id: saved._id, employeeCode: saved.employeeCode });

      // JSON 응답 지원
      if (req.accepts('json')) {
        return res.json({ ok: true, entry: saved });
      }

      // HTML 응답 (기본)
      req.flash('success', 'Timesheet data saved to DB');
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 1000;
      return res.redirect(`/index?page=${page}&limit=${limit}`);
    } catch (error) {
      logger.error('Error creating timesheet', { error: error.message });
      next(error);
    }
  }

  /**
   * Timesheet 수정
   */
  async updateTimesheet(req, res, next) {
    try {
      const timesheetId = req.params.id;
      await timesheetService.updateTimesheet(timesheetId, req.body);
      logger.info('Timesheet updated', { id: timesheetId });

      req.flash('success', 'Timesheet updated successfully');
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 42;
      res.redirect(`/index?page=${page}&limit=${limit}`);
    } catch (error) {
      logger.error('Error updating timesheet', { id: req.params.id, error: error.message });
      next(error);
    }
  }
}

module.exports = new TimesheetController();
