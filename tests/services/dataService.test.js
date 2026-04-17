jest.mock('../../model/employee', () => ({
  find: jest.fn(),
}));

jest.mock('../../model/client', () => ({
  find: jest.fn(),
}));

const Employee = require('../../model/employee');
const Client = require('../../model/client');
const dataService = require('../../services/dataService');

describe('DataService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getAllData', () => {
    it('should return all data from active employees and clients', async () => {
      Employee.find.mockReturnValue({
        sort: jest.fn().mockResolvedValue([{ employeeCode: '001', employeeName: 'User A' }]),
      });
      Client.find.mockReturnValue({
        sort: jest.fn().mockResolvedValue([{ clientAlias: 'ABC', clientName: 'Client A' }]),
      });

      const result = await dataService.getAllData();

      expect(result).toHaveProperty('employee');
      expect(result).toHaveProperty('clients');
      expect(result).toHaveProperty('projects');
      expect(result).toHaveProperty('activities');
      expect(Array.isArray(result.employee)).toBe(true);
      expect(Array.isArray(result.clients)).toBe(true);
      expect(Array.isArray(result.projects)).toBe(true);
      expect(Array.isArray(result.activities)).toBe(true);
      expect(result.employee[0]).toEqual({ employeecode: '001', employeename: 'User A' });
      expect(result.clients[0]).toEqual({ clientalias: 'ABC', clientname: 'Client A' });
    });
  });

  describe('getEmployees', () => {
    it('should return employee list', async () => {
      Employee.find.mockReturnValue({
        sort: jest.fn().mockResolvedValue([{ employeeCode: '001', employeeName: 'User A' }]),
      });

      const result = await dataService.getEmployees();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('getClients', () => {
    it('should return clients list', async () => {
      Client.find.mockReturnValue({
        sort: jest.fn().mockResolvedValue([{ clientAlias: 'ABC', clientName: 'Client A' }]),
      });

      const result = await dataService.getClients();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('getProjects', () => {
    it('should return projects list', () => {
      const result = dataService.getProjects();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('getActivities', () => {
    it('should return activities list', () => {
      const result = dataService.getActivities();
      expect(Array.isArray(result)).toBe(true);
    });
  });
});
