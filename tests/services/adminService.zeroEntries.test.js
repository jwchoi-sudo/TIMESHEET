jest.mock('../../model/employee', () => ({
  find: jest.fn(),
}));
jest.mock('../../model/timesheet', () => ({
  aggregate: jest.fn(),
  find: jest.fn(),
}));
jest.mock('../../model/client', () => ({}));
jest.mock('../../config/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

const moment = require('moment-timezone');
const Timesheet = require('../../model/timesheet');
const Employee = require('../../model/employee');
const adminService = require('../../services/adminService');

describe('zero hour monitoring', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('excludes zero hours from the weekly total match', async () => {
    Timesheet.aggregate.mockResolvedValue([]);
    Employee.find.mockResolvedValue([]);

    await adminService.getWeeklyTimesheetStats(0);

    expect(Timesheet.aggregate.mock.calls[0][0][0].$match.hoursWorked).toEqual({ $ne: 0 });
  });

  it('shows weekend hours in the day cell and total, not in the 40h week total', async () => {
    const sunday = moment().tz('America/Chicago').startOf('week');
    const sundayKey = sunday.format('YYYY-MM-DD');
    const mondayKey = sunday.clone().add(1, 'day').format('YYYY-MM-DD');
    Timesheet.aggregate.mockResolvedValue([{
      _id: 'AA',
      weeklyHours: 14,
      workDays: 2,
      dailyDetails: [
        { date: sundayKey, hours: 6, isMet: false },
        { date: mondayKey, hours: 8, isMet: true },
      ],
    }]);
    Employee.find.mockResolvedValue([
      { employeeCode: 'AA', employeeName: 'Ann', rank: 1 },
    ]);

    const stats = await adminService.getWeeklyTimesheetStats(0);
    const row = stats.find((item) => item.employeeCode === 'AA');

    expect(row.dailyDetails[0]).toEqual(expect.objectContaining({
      date: sundayKey,
      hours: 6,
      isWeekend: true,
    }));
    expect(row.weeklyHours).toBe(8);
    expect(row.totalHours).toBe(14);
    expect(row.isUnderPerforming).toBe(true);
    const match = Timesheet.aggregate.mock.calls[0][0][0].$match.timesheetDate;
    expect(match.$gte.toISOString()).toBe(`${sundayKey}T00:00:00.000Z`);
  });

  it('loads zero-hour rows for the selected week', async () => {
    const lean = jest.fn().mockResolvedValue([{ employeeCode: 'AA', hoursWorked: 0 }]);
    const select = jest.fn().mockReturnValue({ lean });
    const sort = jest.fn().mockReturnValue({ select });
    Timesheet.find.mockReturnValue({ sort });

    const rows = await adminService.getZeroHourEntries(-1);

    expect(Timesheet.find).toHaveBeenCalledWith(expect.objectContaining({
      hoursWorked: 0,
      timesheetDate: expect.objectContaining({
        $gte: expect.any(Date),
        $lte: expect.any(Date),
      }),
    }));
    expect(sort).toHaveBeenCalledWith({ employeeCode: 1, timesheetDate: 1 });
    expect(rows).toEqual([{ employeeCode: 'AA', hoursWorked: 0 }]);
  });
});
