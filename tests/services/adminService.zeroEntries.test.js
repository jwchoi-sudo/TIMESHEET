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
