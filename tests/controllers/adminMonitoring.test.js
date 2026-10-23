jest.mock('../../services/adminService', () => ({
  getWeeklyTimesheetStats: jest.fn(),
  getWeekDateRange: jest.fn(),
  getZeroHourEntries: jest.fn(),
}));
jest.mock('../../services/exportService', () => ({}));
jest.mock('../../config/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

const adminService = require('../../services/adminService');
const adminController = require('../../controllers/adminController');

describe('monitoring page zero entries', () => {
  it('formats zero entries for the selected week', async () => {
    adminService.getWeeklyTimesheetStats.mockResolvedValue([]);
    adminService.getWeekDateRange.mockReturnValue({
      weekStart: new Date('2026-10-18T05:00:00.000Z'),
      weekEnd: new Date('2026-10-25T04:59:59.999Z'),
      weekLabel: 'Current Week',
    });
    adminService.getZeroHourEntries.mockResolvedValue([{
      employeeCode: 'AA',
      timesheetDate: new Date('2026-10-20T00:00:00.000Z'),
      clientCode: 'ACME',
      projectCode: '100',
      activityCode: '010',
      updatedAt: new Date('2026-10-20T15:00:00.000Z'),
    }]);

    const res = { render: jest.fn(), locals: {} };
    await adminController.getMonitoringPage({ query: { week: '-1' } }, res, jest.fn());

    expect(adminService.getZeroHourEntries).toHaveBeenCalledWith(-1);
    expect(res.render.mock.calls[0][1].zeroEntries).toEqual([{
      employeeCode: 'AA',
      timesheetDate: '2026-10-20',
      clientCode: 'ACME',
      projectCode: '100',
      activityCode: '010',
      updatedAt: '2026-10-20 10:00',
    }]);
  });
});
