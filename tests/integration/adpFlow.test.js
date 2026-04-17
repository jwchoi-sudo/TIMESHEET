jest.mock('../../model/adpImportJob', () => ({
  create: jest.fn(),
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
}));

jest.mock('../../model/adpMonthlyRow', () => ({
  insertMany: jest.fn(),
  find: jest.fn(),
}));

const express = require('express');
const adpRouter = require('../../routes/adp');
const adpImportService = require('../../services/adp/adpImportService');
const AdpImportJob = require('../../model/adpImportJob');
const AdpMonthlyRow = require('../../model/adpMonthlyRow');

function createInMemoryDb() {
  const jobs = new Map();
  const monthlyRows = [];
  let sequence = 0;

  function cloneJob(raw) {
    const clone = structuredClone(raw);
    clone.save = jest.fn(async function save() {
      const persistable = { ...clone };
      delete persistable.save;
      jobs.set(clone._id, structuredClone(persistable));
      return clone;
    });
    return clone;
  }

  AdpImportJob.create.mockImplementation(async (payload) => {
    sequence += 1;
    const id = `job-${sequence}`;
    const now = new Date('2026-04-17T00:00:00.000Z');
    const stored = {
      _id: id,
      status: payload.status || 'queued',
      requestedBy: payload.requestedBy,
      sourceFiles: payload.sourceFiles || [],
      startedAt: undefined,
      finishedAt: undefined,
      durationMs: undefined,
      errorCode: undefined,
      errorMessage: undefined,
      stderrSnippet: undefined,
      resultSummary: { rowCount: 0, companyCount: 0 },
      createdAt: now,
      updatedAt: now,
    };
    jobs.set(id, stored);
    return cloneJob(stored);
  });

  AdpImportJob.findById.mockImplementation(async (jobId) => {
    if (!jobs.has(jobId)) {
      return null;
    }
    return cloneJob(jobs.get(jobId));
  });

  AdpImportJob.findOneAndUpdate.mockImplementation(async () => {
    const queued = [...jobs.values()]
      .filter((job) => job.status === 'queued')
      .sort((left, right) => left._id.localeCompare(right._id))[0];

    if (!queued) {
      return null;
    }

    queued.status = 'running';
    queued.startedAt = new Date('2026-04-17T00:00:01.000Z');
    queued.finishedAt = undefined;
    queued.durationMs = undefined;
    queued.errorCode = undefined;
    queued.errorMessage = undefined;
    queued.stderrSnippet = undefined;
    jobs.set(queued._id, queued);

    return cloneJob(queued);
  });

  AdpMonthlyRow.insertMany.mockImplementation(async (rows) => {
    rows.forEach((row) => monthlyRows.push({ ...row }));
    return rows;
  });

  AdpMonthlyRow.find.mockImplementation(({ jobId }) => ({
    sort: () => ({
      lean: async () =>
        monthlyRows
          .filter((row) => String(row.jobId) === String(jobId))
          .sort((left, right) => {
            if (left.yearMonth !== right.yearMonth) {
              return left.yearMonth.localeCompare(right.yearMonth);
            }
            return left.companyCode.localeCompare(right.companyCode);
          }),
    }),
  }));
}

function createTestApp() {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    const userHeader = req.header('x-test-user');
    if (userHeader) {
      req.user = { id: userHeader, username: userHeader, role: 'user' };
    }
    next();
  });
  app.use('/adp', adpRouter);
  return app;
}

async function requestJson(app, path, { method = 'GET', headers = {}, body } = {}) {
  const server = app.listen(0);
  const address = server.address();
  const url = `http://127.0.0.1:${address.port}${path}`;

  try {
    const response = await fetch(url, { method, headers, body });
    const payload = await response.json();
    return { status: response.status, payload };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function makePdfFormData() {
  const formData = new FormData();
  formData.append('file', new Blob([Buffer.from('%PDF-1.7\nfake\n', 'utf8')], { type: 'application/pdf' }), 'adp.pdf');
  return formData;
}

function buildSummary(rows) {
  const months = rows.map((row) => row.yearMonth).sort();
  const uniqueCompanies = new Set(rows.map((row) => row.companyCode));
  return {
    rowCount: rows.length,
    companyCount: uniqueCompanies.size,
    yearMonthRange: {
      start: months[0],
      end: months[months.length - 1],
    },
  };
}

async function processNextQueuedJobWithRows(rows) {
  const claimed = await adpImportService.claimNextQueuedJob();
  if (!claimed) {
    return null;
  }
  await adpImportService.persistMonthlyRows(claimed._id, rows);
  await adpImportService.markSucceeded(claimed._id, buildSummary(rows));
  return claimed._id;
}

async function expectJobNotReady(app, path) {
  const response = await requestJson(app, path, {
    headers: { 'x-test-user': 'owner-user' },
  });
  expect(response.status).toBe(409);
  expect(response.payload).toEqual({
    error: {
      code: 'JOB_NOT_READY',
      message: 'ADP job is not completed yet.',
    },
  });
}

describe('ADP integration flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    createInMemoryDb();
  });

  test('upload/create job -> worker processing -> succeeded status and retrieval contracts', async () => {
    const app = createTestApp();
    const createRes = await requestJson(app, '/adp/jobs', {
      method: 'POST',
      headers: { 'x-test-user': 'owner-user' },
      body: makePdfFormData(),
    });

    expect(createRes.status).toBe(202);
    expect(createRes.payload).toEqual({
      jobId: expect.any(String),
      status: 'queued',
    });

    const jobId = createRes.payload.jobId;

    await expectJobNotReady(app, `/adp/jobs/${jobId}/monthly`);

    const parsedRows = [
      {
        yearMonth: '2026-01',
        companyCode: 'C001',
        companyName: 'Acme',
        quantitySum: 2,
        amountSum: 110,
      },
      {
        yearMonth: '2026-02',
        companyCode: 'C001',
        companyName: 'Acme',
        quantitySum: 4,
        amountSum: 240,
      },
      {
        yearMonth: '2026-02',
        companyCode: 'C002',
        companyName: 'Beta',
        quantitySum: 1,
        amountSum: 90,
      },
    ];

    const processedJobId = await processNextQueuedJobWithRows(parsedRows);
    expect(processedJobId).toBe(jobId);

    const statusRes = await requestJson(app, `/adp/jobs/${jobId}`, {
      headers: { 'x-test-user': 'owner-user' },
    });
    expect(statusRes.status).toBe(200);
    expect(statusRes.payload).toEqual({
      job: expect.objectContaining({
        _id: jobId,
        status: 'succeeded',
        resultSummary: {
          rowCount: 3,
          companyCount: 2,
          yearMonthRange: { start: '2026-01', end: '2026-02' },
        },
      }),
    });

    const monthlyRes = await requestJson(app, `/adp/jobs/${jobId}/monthly`, {
      headers: { 'x-test-user': 'owner-user' },
    });
    expect(monthlyRes.status).toBe(200);
    expect(monthlyRes.payload).toEqual({
      rows: [
        expect.objectContaining({
          yearMonth: '2026-01',
          companyCode: 'C001',
          quantitySum: 2,
          amountSum: 110,
        }),
        expect.objectContaining({
          yearMonth: '2026-02',
          companyCode: 'C001',
          quantitySum: 4,
          amountSum: 240,
        }),
        expect.objectContaining({
          yearMonth: '2026-02',
          companyCode: 'C002',
          quantitySum: 1,
          amountSum: 90,
        }),
      ],
    });

    const usagePivotRes = await requestJson(app, `/adp/jobs/${jobId}/pivot/usage`, {
      headers: { 'x-test-user': 'owner-user' },
    });
    expect(usagePivotRes.status).toBe(200);
    expect(usagePivotRes.payload).toEqual({
      columns: ['2026-01', '2026-02'],
      rows: [
        {
          companyCode: 'C001',
          companyName: 'Acme',
          values: { '2026-01': 2, '2026-02': 4 },
        },
        {
          companyCode: 'C002',
          companyName: 'Beta',
          values: { '2026-01': 0, '2026-02': 1 },
        },
      ],
    });

    const amountPivotRes = await requestJson(app, `/adp/jobs/${jobId}/pivot/amount`, {
      headers: { 'x-test-user': 'owner-user' },
    });
    expect(amountPivotRes.status).toBe(200);
    expect(amountPivotRes.payload).toEqual({
      columns: ['2026-01', '2026-02'],
      rows: [
        {
          companyCode: 'C001',
          companyName: 'Acme',
          values: { '2026-01': 110, '2026-02': 240 },
        },
        {
          companyCode: 'C002',
          companyName: 'Beta',
          values: { '2026-01': 0, '2026-02': 90 },
        },
      ],
    });
  });

  test('JOB_NOT_READY payload is stable across monthly and pivot contracts', async () => {
    const app = createTestApp();
    const createRes = await requestJson(app, '/adp/jobs', {
      method: 'POST',
      headers: { 'x-test-user': 'owner-user' },
      body: makePdfFormData(),
    });

    expect(createRes.status).toBe(202);
    const jobId = createRes.payload.jobId;

    await expectJobNotReady(app, `/adp/jobs/${jobId}/monthly`);
    await expectJobNotReady(app, `/adp/jobs/${jobId}/pivot/usage`);
    await expectJobNotReady(app, `/adp/jobs/${jobId}/pivot/amount`);
  });
});
