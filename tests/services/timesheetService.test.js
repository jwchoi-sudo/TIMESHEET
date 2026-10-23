const timesheetService = require('../../services/timesheetService');
const Timesheet = require('../../model/timesheet');
const AppError = require('../../utils/AppError');

// MongoDB 모델 모킹
jest.mock('../../model/timesheet');

describe('TimesheetService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function existingNormal() {
    return {
      clientCode: 'CLIENT1',
      projectCode: '100',
      activityCode: '010',
      hoursWorked: 8,
      timesheetDate: new Date('2020-01-01T00:00:00.000Z'),
    };
  }

  describe('getTimesheets', () => {
    it('should return timesheets with pagination', async () => {
      const mockTimesheets = [
        { _id: '1', employeeCode: '001', hoursWorked: 8 },
        { _id: '2', employeeCode: '002', hoursWorked: 7 },
      ];

      const exec = jest.fn().mockResolvedValue(mockTimesheets);
      const lean = jest.fn().mockReturnValue({ exec });
      const limit = jest.fn().mockReturnValue({ lean });
      const skip = jest.fn().mockReturnValue({ limit });
      const sort = jest.fn().mockReturnValue({ skip });
      Timesheet.find = jest.fn().mockReturnValue({ sort });

      Timesheet.countDocuments = jest.fn().mockResolvedValue(2);

      const result = await timesheetService.getTimesheets({ page: 1, limit: 10 });

      expect(result.timesheets).toEqual(mockTimesheets);
      expect(result.pagination.total).toBe(2);
      expect(result.pagination.page).toBe(1);
      expect(result.pagination.limit).toBe(10);
    });

    it('should filter timesheets by search term', async () => {
      const mockTimesheets = [{ _id: '1', employeeCode: '001', hoursWorked: 8 }];

      const exec = jest.fn().mockResolvedValue(mockTimesheets);
      const lean = jest.fn().mockReturnValue({ exec });
      const limit = jest.fn().mockReturnValue({ lean });
      const skip = jest.fn().mockReturnValue({ limit });
      const sort = jest.fn().mockReturnValue({ skip });
      Timesheet.find = jest.fn().mockReturnValue({ sort });

      Timesheet.countDocuments = jest.fn().mockResolvedValue(1);

      const result = await timesheetService.getTimesheets({ page: 1, limit: 10, filter: '001' });

      expect(Timesheet.find).toHaveBeenCalled();
      expect(result.timesheets).toEqual(mockTimesheets);
    });

    it('filters by exact employee code without a regex match on other fields', async () => {
      const exec = jest.fn().mockResolvedValue([]);
      const lean = jest.fn().mockReturnValue({ exec });
      const limit = jest.fn().mockReturnValue({ lean });
      const skip = jest.fn().mockReturnValue({ limit });
      const sort = jest.fn().mockReturnValue({ skip });
      Timesheet.find = jest.fn().mockReturnValue({ sort });
      Timesheet.countDocuments = jest.fn().mockResolvedValue(0);

      await timesheetService.getTimesheets({ page: 1, limit: 10, employeeCode: 'js' });

      expect(Timesheet.find).toHaveBeenCalledWith({
        $and: [{ hoursWorked: { $ne: 0 } }, { employeeCode: 'JS' }],
      });
      expect(Timesheet.countDocuments).toHaveBeenCalledWith({
        $and: [{ hoursWorked: { $ne: 0 } }, { employeeCode: 'JS' }],
      });
    });
  });

  describe('getTopClientCodes', () => {
    it('returns the clients with the most entries for that employee', async () => {
      Timesheet.aggregate = jest.fn().mockResolvedValue([
        { _id: 'ACME', count: 9 },
        { _id: 'CKP', count: 4 },
      ]);

      await expect(timesheetService.getTopClientCodes('js', 20)).resolves.toEqual(['ACME', 'CKP']);
      expect(Timesheet.aggregate).toHaveBeenCalledWith(expect.arrayContaining([
        expect.objectContaining({
          $match: expect.objectContaining({ employeeCode: 'JS' }),
        }),
        expect.objectContaining({ $limit: 20 }),
      ]));
    });

    it('returns an empty list when no employee is selected', async () => {
      Timesheet.aggregate = jest.fn();
      await expect(timesheetService.getTopClientCodes('')).resolves.toEqual([]);
      expect(Timesheet.aggregate).not.toHaveBeenCalled();
    });
  });

  describe('getTimesheetById', () => {
    it('should return timesheet by id', async () => {
      const mockTimesheet = { _id: '1', employeeCode: '001' };
      Timesheet.findById = jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(mockTimesheet),
      });

      const result = await timesheetService.getTimesheetById('1');

      expect(result).toEqual(mockTimesheet);
      expect(Timesheet.findById).toHaveBeenCalledWith('1');
    });

    it('should throw AppError if timesheet not found', async () => {
      Timesheet.findById = jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      await expect(timesheetService.getTimesheetById('1')).rejects.toThrow(AppError);
    });
  });

  describe('createTimesheet', () => {
    it('should create and save timesheet', async () => {
      const mockData = { employeeCode: '001', clientCode: 'CLIENT1', hoursWorked: 8 };
      const mockSaved = { _id: '1', ...mockData };

      const mockTimesheet = {
        save: jest.fn().mockResolvedValue(mockSaved),
      };

      Timesheet.mockImplementation(() => mockTimesheet);

      const result = await timesheetService.createTimesheet(mockData);

      expect(result).toEqual(mockSaved);
      expect(mockTimesheet.save).toHaveBeenCalled();
    });

    it('does not save a future non-vacation entry', async () => {
      const save = jest.fn();
      Timesheet.mockImplementation(() => ({ save }));

      await expect(timesheetService.createTimesheet({
        employeeCode: '001',
        clientCode: 'CLIENT1',
        projectCode: '100',
        activityCode: '010',
        hoursWorked: 8,
        timesheetDate: new Date('2099-01-01T00:00:00.000Z'),
      })).rejects.toThrow('Only vacation (CKP / 000 / 605) can be dated after today');
      expect(save).not.toHaveBeenCalled();
    });
  });

  describe('updateTimesheet', () => {
    it('should update timesheet', async () => {
      const mockUpdated = { _id: '1', employeeCode: '001', hoursWorked: 9 };
      Timesheet.findById = jest.fn().mockResolvedValue(existingNormal());
      Timesheet.findByIdAndUpdate = jest.fn().mockResolvedValue(mockUpdated);

      const result = await timesheetService.updateTimesheet('1', {
        ...existingNormal(),
        hoursWorked: 9,
      });

      expect(result).toEqual(mockUpdated);
      expect(Timesheet.findByIdAndUpdate).toHaveBeenCalledWith(
        '1',
        expect.objectContaining({ hoursWorked: 9 }),
        expect.any(Object),
      );
    });

    it('should throw AppError if timesheet not found', async () => {
      Timesheet.findById = jest.fn().mockResolvedValue(null);
      Timesheet.findByIdAndUpdate = jest.fn();

      await expect(timesheetService.updateTimesheet('1', {})).rejects.toThrow(AppError);
      expect(Timesheet.findByIdAndUpdate).not.toHaveBeenCalled();
    });

    it('saves zero hours', async () => {
      Timesheet.findById = jest.fn().mockResolvedValue(existingNormal());
      Timesheet.findByIdAndUpdate = jest.fn().mockResolvedValue({ _id: '1', hoursWorked: 0 });

      await timesheetService.updateTimesheet('1', {
        ...existingNormal(),
        hoursWorked: 0,
        timesheetDate: new Date('2099-01-01T00:00:00.000Z'),
      });

      expect(Timesheet.findByIdAndUpdate).toHaveBeenCalled();
    });

    it('rejects a vacation code change before update', async () => {
      Timesheet.findById = jest.fn().mockResolvedValue({
        clientCode: 'CKP',
        projectCode: '000',
        activityCode: '605',
        hoursWorked: 8,
      });
      Timesheet.findByIdAndUpdate = jest.fn();

      await expect(timesheetService.updateTimesheet('1', {
        clientCode: 'ACME',
        projectCode: '100',
        activityCode: '010',
        hoursWorked: 8,
        timesheetDate: '2020-01-01',
      })).rejects.toThrow('Vacation entries must stay CKP / 000 / 605');
      expect(Timesheet.findByIdAndUpdate).not.toHaveBeenCalled();
    });
  });

  describe('deleteTimesheet', () => {
    it('should delete timesheet', async () => {
      const mockDeleted = { _id: '1', employeeCode: '001' };
      Timesheet.findByIdAndDelete = jest.fn().mockResolvedValue(mockDeleted);

      const result = await timesheetService.deleteTimesheet('1');

      expect(result).toEqual(mockDeleted);
      expect(Timesheet.findByIdAndDelete).toHaveBeenCalledWith('1');
    });

    it('should throw AppError if timesheet not found', async () => {
      Timesheet.findByIdAndDelete = jest.fn().mockResolvedValue(null);

      await expect(timesheetService.deleteTimesheet('1')).rejects.toThrow(AppError);
    });
  });
});
