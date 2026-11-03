const Employee = require('../model/employee');
const Client = require('../model/client');
const Timesheet = require('../model/timesheet');
const logger = require('../config/logger');
const moment = require('moment-timezone');
const { normalizeTeamsUpn } = require('../utils/teamsUpn');
const { parseEmployeeRank } = require('../utils/employeeRank');

/**
 * 관리자 서비스 레이어
 * 직원 및 고객 관리 비즈니스 로직
 */
class AdminService {
  // ==================== Employee 관련 메서드 ====================
  
  /**
   * 직원 목록 조회 (재직자/퇴사자 구분)
   * @param {Object} options - 검색 및 필터 옵션
   * @returns {Promise<Object>} - 재직자 및 퇴사자 목록
   */
  async getEmployees(options = {}) {
    try {
      const { search = '', status = null } = options;
      
      // 검색 조건 구성
      const searchCondition = search
        ? {
            $or: [
              { employeeCode: { $regex: search, $options: 'i' } },
              { employeeName: { $regex: search, $options: 'i' } },
            ],
          }
        : {};
      
      // 상태 필터
      const statusCondition = status ? { status } : {};
      
      // 전체 조건
      const query = { ...searchCondition, ...statusCondition };
      
      // 재직자 조회
      const activeEmployees = await Employee.find({
        ...query,
        status: 'active',
      }).sort({ employeeCode: 1 });
      
      // 퇴사자 조회
      const inactiveEmployees = await Employee.find({
        ...query,
        status: 'inactive',
      }).sort({ deactivatedAt: -1, employeeCode: 1 });
      
      return {
        active: activeEmployees,
        inactive: inactiveEmployees,
        total: activeEmployees.length + inactiveEmployees.length,
      };
    } catch (error) {
      logger.error('Error getting employees:', error);
      throw error;
    }
  }

  /**
   * 주차 날짜 범위 계산 (미국 중부 시간 기준)
   * @param {Number} weekOffset - 0: 이번 주, -1: 지난주, 1: 다음주
   * @returns {Object} { weekStart: Date, weekEnd: Date, weekLabel: String }
   */
  getWeekDateRange(weekOffset = 0) {
    // 미국 중부 시간 기준: 이번 주 일요일 00:00:00
    const weekStart = moment()
      .tz('America/Chicago')
      .add(weekOffset, 'weeks')
      .startOf('week')
      .toDate();

    // 이번 주 토요일 23:59:59 (미국 중부)
    const weekEnd = moment(weekStart)
      .tz('America/Chicago')
      .add(6, 'days')
      .endOf('day')
      .toDate();

    const weekLabel =
      weekOffset === 0
        ? 'Current Week'
        : weekOffset === -1
          ? 'Last Week'
          : `Week ${weekOffset > 0 ? '+' : ''}${weekOffset}`;

    return { weekStart, weekEnd, weekLabel };
  }

  /**
   * 화면의 일~토 달력 날짜와 같은 UTC 자정 범위.
   * 입력 날짜는 UTC 자정으로 저장되므로, 중부시간 주 경계로는 일요일이 빠진다.
   */
  getCalendarWeekRange(weekOffset = 0) {
    const { weekStart } = this.getWeekDateRange(weekOffset);
    const startDay = moment(weekStart).tz('America/Chicago').format('YYYY-MM-DD');
    const endDay = moment(weekStart).tz('America/Chicago').add(6, 'days').format('YYYY-MM-DD');
    return {
      rangeStart: new Date(`${startDay}T00:00:00.000Z`),
      rangeEnd: new Date(`${endDay}T23:59:59.999Z`),
    };
  }

  /**
   * 주간 타임시트 통계 조회
   * @param {Number} weekOffset - 0: 이번 주, -1: 지난주
   * @returns {Promise<Array>} 직원별 주간 통계 배열
   */
  async getWeeklyTimesheetStats(weekOffset = 0) {
    try {
      const { weekStart } = this.getWeekDateRange(weekOffset);
      const { rangeStart, rangeEnd } = this.getCalendarWeekRange(weekOffset);

      const stats = await Timesheet.aggregate([
        {
          $match: {
            timesheetDate: {
              $gte: rangeStart,
              $lte: rangeEnd,
            },
            hoursWorked: { $ne: 0 },
          },
        },
        {
          $group: {
            _id: {
              employeeCode: '$employeeCode',
              date: {
                $dateToString: {
                  format: '%Y-%m-%d',
                  date: '$timesheetDate',
                  timezone: 'UTC',
                },
              },
            },
            dailyHours: { $sum: '$hoursWorked' },
          },
        },
        {
          $group: {
            _id: '$_id.employeeCode',
            weeklyHours: { $sum: '$dailyHours' },
            workDays: { $sum: 1 },
            dailyDetails: {
              $push: {
                date: '$_id.date',
                hours: '$dailyHours',
                isMet: { $gte: ['$dailyHours', 8] },
              },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]);

      const employees = await Employee.find({ status: 'active' });

      const allStats = employees.map((emp) => {
        const stat = stats.find((s) => s._id === emp.employeeCode);

        if (!stat) {
          const fullWeekDays = [];
          for (let i = 0; i < 7; i++) {
            const isWeekend = i === 0 || i === 6; // Sun, Sat
            const currentDate = moment(weekStart)
              .tz('America/Chicago')
              .add(i, 'days')
              .format('YYYY-MM-DD');
            fullWeekDays.push({
              date: currentDate,
              dayOfWeek: moment(currentDate).format('ddd'),
              hours: 0,
              isMet: isWeekend,
              isWeekend,
            });
          }
          return {
            employeeCode: emp.employeeCode,
            employeeName: emp.employeeName,
            rank: emp.rank || null,
            weeklyHours: 0,
            totalHours: 0,
            workDays: 0,
            dailyDetails: fullWeekDays,
            isUnderPerforming: true,
          };
        }

        const dailyMap = new Map(stat.dailyDetails.map((d) => [d.date, d]));
        const fullWeekDays = [];

        for (let i = 0; i < 7; i++) {
          const isWeekend = i === 0 || i === 6; // Sun, Sat — 8h 목표 제외
          const currentDate = moment(weekStart)
            .tz('America/Chicago')
            .add(i, 'days')
            .format('YYYY-MM-DD');
          const dayData = dailyMap.get(currentDate);
          const hours = dayData ? dayData.hours : 0;
          const isMet = isWeekend ? true : (dayData ? dayData.isMet : false);

          fullWeekDays.push({
            date: currentDate,
            dayOfWeek: moment(currentDate).format('ddd'),
            hours,
            isMet,
            isWeekend,
          });
        }

        const roundHours = (value) => Math.round(value * 100) / 100;
        const weeklyHours = roundHours(
          fullWeekDays.filter((d) => !d.isWeekend).reduce((sum, d) => sum + d.hours, 0)
        );
        const totalHours = roundHours(
          fullWeekDays.reduce((sum, d) => sum + d.hours, 0)
        );
        // 월~금만 8시간 미달 여부로 미달성 판단 (토·일 제외)
        const weekdayUnder = fullWeekDays.some(
          (d, idx) => idx >= 1 && idx <= 5 && d.hours > 0 && d.hours < 8
        );
        return {
          employeeCode: stat._id,
          employeeName: emp.employeeName,
          rank: emp.rank || null,
          weeklyHours,
          totalHours,
          workDays: stat.workDays,
          dailyDetails: fullWeekDays,
          isUnderPerforming: weeklyHours < 40 || weekdayUnder,
        };
      });

      allStats.sort((a, b) => {
        const rankDiff = (a.rank || 99) - (b.rank || 99);
        if (rankDiff !== 0) return rankDiff;
        if (a.isUnderPerforming !== b.isUnderPerforming) {
          return a.isUnderPerforming ? -1 : 1;
        }
        return a.employeeCode.localeCompare(b.employeeCode);
      });

      return allStats;
    } catch (error) {
      logger.error('Error getting weekly timesheet stats:', error);
      return [];
    }
  }

  async getZeroHourEntries(weekOffset = 0) {
    const { rangeStart, rangeEnd } = this.getCalendarWeekRange(weekOffset);
    return Timesheet.find({
      hoursWorked: 0,
      timesheetDate: { $gte: rangeStart, $lte: rangeEnd },
    })
      .sort({ employeeCode: 1, timesheetDate: 1 })
      .select('employeeCode timesheetDate clientCode projectCode activityCode updatedAt')
      .lean();
  }
  
  /**
   * 직원 상세 조회
   * @param {String} id - 직원 ID
   * @returns {Promise<Object>} - 직원 정보
   */
  async getEmployeeById(id) {
    try {
      const employee = await Employee.findById(id);
      if (!employee) {
        throw new Error('Employee not found');
      }
      return employee;
    } catch (error) {
      logger.error('Error getting employee by ID:', error);
      throw error;
    }
  }
  
  applyTeamsUpn(target, data, { create = false } = {}) {
    if (!create && !Object.prototype.hasOwnProperty.call(data, 'teamsUpn')) return;
    const normalized = normalizeTeamsUpn(data.teamsUpn);
    if (!normalized.ok) throw new Error(normalized.error);
    if (normalized.upn) target.teamsUpn = normalized.upn;
    else if (!create) target.teamsUpn = undefined;
  }

  applyRank(target, data, { create = false } = {}) {
    if (!create && !Object.prototype.hasOwnProperty.call(data, 'rank')) return;
    const parsed = parseEmployeeRank(data.rank);
    if (!parsed.ok) throw new Error(parsed.error);
    target.rank = parsed.rank;
  }

  /**
   * 새 직원 추가
   * @param {Object} data - 직원 데이터
   * @returns {Promise<Object>} - 생성된 직원 정보
   */
  async createEmployee(data) {
    try {
      const { employeeCode, employeeName } = data;
      
      // 중복 검증
      const existing = await Employee.findOne({ employeeCode: employeeCode.toUpperCase() });
      if (existing) {
        throw new Error(`Employee with code ${employeeCode} already exists`);
      }
      
      const doc = {
        employeeCode: employeeCode.toUpperCase(),
        employeeName,
        status: 'active',
      };
      this.applyTeamsUpn(doc, data, { create: true });
      this.applyRank(doc, data, { create: true });
      const employee = await Employee.create(doc);
      
      logger.info('Employee created', { id: employee._id, employeeCode: employee.employeeCode });
      return employee;
    } catch (error) {
      logger.error('Error creating employee:', error);
      throw error;
    }
  }
  
  /**
   * 직원 정보 수정
   * @param {String} id - 직원 ID
   * @param {Object} data - 수정할 데이터
   * @returns {Promise<Object>} - 수정된 직원 정보
   */
  async updateEmployee(id, data) {
    try {
      const { employeeCode, employeeName } = data;
      
      const employee = await Employee.findById(id);
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      // 직원 코드 변경 시 중복 검증
      if (employeeCode && employeeCode.toUpperCase() !== employee.employeeCode) {
        const existing = await Employee.findOne({ employeeCode: employeeCode.toUpperCase() });
        if (existing) {
          throw new Error(`Employee with code ${employeeCode} already exists`);
        }
        employee.employeeCode = employeeCode.toUpperCase();
      }
      
      if (employeeName) {
        employee.employeeName = employeeName;
      }

      this.applyTeamsUpn(employee, data);
      this.applyRank(employee, data);

      await employee.save();
      logger.info('Employee updated', { id: employee._id });
      return employee;
    } catch (error) {
      logger.error('Error updating employee:', error);
      throw error;
    }
  }
  
  /**
   * 퇴사 처리
   * @param {String} id - 직원 ID
   * @returns {Promise<Object>} - 수정된 직원 정보
   */
  async deactivateEmployee(id) {
    try {
      const employee = await Employee.findById(id);
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      employee.status = 'inactive';
      employee.deactivatedAt = new Date();
      await employee.save();
      
      logger.info('Employee deactivated', { id: employee._id, employeeCode: employee.employeeCode });
      return employee;
    } catch (error) {
      logger.error('Error deactivating employee:', error);
      throw error;
    }
  }
  
  /**
   * 복직 처리
   * @param {String} id - 직원 ID
   * @returns {Promise<Object>} - 수정된 직원 정보
   */
  async activateEmployee(id) {
    try {
      const employee = await Employee.findById(id);
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      employee.status = 'active';
      employee.deactivatedAt = null;
      await employee.save();
      
      logger.info('Employee activated', { id: employee._id, employeeCode: employee.employeeCode });
      return employee;
    } catch (error) {
      logger.error('Error activating employee:', error);
      throw error;
    }
  }
  
  /**
   * 직원 삭제 (주의: timesheet 데이터와의 연관성 고려 필요)
   * @param {String} id - 직원 ID
   * @returns {Promise<void>}
   */
  async deleteEmployee(id) {
    try {
      const employee = await Employee.findById(id);
      if (!employee) {
        throw new Error('Employee not found');
      }
      
      await Employee.findByIdAndDelete(id);
      logger.info('Employee deleted', { id, employeeCode: employee.employeeCode });
    } catch (error) {
      logger.error('Error deleting employee:', error);
      throw error;
    }
  }
  
  // ==================== Client 관련 메서드 ====================
  
  /**
   * 고객 목록 조회
   * @param {Object} options - 검색 및 필터 옵션
   * @returns {Promise<Object>} - 활성 및 비활성 고객 목록
   */
  async getClients(options = {}) {
    try {
      const { search = '', status = null } = options;
      
      // 검색 조건 구성
      const searchCondition = search
        ? {
            $or: [
              { clientAlias: { $regex: search, $options: 'i' } },
              { clientName: { $regex: search, $options: 'i' } },
            ],
          }
        : {};
      
      // 상태 필터
      const statusCondition = status ? { status } : {};
      
      // 전체 조건
      const query = { ...searchCondition, ...statusCondition };
      
      // 활성 고객 조회
      const activeClients = await Client.find({
        ...query,
        status: 'active',
      }).sort({ clientAlias: 1 });
      
      // 비활성 고객 조회
      const inactiveClients = await Client.find({
        ...query,
        status: 'inactive',
      }).sort({ clientAlias: 1 });
      
      return {
        active: activeClients,
        inactive: inactiveClients,
        total: activeClients.length + inactiveClients.length,
      };
    } catch (error) {
      logger.error('Error getting clients:', error);
      throw error;
    }
  }
  
  /**
   * 고객 상세 조회
   * @param {String} id - 고객 ID
   * @returns {Promise<Object>} - 고객 정보
   */
  async getClientById(id) {
    try {
      const client = await Client.findById(id);
      if (!client) {
        throw new Error('Client not found');
      }
      return client;
    } catch (error) {
      logger.error('Error getting client by ID:', error);
      throw error;
    }
  }
  
  /**
   * 새 고객 추가
   * @param {Object} data - 고객 데이터
   * @returns {Promise<Object>} - 생성된 고객 정보
   */
  async createClient(data) {
    try {
      const { clientAlias, clientName } = data;
      
      // 중복 검증
      const existing = await Client.findOne({ clientAlias: clientAlias.toUpperCase() });
      if (existing) {
        throw new Error(`Client with alias ${clientAlias} already exists`);
      }
      
      const client = await Client.create({
        clientAlias: clientAlias.toUpperCase(),
        clientName,
        status: 'active',
      });
      
      logger.info('Client created', { id: client._id, clientAlias: client.clientAlias });
      return client;
    } catch (error) {
      logger.error('Error creating client:', error);
      throw error;
    }
  }
  
  /**
   * 고객 정보 수정
   * @param {String} id - 고객 ID
   * @param {Object} data - 수정할 데이터
   * @returns {Promise<Object>} - 수정된 고객 정보
   */
  async updateClient(id, data) {
    try {
      const { clientAlias, clientName } = data;
      
      const client = await Client.findById(id);
      if (!client) {
        throw new Error('Client not found');
      }
      
      // 고객 코드 변경 시 중복 검증
      if (clientAlias && clientAlias.toUpperCase() !== client.clientAlias) {
        const existing = await Client.findOne({ clientAlias: clientAlias.toUpperCase() });
        if (existing) {
          throw new Error(`Client with alias ${clientAlias} already exists`);
        }
        client.clientAlias = clientAlias.toUpperCase();
      }
      
      if (clientName) {
        client.clientName = clientName;
      }
      
      await client.save();
      logger.info('Client updated', { id: client._id });
      return client;
    } catch (error) {
      logger.error('Error updating client:', error);
      throw error;
    }
  }
  
  /**
   * 고객 비활성화
   * @param {String} id - 고객 ID
   * @returns {Promise<Object>} - 수정된 고객 정보
   */
  async deactivateClient(id) {
    try {
      const client = await Client.findById(id);
      if (!client) {
        throw new Error('Client not found');
      }
      
      client.status = 'inactive';
      await client.save();
      
      logger.info('Client deactivated', { id: client._id, clientAlias: client.clientAlias });
      return client;
    } catch (error) {
      logger.error('Error deactivating client:', error);
      throw error;
    }
  }
  
  /**
   * 고객 활성화
   * @param {String} id - 고객 ID
   * @returns {Promise<Object>} - 수정된 고객 정보
   */
  async activateClient(id) {
    try {
      const client = await Client.findById(id);
      if (!client) {
        throw new Error('Client not found');
      }
      
      client.status = 'active';
      await client.save();
      
      logger.info('Client activated', { id: client._id, clientAlias: client.clientAlias });
      return client;
    } catch (error) {
      logger.error('Error activating client:', error);
      throw error;
    }
  }
  
  /**
   * 고객 삭제 (주의: timesheet 데이터와의 연관성 고려 필요)
   * @param {String} id - 고객 ID
   * @returns {Promise<void>}
   */
  async deleteClient(id) {
    try {
      const client = await Client.findById(id);
      if (!client) {
        throw new Error('Client not found');
      }
      
      await Client.findByIdAndDelete(id);
      logger.info('Client deleted', { id, clientAlias: client.clientAlias });
    } catch (error) {
      logger.error('Error deleting client:', error);
      throw error;
    }
  }
}

module.exports = new AdminService();
