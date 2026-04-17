const { runOneWorkerIteration } = require('../../services/adp/adpWorker');

function makeDeps(overrides = {}) {
  return {
    importService: {
      claimNextQueuedJob: jest.fn(),
      persistMonthlyRows: jest.fn(),
      markSucceeded: jest.fn(),
      markFailed: jest.fn(),
    },
    runParser: jest.fn(),
    ...overrides,
  };
}

function makeJob(overrides = {}) {
  return {
    _id: 'job-123',
    sourceFiles: [{ storedPath: '/tmp/adp.pdf' }],
    ...overrides,
  };
}

describe('runOneWorkerIteration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('processes one queued job to succeeded', async () => {
    const deps = makeDeps();
    const job = makeJob();
    deps.importService.claimNextQueuedJob.mockResolvedValue(job);
    deps.runParser.mockResolvedValue({
      ok: true,
      status: 'succeeded',
      stdout: '',
      stderr: '',
      rows: [{ yearMonth: '2026-03', companyCode: 'C001' }],
      summary: { rowCount: 1, companyCount: 1 },
    });
    deps.importService.persistMonthlyRows.mockResolvedValue([{ _id: 'row-1' }]);
    deps.importService.markSucceeded.mockResolvedValue({});

    const result = await runOneWorkerIteration({ deps });

    expect(deps.importService.claimNextQueuedJob).toHaveBeenCalledTimes(1);
    expect(deps.runParser).toHaveBeenCalledTimes(1);
    expect(deps.importService.persistMonthlyRows).toHaveBeenCalledWith('job-123', [
      { yearMonth: '2026-03', companyCode: 'C001' },
    ]);
    expect(deps.importService.markSucceeded).toHaveBeenCalledWith('job-123', {
      rowCount: 1,
      companyCount: 1,
    });
    expect(deps.importService.markFailed).not.toHaveBeenCalled();
    expect(result.status).toBe('succeeded');
  });

  it('retries once on transient parser failure then succeeds', async () => {
    const deps = makeDeps();
    const job = makeJob();
    deps.importService.claimNextQueuedJob.mockResolvedValue(job);
    const transientErr = new Error('temporary parser infra issue');
    transientErr.code = 'ETIMEDOUT';
    deps.runParser
      .mockRejectedValueOnce(transientErr)
      .mockResolvedValueOnce({
        ok: true,
        status: 'succeeded',
        rows: [{ yearMonth: '2026-03', companyCode: 'C001' }],
        summary: { rowCount: 1, companyCount: 1 },
      });
    deps.importService.persistMonthlyRows.mockResolvedValue([{ _id: 'row-1' }]);
    deps.importService.markSucceeded.mockResolvedValue({});

    const result = await runOneWorkerIteration({ deps });

    expect(deps.runParser).toHaveBeenCalledTimes(2);
    expect(deps.importService.markSucceeded).toHaveBeenCalledTimes(1);
    expect(deps.importService.markFailed).not.toHaveBeenCalled();
    expect(result.status).toBe('succeeded');
    expect(result.attempts).toBe(2);
  });

  it('maps persistence failure to RESULT_PERSIST_FAILED and marks failed', async () => {
    const deps = makeDeps();
    const job = makeJob();
    deps.importService.claimNextQueuedJob.mockResolvedValue(job);
    deps.runParser.mockResolvedValue({
      ok: true,
      status: 'succeeded',
      rows: [{ yearMonth: '2026-03', companyCode: 'C001' }],
      summary: { rowCount: 1, companyCount: 1 },
    });
    deps.importService.persistMonthlyRows.mockRejectedValue(new Error('db write failed'));
    deps.importService.markFailed.mockResolvedValue({});

    const result = await runOneWorkerIteration({ deps });

    expect(deps.importService.markFailed).toHaveBeenCalledWith(
      'job-123',
      expect.objectContaining({
        errorCode: 'RESULT_PERSIST_FAILED',
      })
    );
    expect(deps.importService.markSucceeded).not.toHaveBeenCalled();
    expect(result.status).toBe('failed');
    expect(result.errorCode).toBe('RESULT_PERSIST_FAILED');
  });
});
