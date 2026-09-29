jest.mock('../../services/timesheetService', () => ({
  getTimesheets: jest.fn(),
  createTimesheet: jest.fn(),
  getTopClientCodes: jest.fn().mockResolvedValue([]),
}));
jest.mock('../../services/dataService', () => ({
  getAllData: jest.fn(),
}));
jest.mock('../../config/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
}));

const timesheetService = require('../../services/timesheetService');
const dataService = require('../../services/dataService');
const timesheetController = require('../../controllers/timesheetController');

describe('TimesheetController list filter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders employee buttons from the exact employee query', async () => {
    timesheetService.getTimesheets.mockResolvedValue({
      timesheets: [],
      pagination: {
        total: 0,
        page: 1,
        limit: 1000,
        totalPages: 0,
        hasPrevPage: false,
        hasNextPage: false,
      },
      filter: '',
      employeeCode: 'JS',
    });
    dataService.getAllData.mockResolvedValue({
      employee: [{ employeecode: 'JS', employeename: 'Jane' }],
      clients: [],
      projects: [],
      activities: [],
    });

    const req = { query: { employee: 'js', limit: '1000' }, get: jest.fn() };
    const res = { render: jest.fn() };

    await timesheetController.getTimesheets(req, res, jest.fn());

    expect(timesheetService.getTimesheets).toHaveBeenCalledWith(
      expect.objectContaining({ employeeCode: 'JS', page: 1, limit: 1000 }),
    );
    const view = res.render.mock.calls[0][1];
    expect(res.render).toHaveBeenCalledWith('index', expect.any(Object));
    expect(view.selectedEmployee).toBe('JS');
    expect(view.listPath(1)).toBe('/index?page=1&limit=1000&employee=JS');
    expect(view.listPath(1, '')).toBe('/index?page=1&limit=1000');
  });

  it('renders only the entry list when the filter asks for a partial page', async () => {
    timesheetService.getTimesheets.mockResolvedValue({
      timesheets: [],
      pagination: {
        total: 0,
        page: 1,
        limit: 42,
        totalPages: 0,
        hasPrevPage: false,
        hasNextPage: false,
      },
      filter: '',
      employeeCode: 'JS',
    });
    timesheetService.getTopClientCodes.mockResolvedValue(['ACME']);
    dataService.getAllData.mockResolvedValue({
      employee: [],
      clients: [],
      projects: [],
      activities: [],
    });

    const req = {
      query: { employee: 'js', limit: '42' },
      get: jest.fn((name) => (name === 'X-Timesheet-Partial' ? 'entries' : undefined)),
    };
    const res = { render: jest.fn() };

    await timesheetController.getTimesheets(req, res, jest.fn());

    expect(res.render).toHaveBeenCalledWith(
      'partials/timesheetResults',
      expect.objectContaining({ layout: false, selectedEmployee: 'JS', recentClients: ['ACME'] }),
    );
  });

  it('redirects a new entry back to the same employee filter', async () => {
    timesheetService.createTimesheet.mockResolvedValue({ _id: '1', employeeCode: 'JS' });
    const req = {
      body: { employeeCode: 'OTHER' },
      query: { page: '3', limit: '40', employee: 'js' },
      accepts: jest.fn().mockReturnValue(false),
      flash: jest.fn(),
    };
    const res = { redirect: jest.fn(), json: jest.fn() };

    await timesheetController.createTimesheet(req, res, jest.fn());

    expect(res.redirect).toHaveBeenCalledWith('/index?page=3&limit=40&employee=JS');
  });
});
