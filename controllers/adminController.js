const adminService = require('../services/adminService');
const exportService = require('../services/exportService');
const logger = require('../config/logger');
const moment = require('moment-timezone');
const { EMPLOYEE_RANKS, employeeRankLabel } = require('../utils/employeeRank');

/**
 * 관리자 컨트롤러
 * HTTP 요청/응답 처리
 */
class AdminController {
  // ==================== Employee 관련 메서드 ====================
  
  /**
   * 직원 관리 페이지 렌더링
   */
  async getEmployeesPage(req, res, next) {
    try {
      const search = req.query.search || '';
      const status = req.query.status || null;

      const result = await adminService.getEmployees({ search, status });

      res.render('admin/employees', {
        markdown: false,
        activeEmployees: result.active,
        inactiveEmployees: result.inactive,
        total: result.total,
        search,
        status,
        ranks: EMPLOYEE_RANKS,
        rankLabel: employeeRankLabel,
        messages: res.locals.messages || {},
      });
    } catch (error) {
      logger.error('Error rendering employees page:', error);
      next(error);
    }
  }

  /**
   * 주간 타임시트 모니터링 페이지 렌더링
   */
  async getMonitoringPage(req, res, next) {
    try {
      const weekOffset = parseInt(req.query.week || '0', 10);
      const weeklyStats = await adminService.getWeeklyTimesheetStats(weekOffset);
      const zeroRows = await adminService.getZeroHourEntries(weekOffset);
      const zeroEntries = zeroRows.map((row) => ({
        employeeCode: row.employeeCode,
        timesheetDate: row.timesheetDate
          ? moment(row.timesheetDate).utc().format('YYYY-MM-DD')
          : '',
        clientCode: row.clientCode || '',
        projectCode: row.projectCode || '',
        activityCode: row.activityCode || '',
        updatedAt: row.updatedAt
          ? moment(row.updatedAt).tz('America/Chicago').format('YYYY-MM-DD HH:mm')
          : '',
      }));
      const weekInfo = adminService.getWeekDateRange(weekOffset);
      const weekDays = [];
      for (let i = 0; i < 7; i++) {
        const d = moment(weekInfo.weekStart).tz('America/Chicago').add(i, 'days');
        weekDays.push({
          dayOfWeek: d.format('ddd'),
          date: d.format('M/D'),
          dateFull: d.format('YYYY-MM-DD'),
        });
      }

      res.render('admin/monitoring', {
        markdown: false,
        weeklyStats,
        zeroEntries,
        weekInfo,
        weekDays,
        currentWeekOffset: weekOffset,
        rankLabel: employeeRankLabel,
        messages: res.locals.messages || {},
      });
    } catch (error) {
      logger.error('Error rendering monitoring page:', error);
      next(error);
    }
  }
  
  /**
   * 직원 상세 조회 (JSON API)
   */
  async getEmployee(req, res, next) {
    try {
      const employee = await adminService.getEmployeeById(req.params.id);
      
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.json({ ok: true, employee });
      }
      
      res.render('admin/employee-detail', { employee, markdown: false });
    } catch (error) {
      logger.error('Error getting employee:', error);
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.status(404).json({ ok: false, error: error.message });
      }
      next(error);
    }
  }
  
  /**
   * 새 직원 추가
   */
  async createEmployee(req, res, next) {
    try {
      const { employeeCode, employeeName, teamsUpn, rank } = req.body;
      
      if (!employeeCode || !employeeName) {
        if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
          return res.status(400).json({ ok: false, error: 'Employee code and name are required' });
        }
        req.flash('error', 'Employee code and name are required');
        return res.redirect('/admin/employees');
      }
      
      const employee = await adminService.createEmployee({ employeeCode, employeeName, teamsUpn, rank });
      
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.json({ ok: true, employee });
      }
      
      req.flash('success', `Employee ${employee.employeeCode} created successfully`);
      res.redirect('/admin/employees');
    } catch (error) {
      logger.error('Error creating employee:', error);
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.status(400).json({ ok: false, error: error.message });
      }
      req.flash('error', error.message);
      res.redirect('/admin/employees');
    }
  }
  
  /**
   * 직원 정보 수정
   */
  async updateEmployee(req, res, next) {
    try {
      const { employeeCode, employeeName, teamsUpn, rank } = req.body;
      const employee = await adminService.updateEmployee(req.params.id, {
        employeeCode,
        employeeName,
        teamsUpn,
        rank,
      });
      
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.json({ ok: true, employee });
      }
      
      req.flash('success', `Employee ${employee.employeeCode} updated successfully`);
      res.redirect('/admin/employees');
    } catch (error) {
      logger.error('Error updating employee:', error);
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.status(400).json({ ok: false, error: error.message });
      }
      req.flash('error', error.message);
      res.redirect('/admin/employees');
    }
  }
  
  /**
   * 퇴사 처리 (삭제 옵션 포함)
   */
  async deactivateEmployee(req, res, next) {
    try {
      const { delete: shouldDelete } = req.body;
      
      if (shouldDelete === 'true' || shouldDelete === true) {
        // 삭제 처리
        await adminService.deleteEmployee(req.params.id);
        
        if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
          return res.json({ ok: true, message: 'Employee deleted successfully' });
        }
        
        req.flash('success', 'Employee deleted successfully');
        res.redirect('/admin/employees');
        return;
      }
      
      // 비활성화 처리
      const employee = await adminService.deactivateEmployee(req.params.id);
      
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.json({ ok: true, employee });
      }
      
      req.flash('success', `Employee ${employee.employeeCode} deactivated successfully`);
      res.redirect('/admin/employees');
    } catch (error) {
      logger.error('Error deactivating employee:', error);
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.status(400).json({ ok: false, error: error.message });
      }
      req.flash('error', error.message);
      res.redirect('/admin/employees');
    }
  }
  
  /**
   * 복직 처리
   */
  async activateEmployee(req, res, next) {
    try {
      const employee = await adminService.activateEmployee(req.params.id);
      
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.json({ ok: true, employee });
      }
      
      req.flash('success', `Employee ${employee.employeeCode} activated successfully`);
      res.redirect('/admin/employees');
    } catch (error) {
      logger.error('Error activating employee:', error);
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.status(400).json({ ok: false, error: error.message });
      }
      req.flash('error', error.message);
      res.redirect('/admin/employees');
    }
  }
  
  /**
   * 직원 삭제
   */
  async deleteEmployee(req, res, next) {
    try {
      await adminService.deleteEmployee(req.params.id);
      
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.json({ ok: true });
      }
      
      req.flash('success', 'Employee deleted successfully');
      res.redirect('/admin/employees');
    } catch (error) {
      logger.error('Error deleting employee:', error);
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.status(400).json({ ok: false, error: error.message });
      }
      req.flash('error', error.message);
      res.redirect('/admin/employees');
    }
  }
  
  // ==================== Client 관련 메서드 ====================
  
  /**
   * 고객 관리 페이지 렌더링
   */
  async getClientsPage(req, res, next) {
    try {
      const search = req.query.search || '';
      const status = req.query.status || null;
      
      const result = await adminService.getClients({ search, status });
      
      res.render('admin/clients', {
        markdown: false,
        activeClients: result.active,
        inactiveClients: result.inactive,
        total: result.total,
        search,
        status,
        messages: res.locals.messages || {},
      });
    } catch (error) {
      logger.error('Error rendering clients page:', error);
      next(error);
    }
  }
  
  /**
   * 고객 상세 조회 (JSON API)
   */
  async getClient(req, res, next) {
    try {
      const client = await adminService.getClientById(req.params.id);
      
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.json({ ok: true, client });
      }
      
      res.render('admin/client-detail', { client, markdown: false });
    } catch (error) {
      logger.error('Error getting client:', error);
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.status(404).json({ ok: false, error: error.message });
      }
      next(error);
    }
  }
  
  /**
   * 새 고객 추가
   */
  async createClient(req, res, next) {
    try {
      const { clientAlias, clientName } = req.body;
      
      if (!clientAlias || !clientName) {
        if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
          return res.status(400).json({ ok: false, error: 'Client alias and name are required' });
        }
        req.flash('error', 'Client alias and name are required');
        return res.redirect('/admin/clients');
      }
      
      const client = await adminService.createClient({ clientAlias, clientName });
      
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.json({ ok: true, client });
      }
      
      req.flash('success', `Client ${client.clientAlias} created successfully`);
      res.redirect('/admin/clients');
    } catch (error) {
      logger.error('Error creating client:', error);
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.status(400).json({ ok: false, error: error.message });
      }
      req.flash('error', error.message);
      res.redirect('/admin/clients');
    }
  }
  
  /**
   * 고객 정보 수정
   */
  async updateClient(req, res, next) {
    try {
      const { clientAlias, clientName } = req.body;
      const client = await adminService.updateClient(req.params.id, {
        clientAlias,
        clientName,
      });
      
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.json({ ok: true, client });
      }
      
      req.flash('success', `Client ${client.clientAlias} updated successfully`);
      res.redirect('/admin/clients');
    } catch (error) {
      logger.error('Error updating client:', error);
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.status(400).json({ ok: false, error: error.message });
      }
      req.flash('error', error.message);
      res.redirect('/admin/clients');
    }
  }
  
  /**
   * 고객 비활성화 (삭제 옵션 포함)
   */
  async deactivateClient(req, res, next) {
    try {
      const { delete: shouldDelete } = req.body;
      
      if (shouldDelete === 'true' || shouldDelete === true) {
        // 삭제 처리
        await adminService.deleteClient(req.params.id);
        
        if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
          return res.json({ ok: true, message: 'Client deleted successfully' });
        }
        
        req.flash('success', 'Client deleted successfully');
        res.redirect('/admin/clients');
        return;
      }
      
      // 비활성화 처리
      const client = await adminService.deactivateClient(req.params.id);
      
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.json({ ok: true, client });
      }
      
      req.flash('success', `Client ${client.clientAlias} deactivated successfully`);
      res.redirect('/admin/clients');
    } catch (error) {
      logger.error('Error deactivating client:', error);
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.status(400).json({ ok: false, error: error.message });
      }
      req.flash('error', error.message);
      res.redirect('/admin/clients');
    }
  }
  
  /**
   * 고객 활성화
   */
  async activateClient(req, res, next) {
    try {
      const client = await adminService.activateClient(req.params.id);
      
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.json({ ok: true, client });
      }
      
      req.flash('success', `Client ${client.clientAlias} activated successfully`);
      res.redirect('/admin/clients');
    } catch (error) {
      logger.error('Error activating client:', error);
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.status(400).json({ ok: false, error: error.message });
      }
      req.flash('error', error.message);
      res.redirect('/admin/clients');
    }
  }
  
  /**
   * 고객 삭제
   */
  async deleteClient(req, res, next) {
    try {
      await adminService.deleteClient(req.params.id);
      
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.json({ ok: true });
      }
      
      req.flash('success', 'Client deleted successfully');
      res.redirect('/admin/clients');
    } catch (error) {
      logger.error('Error deleting client:', error);
      if (req.xhr || req.headers.accept?.indexOf('application/json') !== -1) {
        return res.status(400).json({ ok: false, error: error.message });
      }
      req.flash('error', error.message);
      res.redirect('/admin/clients');
    }
  }

  // ==================== Export 관련 메서드 ====================

  /**
   * 전체 기간 DB 데이터를 Excel(.xlsx)로 다운로드
   */
  async exportAllData(req, res, next) {
    try {
      const { buffer, filename } = await exportService.buildAllDataWorkbook();

      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (error) {
      logger.error('Error exporting all data to Excel:', error);
      req.flash('error', 'Failed to export data');
      res.redirect('/admin/monitoring');
    }
  }
}

module.exports = new AdminController();
