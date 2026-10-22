jest.mock('../../model/employee');
jest.mock('../../config/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

const Employee = require('../../model/employee');
const adminService = require('../../services/adminService');

describe('adminService rank', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('stores a numeric rank on create', async () => {
    Employee.findOne = jest.fn().mockResolvedValue(null);
    Employee.create = jest.fn().mockImplementation(async (doc) => ({ _id: '1', ...doc }));

    await adminService.createEmployee({
      employeeCode: 'ckp',
      employeeName: 'Kim',
      rank: '2',
    });

    expect(Employee.create).toHaveBeenCalledWith(expect.objectContaining({
      employeeCode: 'CKP',
      rank: 2,
    }));
  });

  it('rejects create when rank is missing', async () => {
    Employee.findOne = jest.fn().mockResolvedValue(null);
    await expect(adminService.createEmployee({
      employeeCode: 'ckp',
      employeeName: 'Kim',
    })).rejects.toThrow('Rank is required');
    expect(Employee.create).not.toHaveBeenCalled();
  });

  it('updates the rank', async () => {
    const employee = {
      employeeCode: 'CKP',
      employeeName: 'Kim',
      rank: 7,
      save: jest.fn().mockResolvedValue(undefined),
    };
    Employee.findById = jest.fn().mockResolvedValue(employee);

    await adminService.updateEmployee('1', { rank: '1' });

    expect(employee.rank).toBe(1);
    expect(employee.save).toHaveBeenCalled();
  });

  it('rejects an unknown rank on update', async () => {
    const employee = {
      employeeCode: 'CKP',
      employeeName: 'Kim',
      rank: 7,
      save: jest.fn().mockResolvedValue(undefined),
    };
    Employee.findById = jest.fn().mockResolvedValue(employee);

    await expect(adminService.updateEmployee('1', { rank: 'Principal' })).rejects.toThrow(/Partner/);
    expect(employee.save).not.toHaveBeenCalled();
    expect(employee.rank).toBe(7);
  });
});
