jest.mock('../../model/employee');
jest.mock('../../config/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

const Employee = require('../../model/employee');
const adminService = require('../../services/adminService');

describe('adminService teamsUpn', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('stores a lowercased Teams email on create', async () => {
    Employee.findOne = jest.fn().mockResolvedValue(null);
    Employee.create = jest.fn().mockImplementation(async (doc) => ({ _id: '1', ...doc }));

    await adminService.createEmployee({
      employeeCode: 'ckp',
      employeeName: 'Kim',
      teamsUpn: ' Kim@Firm.com ',
      rank: 6,
    });

    expect(Employee.create).toHaveBeenCalledWith(expect.objectContaining({
      employeeCode: 'CKP',
      teamsUpn: 'kim@firm.com',
    }));
  });

  it('rejects an invalid Teams email', async () => {
    Employee.findOne = jest.fn().mockResolvedValue(null);
    await expect(adminService.createEmployee({
      employeeCode: 'ckp',
      employeeName: 'Kim',
      teamsUpn: 'not-an-email',
    })).rejects.toThrow('Teams email must look like name@domain');
    expect(Employee.create).not.toHaveBeenCalled();
  });

  it('clears the Teams email when the update is blank', async () => {
    const employee = {
      employeeCode: 'CKP',
      employeeName: 'Kim',
      teamsUpn: 'kim@firm.com',
      save: jest.fn().mockResolvedValue(undefined),
    };
    Employee.findById = jest.fn().mockResolvedValue(employee);

    await adminService.updateEmployee('1', { teamsUpn: '  ' });

    expect(employee.teamsUpn).toBeUndefined();
    expect(employee.save).toHaveBeenCalled();
  });
});
