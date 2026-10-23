const moment = require('moment-timezone');
const AppError = require('../utils/AppError');

const TZ = 'America/Chicago';

function code(value) {
  return String(value == null ? '' : value).trim();
}

function isVacationCodes(doc) {
  if (!doc) return false;
  return code(doc.clientCode) === 'CKP'
    && code(doc.projectCode) === '000'
    && code(doc.activityCode) === '605';
}

function calendarDay(value) {
  if (!value) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  return moment.utc(value).format('YYYY-MM-DD');
}

function isAfterToday(value) {
  const day = calendarDay(value);
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const today = moment.tz(TZ).format('YYYY-MM-DD');
  return day > today;
}

function policyError(message, field) {
  const error = new AppError(message, 400);
  error.field = field;
  return error;
}

function assertTimesheetPolicy({ existing, data }) {
  if (existing && isVacationCodes(existing) && !isVacationCodes(data)) {
    throw policyError('Vacation entries must stay CKP / 000 / 605', 'clientCode');
  }
  const hours = Number(data.hoursWorked);
  if (hours > 0 && isAfterToday(data.timesheetDate) && !isVacationCodes(data)) {
    throw policyError(
      'Only vacation (CKP / 000 / 605) can be dated after today',
      'timesheetDate',
    );
  }
}

module.exports = {
  isVacationCodes,
  assertTimesheetPolicy,
};
