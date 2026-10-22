jest.mock('../../services/adminService', () => ({
  createEmployee: jest.fn(),
  updateEmployee: jest.fn(),
  getEmployees: jest.fn(),
}));
jest.mock('../../config/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

const adminService = require('../../services/adminService');
const adminController = require('../../controllers/adminController');
const { EMPLOYEE_RANKS } = require('../../utils/employeeRank');

function jsonReq(body) {
  return {
    body,
    params: { id: 'emp-1' },
    xhr: true,
    headers: { accept: 'application/json' },
    flash: jest.fn(),
  };
}

describe('adminController rank', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('passes rank through on create', async () => {
    adminService.createEmployee.mockResolvedValue({ employeeCode: 'CKP' });
    const req = jsonReq({
      employeeCode: 'ckp',
      employeeName: 'Kim',
      teamsUpn: 'kim@firm.com',
      rank: '2',
    });
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn(), redirect: jest.fn() };

    await adminController.createEmployee(req, res, jest.fn());

    expect(adminService.createEmployee).toHaveBeenCalledWith(expect.objectContaining({
      rank: '2',
    }));
  });

  it('passes rank through on update', async () => {
    adminService.updateEmployee.mockResolvedValue({ employeeCode: 'CKP' });
    const req = jsonReq({
      employeeCode: 'CKP',
      employeeName: 'Kim',
      teamsUpn: '',
      rank: '5',
    });
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn(), redirect: jest.fn() };

    await adminController.updateEmployee(req, res, jest.fn());

    expect(adminService.updateEmployee).toHaveBeenCalledWith('emp-1', expect.objectContaining({
      rank: '5',
    }));
  });

  it('gives the employee page the rank ladder', async () => {
    adminService.getEmployees.mockResolvedValue({ active: [], inactive: [], total: 0 });
    const req = { query: {}, xhr: false, headers: {} };
    const res = { render: jest.fn(), locals: {} };

    await adminController.getEmployeesPage(req, res, jest.fn());

    expect(res.render).toHaveBeenCalledWith('admin/employees', expect.objectContaining({
      ranks: EMPLOYEE_RANKS,
    }));
  });
});
