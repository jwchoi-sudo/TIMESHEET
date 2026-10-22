jest.mock('../../services/adminService', () => ({
  createEmployee: jest.fn(),
  updateEmployee: jest.fn(),
}));
jest.mock('../../config/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

const adminService = require('../../services/adminService');
const adminController = require('../../controllers/adminController');

function jsonReq(body) {
  return {
    body,
    params: { id: 'emp-1' },
    xhr: true,
    headers: { accept: 'application/json' },
    flash: jest.fn(),
  };
}

describe('adminController teamsUpn', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('passes teamsUpn through on create', async () => {
    adminService.createEmployee.mockResolvedValue({ employeeCode: 'CKP' });
    const req = jsonReq({
      employeeCode: 'ckp',
      employeeName: 'Kim',
      teamsUpn: ' Kim@Firm.com ',
    });
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn(), redirect: jest.fn() };

    await adminController.createEmployee(req, res, jest.fn());

    expect(adminService.createEmployee).toHaveBeenCalledWith({
      employeeCode: 'ckp',
      employeeName: 'Kim',
      teamsUpn: ' Kim@Firm.com ',
      rank: undefined,
    });
  });

  it('passes a blank teamsUpn through on update so the service can clear it', async () => {
    adminService.updateEmployee.mockResolvedValue({ employeeCode: 'CKP' });
    const req = jsonReq({ employeeCode: 'CKP', employeeName: 'Kim', teamsUpn: '' });
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn(), redirect: jest.fn() };

    await adminController.updateEmployee(req, res, jest.fn());

    expect(adminService.updateEmployee).toHaveBeenCalledWith('emp-1', {
      employeeCode: 'CKP',
      employeeName: 'Kim',
      teamsUpn: '',
      rank: undefined,
    });
  });
});
