const moment = require('moment-timezone');
const { assertTimesheetPolicy } = require('../../services/timesheetPolicy');

const TZ = 'America/Chicago';

function chicagoDay(offset) {
  return moment.tz(TZ).add(offset, 'days').format('YYYY-MM-DD');
}

function utcMidnight(day) {
  return new Date(`${day}T00:00:00.000Z`);
}

const normal = {
  clientCode: 'ACME',
  projectCode: '100',
  activityCode: '010',
  hoursWorked: 8,
};

const vacation = {
  clientCode: 'CKP',
  projectCode: '000',
  activityCode: '605',
  hoursWorked: 8,
};

describe('assertTimesheetPolicy', () => {
  it('rejects a future non-vacation date stored as UTC midnight', () => {
    const data = { ...normal, timesheetDate: utcMidnight(chicagoDay(1)) };
    expect(() => assertTimesheetPolicy({ existing: null, data })).toThrow(
      'Only vacation (CKP / 000 / 605) can be dated after today',
    );
  });

  it('allows today and a past day for a normal entry', () => {
    expect(() => assertTimesheetPolicy({
      existing: null,
      data: { ...normal, timesheetDate: utcMidnight(chicagoDay(0)) },
    })).not.toThrow();
    expect(() => assertTimesheetPolicy({
      existing: null,
      data: { ...normal, timesheetDate: '2000-01-01' },
    })).not.toThrow();
  });

  it('allows a future vacation entry', () => {
    expect(() => assertTimesheetPolicy({
      existing: null,
      data: { ...vacation, timesheetDate: utcMidnight(chicagoDay(1)) },
    })).not.toThrow();
  });

  it('allows a vacation row to change hours and date', () => {
    expect(() => assertTimesheetPolicy({
      existing: { ...vacation, hoursWorked: 4, timesheetDate: '2020-01-01' },
      data: { ...vacation, hoursWorked: 8, timesheetDate: utcMidnight(chicagoDay(1)) },
    })).not.toThrow();
  });

  it('rejects leaving vacation codes', () => {
    expect(() => assertTimesheetPolicy({
      existing: vacation,
      data: { ...normal, timesheetDate: '2000-01-01' },
    })).toThrow('Vacation entries must stay CKP / 000 / 605');
  });

  it('allows turning a normal row into vacation on a future date', () => {
    expect(() => assertTimesheetPolicy({
      existing: normal,
      data: { ...vacation, timesheetDate: utcMidnight(chicagoDay(3)) },
    })).not.toThrow();
  });

  it('allows zero hours on a future non-vacation date', () => {
    expect(() => assertTimesheetPolicy({
      existing: normal,
      data: { ...normal, hoursWorked: 0, timesheetDate: utcMidnight(chicagoDay(2)) },
    })).not.toThrow();
  });

  it('keeps the vacation code lock when hours are zero', () => {
    expect(() => assertTimesheetPolicy({
      existing: vacation,
      data: { ...normal, hoursWorked: '0', timesheetDate: utcMidnight(chicagoDay(2)) },
    })).toThrow('Vacation entries must stay CKP / 000 / 605');
  });
});
