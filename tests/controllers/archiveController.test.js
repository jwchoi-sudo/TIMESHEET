const archiveController = require('../../controllers/archiveController');
const archiveService = require('../../services/archiveService');

jest.mock('../../services/archiveService');

describe('ArchiveController', () => {
  let req;
  let res;
  let next;

  beforeEach(() => {
    req = { body: {} };
    res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    next = jest.fn();
    jest.clearAllMocks();
  });

  it('should create archive record and return 201', async () => {
    const fakeRecord = {
      _id: '1',
      complianceStatus: 'within_deadline',
      engCode: 'CKP-100-20251231',
      reportDate: new Date('2026-01-01T00:00:00.000Z'),
      serverTimestamp: new Date('2026-02-01T00:00:00.000Z'),
    };
    const fakeVerification = { status: 'authentic', record: fakeRecord };
    req.body = {
      clientCode: 'CKP',
      projectCode: '100',
      settlementDate: '2025-12-31',
      hash: 'A'.repeat(64),
      filePath: 'C:/archive/workpaper.zip',
      reportDate: '2026-01-01T00:00:00.000Z',
    };
    archiveService.createRecord.mockResolvedValue(fakeRecord);
    archiveService.verifyRecord.mockResolvedValue(fakeVerification);

    await archiveController.createRecord(req, res, next);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      ok: true,
      record: expect.objectContaining({
        _id: '1',
        engCode: 'CKP-100-20251231',
        daysAfterReportDate: 31,
      }),
      verification: expect.objectContaining({
        status: 'authentic',
        record: expect.objectContaining({
          daysAfterReportDate: 31,
        }),
      }),
    });
    expect(archiveService.createRecord).toHaveBeenCalledWith(
      expect.objectContaining({
        engCode: 'CKP-100-20251231',
        clientCode: 'CKP',
        projectCode: '100',
      }),
    );
    expect(archiveService.verifyRecord).toHaveBeenCalledWith('CKP-100-20251231', 'A'.repeat(64));
  });

  it('should verify archive record and return result', async () => {
    const fakeRecord = {
      _id: '1',
      reportDate: new Date('2026-01-01T00:00:00.000Z'),
      serverTimestamp: new Date('2026-03-01T00:00:00.000Z'),
    };
    const fakeVerification = { status: 'authentic', record: fakeRecord };
    req.body = { engCode: 'ENG001', hash: 'A'.repeat(64) };
    archiveService.verifyRecord.mockResolvedValue(fakeVerification);

    await archiveController.verifyRecord(req, res, next);

    expect(res.json).toHaveBeenCalledWith({
      ok: true,
      status: 'authentic',
      record: expect.objectContaining({
        _id: '1',
        daysAfterReportDate: 59,
      }),
    });
  });

  it('should call next with AppError when create payload is invalid', async () => {
    req.body = { clientCode: 'CKP' };

    await archiveController.createRecord(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('should return archive records list', async () => {
    const fakeRecords = [{ _id: '1' }, { _id: '2' }];
    archiveService.getRecentRecords.mockResolvedValue(fakeRecords);

    await archiveController.getRecords(req, res, next);

    expect(res.json).toHaveBeenCalledWith({
      ok: true,
      records: [
        { _id: '1', daysAfterReportDate: null },
        { _id: '2', daysAfterReportDate: null },
      ],
    });
  });
});
