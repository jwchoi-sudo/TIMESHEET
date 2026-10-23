const Timesheet = require('../model/timesheet');
const AppError = require('../utils/AppError');
const { normalizeEmployeeCode } = require('../utils/timesheetListQuery');
const { assertTimesheetPolicy } = require('./timesheetPolicy');

/**
 * Timesheet 서비스 레이어
 * 비즈니스 로직 처리
 */
class TimesheetService {
  /**
   * Timesheet 목록 조회 (페이지네이션 및 필터링 지원)
   * @param {Object} options - 조회 옵션
   * @param {number} options.page - 페이지 번호
   * @param {number} options.limit - 페이지당 항목 수
   * @param {string} options.filter - 필터 문자열
   * @param {string} options.employeeCode - 직원 코드 정확 일치
   * @returns {Promise<Object>} - timesheets, pagination 정보
   */
  async getTimesheets({ page = 1, limit = 1000, filter = '', employeeCode = '' } = {}) {
    const skip = (page - 1) * limit;
    const code = normalizeEmployeeCode(employeeCode);

    const conditions = [{ hoursWorked: { $ne: 0 } }];
    if (code) conditions.push({ employeeCode: code });
    if (filter) {
      conditions.push({
        $or: [
          { employeeCode: { $regex: filter, $options: 'i' } },
          { clientCode: { $regex: filter, $options: 'i' } },
          { projectCode: { $regex: filter, $options: 'i' } },
          { activityCode: { $regex: filter, $options: 'i' } },
        ],
      });
    }
    const filterQuery = conditions.length === 1 ? conditions[0] : { $and: conditions };

    // 쿼리 최적화: lean() 사용으로 Mongoose 문서 객체 대신 일반 JavaScript 객체 반환
    // 메모리 사용량 감소 및 성능 향상
    const timesheets = await Timesheet.find(filterQuery)
      .sort({ timesheetDate: -1, employeeCode: 1 })
      .skip(skip)
      .limit(limit)
      .lean() // 성능 최적화: Mongoose 문서 객체 대신 일반 객체 반환
      .exec();

    // countDocuments 최적화: estimatedDocumentCount() 대신 정확한 카운트 사용
    // 인덱스를 활용하여 빠른 카운트 수행
    const total = await Timesheet.countDocuments(filterQuery);
    const totalPages = Math.ceil(total / limit);

    return {
      timesheets,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasPrevPage: page > 1,
        hasNextPage: page < totalPages,
      },
      filter,
      employeeCode: code,
    };
  }

  async getTopClientCodes(employeeCode, limit = 20) {
    const code = normalizeEmployeeCode(employeeCode);
    if (!code) return [];

    const rows = await Timesheet.aggregate([
      {
        $match: {
          employeeCode: code,
          hoursWorked: { $ne: 0 },
          clientCode: { $nin: [null, '', 'ALIAS'] },
        },
      },
      { $group: { _id: '$clientCode', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: limit },
    ]);

    return rows.map((row) => row._id);
  }

  /**
   * Timesheet 단일 조회
   * @param {string} id - Timesheet ID
   * @returns {Promise<Object>} - Timesheet 문서
   */
  async getTimesheetById(id) {
    // lean() 사용하지 않음 - 수정 작업이므로 Mongoose 문서 객체 필요
    const timesheet = await Timesheet.findById(id).exec();
    if (!timesheet) {
      throw new AppError('Timesheet not found', 404);
    }
    return timesheet;
  }

  /**
   * Timesheet 생성
   * @param {Object} data - Timesheet 데이터
   * @returns {Promise<Object>} - 생성된 Timesheet 문서
   */
  async createTimesheet(data) {
    assertTimesheetPolicy({ existing: null, data });
    const timesheet = new Timesheet(data);
    return await timesheet.save();
  }

  /**
   * Timesheet 수정
   * @param {string} id - Timesheet ID
   * @param {Object} data - 수정할 데이터
   * @returns {Promise<Object>} - 수정된 Timesheet 문서
   */
  async updateTimesheet(id, data) {
    const existing = await Timesheet.findById(id);
    if (!existing) {
      throw new AppError('Timesheet not found', 404);
    }
    assertTimesheetPolicy({ existing, data });
    const timesheet = await Timesheet.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    });

    if (!timesheet) {
      throw new AppError('Timesheet not found', 404);
    }

    return timesheet;
  }

  /**
   * Timesheet 삭제
   * @param {string} id - Timesheet ID
   * @returns {Promise<Object>} - 삭제된 Timesheet 문서
   */
  async deleteTimesheet(id) {
    const timesheet = await Timesheet.findByIdAndDelete(id);
    if (!timesheet) {
      throw new AppError('Timesheet not found', 404);
    }
    return timesheet;
  }
}

module.exports = new TimesheetService();
