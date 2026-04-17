const express = require('express');
const path = require('path');

jest.mock('../../services/adp/adpImportService', () => ({
  createJob: jest.fn(),
  getJobOrThrow: jest.fn(),
  getMonthlyRowsByJobId: jest.fn(),
  getUsagePivotByJobId: jest.fn(),
  getAmountPivotByJobId: jest.fn(),
}));

const adpImportService = require('../../services/adp/adpImportService');
const adpRouter = require('../../routes/adp');

function createTestApp() {
  const app = express();
  app.set('views', path.join(__dirname, '../../views'));
  app.set('view engine', 'ejs');
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use((req, res, next) => {
    const userHeader = req.header('x-test-user');
    const roleHeader = req.header('x-test-role');
    if (userHeader) {
      req.user = { id: userHeader, username: userHeader, role: roleHeader || 'user' };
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

async function requestText(app, path, { method = 'GET', headers = {}, body } = {}) {
  const server = app.listen(0);
  const address = server.address();
  const url = `http://127.0.0.1:${address.port}${path}`;

  try {
    const response = await fetch(url, { method, headers, body, redirect: 'manual' });
    const payload = await response.text();
    return { status: response.status, payload, headers: response.headers };
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function makePdfBuffer() {
  return Buffer.from('%PDF-1.7\nFake PDF bytes\n', 'utf8');
}

describe('adp routes/controller', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('POST /adp/jobs returns 401 for unauthenticated upload', async () => {
    const app = createTestApp();
    const formData = new FormData();
    formData.append('file', new Blob([makePdfBuffer()], { type: 'application/pdf' }), 'adp.pdf');

    const { status, payload } = await requestJson(app, '/adp/jobs', {
      method: 'POST',
      body: formData,
    });

    expect(status).toBe(401);
    expect(payload).toEqual({
      error: expect.objectContaining({
        code: 'UNAUTHENTICATED',
        message: expect.any(String),
      }),
    });
  });

  it('GET /adp renders ADP page for authenticated user', async () => {
    const app = createTestApp();

    const { status, payload } = await requestText(app, '/adp', {
      headers: { 'x-test-user': 'owner-user' },
    });

    expect(status).toBe(200);
    expect(payload).toContain('<h1>ADP Import</h1>');
    expect(payload).toContain('name="file"');
    expect(payload).toContain('/adp/jobs/:jobId/monthly');
    expect(payload).toContain('/adp/jobs/:jobId/pivot/usage');
    expect(payload).toContain('/adp/jobs/:jobId/pivot/amount');
  });

  it('GET /adp redirects to login for unauthenticated user', async () => {
    const app = createTestApp();

    const { status, headers } = await requestText(app, '/adp');

    expect(status).toBe(302);
    expect(headers.get('location')).toBe('/');
  });

  it('POST /adp/jobs returns 415 for invalid file signature with stable payload', async () => {
    const app = createTestApp();
    const formData = new FormData();
    formData.append('file', new Blob([Buffer.from('not-a-pdf', 'utf8')], { type: 'application/pdf' }), 'adp.pdf');

    const { status, payload } = await requestJson(app, '/adp/jobs', {
      method: 'POST',
      headers: { 'x-test-user': 'owner-user' },
      body: formData,
    });

    expect(status).toBe(415);
    expect(payload).toEqual({
      error: expect.objectContaining({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: expect.any(String),
      }),
    });
  });

  it('POST /adp/jobs returns 202 with { jobId, status }', async () => {
    adpImportService.createJob.mockResolvedValue({ _id: 'job-1', status: 'queued' });
    const app = createTestApp();
    const formData = new FormData();
    formData.append('file', new Blob([makePdfBuffer()], { type: 'application/pdf' }), 'adp.pdf');

    const { status, payload } = await requestJson(app, '/adp/jobs', {
      method: 'POST',
      headers: { 'x-test-user': 'owner-user' },
      body: formData,
    });

    expect(status).toBe(202);
    expect(payload).toEqual({ jobId: 'job-1', status: 'queued' });
    expect(adpImportService.createJob).toHaveBeenCalledTimes(1);
  });

  it('GET /adp/jobs/:jobId returns 403 for non-owner', async () => {
    adpImportService.getJobOrThrow.mockResolvedValue({ _id: 'job-1', requestedBy: 'owner-user', status: 'queued' });
    const app = createTestApp();

    const { status, payload } = await requestJson(app, '/adp/jobs/job-1', {
      headers: { 'x-test-user': 'other-user' },
    });

    expect(status).toBe(403);
    expect(payload).toEqual({
      error: {
        code: 'FORBIDDEN',
        message: expect.any(String),
      },
    });
  });

  it('GET /adp/jobs/:jobId/monthly returns 409 JOB_NOT_READY for non-succeeded jobs', async () => {
    adpImportService.getJobOrThrow.mockResolvedValue({ _id: 'job-1', requestedBy: 'owner-user', status: 'running' });
    const app = createTestApp();

    const { status, payload } = await requestJson(app, '/adp/jobs/job-1/monthly', {
      headers: { 'x-test-user': 'owner-user' },
    });

    expect(status).toBe(409);
    expect(payload).toEqual({
      error: {
        code: 'JOB_NOT_READY',
        message: expect.any(String),
      },
    });
  });

  it('GET /adp/jobs/:jobId/pivot/usage returns 409 JOB_NOT_READY for non-succeeded jobs', async () => {
    adpImportService.getJobOrThrow.mockResolvedValue({ _id: 'job-1', requestedBy: 'owner-user', status: 'queued' });
    const app = createTestApp();

    const { status, payload } = await requestJson(app, '/adp/jobs/job-1/pivot/usage', {
      headers: { 'x-test-user': 'owner-user' },
    });

    expect(status).toBe(409);
    expect(payload).toEqual({
      error: {
        code: 'JOB_NOT_READY',
        message: expect.any(String),
      },
    });
  });

  it('GET /adp/jobs/:jobId/pivot/usage returns spec-shaped pivot for succeeded jobs', async () => {
    adpImportService.getJobOrThrow.mockResolvedValue({ _id: 'job-1', requestedBy: 'owner-user', status: 'succeeded' });
    adpImportService.getUsagePivotByJobId.mockResolvedValue({
      columns: ['2026-01', '2026-02'],
      rows: [
        {
          companyCode: 'C001',
          companyName: 'Acme',
          values: { '2026-01': 2, '2026-02': 5 },
        },
      ],
    });
    const app = createTestApp();

    const { status, payload } = await requestJson(app, '/adp/jobs/job-1/pivot/usage', {
      headers: { 'x-test-user': 'owner-user' },
    });

    expect(status).toBe(200);
    expect(payload).toEqual({
      columns: ['2026-01', '2026-02'],
      rows: [
        {
          companyCode: 'C001',
          companyName: 'Acme',
          values: { '2026-01': 2, '2026-02': 5 },
        },
      ],
    });
  });

  it('GET /adp/jobs/:jobId/pivot/amount returns spec-shaped pivot for succeeded jobs', async () => {
    adpImportService.getJobOrThrow.mockResolvedValue({ _id: 'job-1', requestedBy: 'owner-user', status: 'succeeded' });
    adpImportService.getAmountPivotByJobId.mockResolvedValue({
      columns: ['2026-01'],
      rows: [
        {
          companyCode: 'C001',
          companyName: 'Acme',
          values: { '2026-01': 100 },
        },
      ],
    });
    const app = createTestApp();

    const { status, payload } = await requestJson(app, '/adp/jobs/job-1/pivot/amount', {
      headers: { 'x-test-user': 'owner-user' },
    });

    expect(status).toBe(200);
    expect(payload).toEqual({
      columns: ['2026-01'],
      rows: [
        {
          companyCode: 'C001',
          companyName: 'Acme',
          values: { '2026-01': 100 },
        },
      ],
    });
  });
});
