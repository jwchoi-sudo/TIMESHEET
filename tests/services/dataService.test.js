const dataService = require('../../services/dataService');

describe('DataService', () => {
  describe('getAllData', () => {
    it('should return all static data', () => {
      const result = dataService.getAllData();

      expect(result).toHaveProperty('employee');
      expect(result).toHaveProperty('clients');
      expect(result).toHaveProperty('projects');
      expect(result).toHaveProperty('activities');
      expect(Array.isArray(result.employee)).toBe(true);
      expect(Array.isArray(result.clients)).toBe(true);
      expect(Array.isArray(result.projects)).toBe(true);
      expect(Array.isArray(result.activities)).toBe(true);
    });
  });

  describe('getEmployees', () => {
    it('should return employee list', () => {
      const result = dataService.getEmployees();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('getClients', () => {
    it('should return clients list', () => {
      const result = dataService.getClients();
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
