jest.mock('../../model/adpImportJob', () => ({
  create: jest.fn(),
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));

jest.mock('../../model/adpMonthlyRow', () => ({
  insertMany: jest.fn(),
  find: jest.fn(),
}));

const AdpImportJob = require('../../model/adpImportJob');
const AdpMonthlyRow = require('../../model/adpMonthlyRow');
const adpImportService = require('../../services/adp/adpImportService');

function makeJobDoc(overrides = {}) {
  return {
    _id: 'job-123',
    status: 'queued',
    startedAt: undefined,
    finishedAt: undefined,
    durationMs: undefined,
    resultSummary: { rowCount: 0, companyCount: 0 },
    errorCode: undefined,
    errorMessage: undefined,
    stderrSnippet: undefined,
    save: jest.fn().mockImplementation(async function saveImpl() {
      return this;
    }),
    ...overrides,
  };
}

describe('adpImportService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  describe('createJob', () => {
    it('creates a queued import job with source file metadata', async () => {
      const created = { _id: 'job-123', status: 'queued' };
      AdpImportJob.create.mockResolvedValue(created);

      const payload = {
        requestedBy: 'tester',
        sourceFiles: [
          {
            originalName: 'input.pdf',
            storedPath: '/tmp/input.pdf',
            size: 1024,
            hash: 'abc123',
          },
        ],
      };

      const result = await adpImportService.createJob(payload);

      expect(AdpImportJob.create).toHaveBeenCalledWith({
        requestedBy: 'tester',
        sourceFiles: payload.sourceFiles,
        status: 'queued',
      });
      expect(result).toBe(created);
    });
  });

  describe('markRunning', () => {
    it('transitions a queued job to running and stamps startedAt', async () => {
      const now = new Date('2026-04-17T09:00:00.000Z');
      jest.useFakeTimers().setSystemTime(now);
      const job = makeJobDoc({ status: 'queued' });
      AdpImportJob.findById.mockResolvedValue(job);

      const result = await adpImportService.markRunning('job-123');

      expect(AdpImportJob.findById).toHaveBeenCalledWith('job-123');
      expect(job.status).toBe('running');
      expect(job.startedAt).toEqual(now);
      expect(job.finishedAt).toBeUndefined();
      expect(job.durationMs).toBeUndefined();
      expect(job.save).toHaveBeenCalledTimes(1);
      expect(result).toBe(job);
    });

    it('throws a clear error when the job is not found', async () => {
      AdpImportJob.findById.mockResolvedValue(null);

      await expect(adpImportService.markRunning('missing-job')).rejects.toThrow(
        'ADP import job not found: missing-job'
      );
    });
  });

  describe('claimNextQueuedJob', () => {
    it('atomically claims the oldest queued job and marks it running', async () => {
      const now = new Date('2026-04-17T09:00:00.000Z');
      jest.useFakeTimers().setSystemTime(now);
      const claimed = makeJobDoc({ status: 'running', startedAt: now });
      AdpImportJob.findOneAndUpdate.mockResolvedValue(claimed);

      const result = await adpImportService.claimNextQueuedJob();

      expect(AdpImportJob.findOneAndUpdate).toHaveBeenCalledWith(
        { status: 'queued' },
        {
          $set: {
            status: 'running',
            startedAt: now,
            finishedAt: undefined,
            durationMs: undefined,
            errorCode: undefined,
            errorMessage: undefined,
            stderrSnippet: undefined,
          },
        },
        {
          sort: { createdAt: 1, _id: 1 },
          new: true,
        }
      );
      expect(result).toBe(claimed);
    });
  });

  describe('persistMonthlyRows', () => {
    it('persists monthly rows tied to the import job id', async () => {
      AdpImportJob.findById.mockResolvedValue(makeJobDoc());
      AdpMonthlyRow.insertMany.mockResolvedValue([{ _id: 'row-1' }]);
      const rows = [
        {
          yearMonth: '2026-03',
          companyCode: 'C001',
          companyName: 'Acme',
          quantitySum: 1,
          amountSum: 123.45,
        },
      ];

      const result = await adpImportService.persistMonthlyRows('job-123', rows);

      expect(AdpMonthlyRow.insertMany).toHaveBeenCalledWith([
        {
          jobId: 'job-123',
          yearMonth: '2026-03',
          companyCode: 'C001',
          companyName: 'Acme',
          quantitySum: 1,
          amountSum: 123.45,
        },
      ]);
      expect(result).toEqual([{ _id: 'row-1' }]);
    });

    it('throws a clear error when persisting rows for a missing job', async () => {
      AdpImportJob.findById.mockResolvedValue(null);

      await expect(adpImportService.persistMonthlyRows('missing-job', [])).rejects.toThrow(
        'ADP import job not found: missing-job'
      );
      expect(AdpMonthlyRow.insertMany).not.toHaveBeenCalled();
    });
  });

  describe('markSucceeded', () => {
    it('stores success summary and completion timing', async () => {
      const startedAt = new Date('2026-04-17T09:00:00.000Z');
      const finishedAt = new Date('2026-04-17T09:00:05.000Z');
      jest.useFakeTimers().setSystemTime(finishedAt);
      const job = makeJobDoc({ status: 'running', startedAt });
      AdpImportJob.findById.mockResolvedValue(job);
      const summary = {
        rowCount: 10,
        companyCount: 2,
        yearMonthRange: { start: '2026-03', end: '2026-04' },
      };

      const result = await adpImportService.markSucceeded('job-123', summary);

      expect(job.status).toBe('succeeded');
      expect(job.finishedAt).toEqual(finishedAt);
      expect(job.durationMs).toBe(5000);
      expect(job.resultSummary).toEqual(summary);
      expect(job.errorCode).toBeUndefined();
      expect(job.errorMessage).toBeUndefined();
      expect(job.stderrSnippet).toBeUndefined();
      expect(job.save).toHaveBeenCalledTimes(1);
      expect(result).toBe(job);
    });
  });

  describe('markFailed', () => {
    it('stores error metadata and failure timing', async () => {
      const startedAt = new Date('2026-04-17T10:00:00.000Z');
      const finishedAt = new Date('2026-04-17T10:00:09.000Z');
      jest.useFakeTimers().setSystemTime(finishedAt);
      const job = makeJobDoc({ status: 'running', startedAt });
      AdpImportJob.findById.mockResolvedValue(job);
      const errMeta = {
        errorCode: 'PARSER_FAILED',
        errorMessage: 'Parser exited with status 1',
        stderrSnippet: 'traceback...',
      };

      const result = await adpImportService.markFailed('job-123', errMeta);

      expect(job.status).toBe('failed');
      expect(job.finishedAt).toEqual(finishedAt);
      expect(job.durationMs).toBe(9000);
      expect(job.errorCode).toBe('PARSER_FAILED');
      expect(job.errorMessage).toBe('Parser exited with status 1');
      expect(job.stderrSnippet).toBe('traceback...');
      expect(job.save).toHaveBeenCalledTimes(1);
      expect(result).toBe(job);
    });
  });

  describe('pivot aggregations', () => {
    it('builds usage pivot with sorted columns and zero-filled values', async () => {
      const monthlyRows = [
        { yearMonth: '2026-02', companyCode: 'C002', companyName: 'Beta', quantitySum: 3, amountSum: 30 },
        { yearMonth: '2026-01', companyCode: 'C001', companyName: 'Acme', quantitySum: 2, amountSum: 20 },
        { yearMonth: '2026-02', companyCode: 'C001', companyName: 'Acme', quantitySum: 5, amountSum: 50 },
      ];
      const lean = jest.fn().mockResolvedValue(monthlyRows);
      const sort = jest.fn().mockReturnValue({ lean });
      AdpMonthlyRow.find.mockReturnValue({ sort });

      const result = await adpImportService.getUsagePivotByJobId('job-123');

      expect(AdpMonthlyRow.find).toHaveBeenCalledWith({ jobId: 'job-123' });
      expect(sort).toHaveBeenCalledWith({ yearMonth: 1, companyCode: 1 });
      expect(result).toEqual({
        columns: ['2026-01', '2026-02'],
        rows: [
          {
            companyCode: 'C001',
            companyName: 'Acme',
            values: {
              '2026-01': 2,
              '2026-02': 5,
            },
          },
          {
            companyCode: 'C002',
            companyName: 'Beta',
            values: {
              '2026-01': 0,
              '2026-02': 3,
            },
          },
        ],
      });
    });

    it('builds amount pivot with sorted columns and zero-filled values', async () => {
      const monthlyRows = [
        { yearMonth: '2026-03', companyCode: 'C001', companyName: 'Acme', quantitySum: 2, amountSum: 200 },
        { yearMonth: '2026-01', companyCode: 'C001', companyName: 'Acme', quantitySum: 1, amountSum: 100 },
        { yearMonth: '2026-03', companyCode: 'C003', companyName: 'Gamma', quantitySum: 4, amountSum: 75 },
      ];
      const lean = jest.fn().mockResolvedValue(monthlyRows);
      const sort = jest.fn().mockReturnValue({ lean });
      AdpMonthlyRow.find.mockReturnValue({ sort });

      const result = await adpImportService.getAmountPivotByJobId('job-123');

      expect(result).toEqual({
        columns: ['2026-01', '2026-03'],
        rows: [
          {
            companyCode: 'C001',
            companyName: 'Acme',
            values: {
              '2026-01': 100,
              '2026-03': 200,
            },
          },
          {
            companyCode: 'C003',
            companyName: 'Gamma',
            values: {
              '2026-01': 0,
              '2026-03': 75,
            },
          },
        ],
      });
    });
  });
});
