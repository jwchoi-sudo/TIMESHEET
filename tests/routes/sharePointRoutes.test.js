jest.mock('../../config/logger', () => ({
  error: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
}));

jest.mock('../../services/sharePointService', () => ({
  getSharePointService: jest.fn(),
}));

const { getSharePointService } = require('../../services/sharePointService');
const AppError = require('../../utils/AppError');

function response() {
  return {
    statusCode: 0,
    body: null,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    set(name, value) {
      this.headers[name] = value;
      return this;
    },
  };
}

function handlerFor(path) {
  const router = require('../../routes/sharePointRoutes');
  const layer = router.stack.find((candidate) => candidate.route && candidate.route.path === path);
  return layer.route.stack[0].handle;
}

function authed(extra = {}) {
  return {
    isAuthenticated: () => true,
    params: {},
    query: {},
    originalUrl: '/api/sharepoint/site',
    method: 'GET',
    ...extra,
  };
}

describe('sharePoint routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects anonymous callers with 401', async () => {
    const res = response();
    await handlerFor('/site')({ isAuthenticated: () => false, originalUrl: '/api/sharepoint/site', method: 'GET' }, res);

    expect(res.statusCode).toBe(401);
    expect(res.body.message).toBe('Authentication required');
    expect(getSharePointService).not.toHaveBeenCalled();
  });

  it('returns list items for an authenticated caller', async () => {
    getSharePointService.mockReturnValue({
      getListItems: jest.fn().mockResolvedValue({ items: [{ id: '1' }], nextLink: null }),
    });
    const res = response();

    await handlerFor('/lists/:listId/items')(
      authed({
        params: { listId: 'list-1' },
        query: { top: '10' },
        originalUrl: '/api/sharepoint/lists/list-1/items',
      }),
      res,
    );

    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('success');
    expect(res.body.data.items).toEqual([{ id: '1' }]);
    expect(res.headers['Cache-Control']).toBe('no-store');
    expect(getSharePointService().getListItems).toHaveBeenCalledWith('list-1', { top: '10' });
  });

  it('passes folderPath through to the drive listing', async () => {
    const getDriveFiles = jest.fn().mockResolvedValue({ items: [], nextLink: null });
    getSharePointService.mockReturnValue({ getDriveFiles });
    const res = response();

    await handlerFor('/drives/:driveId/files')(
      authed({
        params: { driveId: 'b!drive' },
        query: { folderPath: 'Clients' },
      }),
      res,
    );

    expect(getDriveFiles).toHaveBeenCalledWith('b!drive', 'Clients');
    expect(res.statusCode).toBe(200);
  });

  it('returns the service status code and message when Graph fails', async () => {
    getSharePointService.mockReturnValue({
      getSiteInfo: jest.fn().mockRejectedValue(new AppError('Microsoft Graph is not configured. Missing: TENANT_ID', 503)),
    });
    const res = response();

    await handlerFor('/site')(authed(), res);

    expect(res.statusCode).toBe(503);
    expect(res.body).toEqual({
      status: 'error',
      message: 'Microsoft Graph is not configured. Missing: TENANT_ID',
    });
  });
});
