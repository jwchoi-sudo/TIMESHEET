const archiveService = require('../../services/archiveService');
const ArchiveRecord = require('../../model/archiveRecord');
const AppError = require('../../utils/AppError');

jest.mock('../../model/archiveRecord');

describe('ArchiveService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createRecord', () => {
    it('should create record with within_deadline status when archived in 60 days', async () => {
      const reportDate = new Date('2026-01-01T00:00:00.000Z');
      const serverTimestamp = new Date('2026-02-15T00:00:00.000Z');
      const input = {
        engCode: 'ENG001',
        clientCode: 'CKP',
        projectCode: '100',
        settlementDate: new Date('2025-12-31T00:00:00.000Z'),
        hash: 'a'.repeat(64),
        filePath: 'C:/archive/workpaper.zip',
        reportDate,
      };
      const savedRecord = { _id: '1', ...input, serverTimestamp, complianceStatus: 'within_deadline' };

      ArchiveRecord.findOne = jest.fn().mockResolvedValue(null);
      ArchiveRecord.create = jest.fn().mockResolvedValue(savedRecord);

      const result = await archiveService.createRecord(input, serverTimestamp);

      expect(result.complianceStatus).toBe('within_deadline');
      expect(ArchiveRecord.create).toHaveBeenCalledWith({
        engCode: input.engCode,
        clientCode: input.clientCode,
        projectCode: input.projectCode,
        settlementDate: input.settlementDate,
        hash: input.hash.toUpperCase(),
        filePath: input.filePath,
        reportDate: input.reportDate,
        serverTimestamp,
        complianceStatus: 'within_deadline',
      });
    });

    it('should create record with overdue status when archived after 60 days', async () => {
      const reportDate = new Date('2026-01-01T00:00:00.000Z');
      const serverTimestamp = new Date('2026-03-05T00:00:00.000Z');
      const input = {
        engCode: 'ENG001',
        clientCode: 'CKP',
        projectCode: '100',
        settlementDate: new Date('2025-12-31T00:00:00.000Z'),
        hash: 'b'.repeat(64),
        filePath: 'C:/archive/workpaper.zip',
        reportDate,
      };

      ArchiveRecord.findOne = jest.fn().mockResolvedValue(null);
      ArchiveRecord.create = jest.fn().mockResolvedValue({
        _id: '2',
        ...input,
        serverTimestamp,
        complianceStatus: 'overdue',
      });

      const result = await archiveService.createRecord(input, serverTimestamp);

      expect(result.complianceStatus).toBe('overdue');
      expect(ArchiveRecord.create).toHaveBeenCalledWith(
        expect.objectContaining({
          complianceStatus: 'overdue',
        }),
      );
    });

    it('should be within_deadline when archive instant is after due midnight but same UTC calendar day (evening US)', async () => {
      const reportDate = new Date('2024-06-15T00:00:00.000Z');
      const serverTimestamp = new Date('2024-08-14T01:00:00.000Z');
      const input = {
        engCode: 'ENG002',
        clientCode: 'CKP',
        projectCode: '101',
        settlementDate: new Date('2024-06-30T00:00:00.000Z'),
        hash: 'c'.repeat(64),
        filePath: 'C:/archive/workpaper.zip',
        reportDate,
      };

      ArchiveRecord.findOne = jest.fn().mockResolvedValue(null);
      ArchiveRecord.create = jest.fn().mockResolvedValue({
        _id: '3',
        ...input,
        serverTimestamp,
        complianceStatus: 'within_deadline',
      });

      const result = await archiveService.createRecord(input, serverTimestamp);

      expect(result.complianceStatus).toBe('within_deadline');
    });

    it('should reject duplicate settlement date for same client and project', async () => {
      const input = {
        engCode: 'CKP-100',
        clientCode: 'CKP',
        projectCode: '100',
        settlementDate: new Date('2025-12-31T00:00:00.000Z'),
        hash: 'a'.repeat(64),
        filePath: 'workpaper.zip',
        reportDate: new Date('2026-01-01T00:00:00.000Z'),
      };

      ArchiveRecord.findOne = jest.fn().mockResolvedValue({ _id: 'existing' });

      await expect(archiveService.createRecord(input)).rejects.toThrow(AppError);
      expect(ArchiveRecord.create).not.toHaveBeenCalled();
    });
  });

  describe('verifyRecord', () => {
    it('should return authentic when hash matches', async () => {
      const existingRecord = {
        _id: '1',
        engCode: 'ENG001',
        hash: 'C'.repeat(64),
        complianceStatus: 'within_deadline',
      };
      ArchiveRecord.findOne = jest.fn().mockReturnValue({
        sort: jest.fn().mockResolvedValue(existingRecord),
      });

      const result = await archiveService.verifyRecord('ENG001', 'c'.repeat(64));

      expect(result.status).toBe('authentic');
      expect(result.record).toEqual(existingRecord);
    });

    it('should return compromised when hash does not match', async () => {
      const existingRecord = {
        _id: '1',
        engCode: 'ENG001',
        hash: 'd'.repeat(64),
        complianceStatus: 'within_deadline',
      };
      ArchiveRecord.findOne = jest.fn().mockReturnValue({
        sort: jest.fn().mockResolvedValue(existingRecord),
      });

      const result = await archiveService.verifyRecord('ENG001', 'e'.repeat(64));

      expect(result.status).toBe('compromised');
      expect(result.record).toEqual(existingRecord);
    });

    it('should throw AppError when record does not exist', async () => {
      ArchiveRecord.findOne = jest.fn().mockReturnValue({
        sort: jest.fn().mockResolvedValue(null),
      });

      await expect(archiveService.verifyRecord('ENG001', 'f'.repeat(64))).rejects.toThrow(AppError);
    });
  });

  describe('getUtcCalendarDaysAfterReport', () => {
    it('returns 0 when report and archive fall on the same UTC calendar day', () => {
      expect(
        archiveService.getUtcCalendarDaysAfterReport(
          new Date('2026-05-12T00:00:00.000Z'),
          new Date('2026-05-12T23:59:59.999Z'),
        ),
      ).toBe(0);
    });

    it('returns 60 for June 15 to Aug 14 UTC (boundary aligned with compliance)', () => {
      expect(
        archiveService.getUtcCalendarDaysAfterReport(
          new Date('2024-06-15T00:00:00.000Z'),
          new Date('2024-08-14T01:00:00.000Z'),
        ),
      ).toBe(60);
    });

    it('returns null when arguments missing', () => {
      expect(archiveService.getUtcCalendarDaysAfterReport(null, new Date())).toBeNull();
    });
  });

  describe('getRecentRecords', () => {
    it('should return recent records sorted by newest timestamp', async () => {
      const mockRecords = [{ _id: '2' }, { _id: '1' }];
      ArchiveRecord.find = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          limit: jest.fn().mockResolvedValue(mockRecords),
        }),
      });

      const result = await archiveService.getRecentRecords(20);

      expect(ArchiveRecord.find).toHaveBeenCalledWith({});
      expect(result).toEqual(mockRecords);
    });
  });
});
