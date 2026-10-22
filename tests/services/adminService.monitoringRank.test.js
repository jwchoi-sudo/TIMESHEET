jest.mock('../../model/employee', () => ({
  find: jest.fn(),
}));
jest.mock('../../model/timesheet', () => ({
  aggregate: jest.fn(),
}));
jest.mock('../../model/client', () => ({}));
jest.mock('../../config/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

const Employee = require('../../model/employee');
const Timesheet = require('../../model/timesheet');
const adminService = require('../../services/adminService');

describe('monitoring stats by rank', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Timesheet.aggregate.mockResolvedValue([]);
  });

  it('groups active employees from Partner down, with unassigned last', async () => {
    Employee.find.mockResolvedValue([
      { employeeCode: 'ZZ', employeeName: 'Zed', rank: 7 },
      { employeeCode: 'AA', employeeName: 'Ann', rank: 1 },
      { employeeCode: 'BB', employeeName: 'Bea' },
      { employeeCode: 'CC', employeeName: 'Cara', rank: 2 },
    ]);

    const stats = await adminService.getWeeklyTimesheetStats(0);

    expect(stats.map((row) => [row.employeeCode, row.rank])).toEqual([
      ['AA', 1],
      ['CC', 2],
      ['ZZ', 7],
      ['BB', null],
    ]);
  });
});
