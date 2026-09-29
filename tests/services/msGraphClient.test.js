jest.mock('../../config/logger', () => ({
  error: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
}));

const AppError = require('../../utils/AppError');
const { MsGraphClient } = require('../../services/msGraphClient');

function httpError(status, data, headers = {}) {
  return {
    response: { status, data, headers },
    message: `status ${status}`,
  };
}

function createClient(http, authService) {
  return new MsGraphClient({
    authService,
    http,
    logger: { warn: jest.fn(), error: jest.fn() },
    sleep: jest.fn().mockResolvedValue(undefined),
    maxAttempts: 3,
  });
}

describe('MsGraphClient', () => {
  it('sends the bearer token and returns the response body', async () => {
    const authService = { getAccessToken: jest.fn().mockResolvedValue('abc') };
    const http = { request: jest.fn().mockResolvedValue({ data: { id: 'site-1' } }) };
    const client = createClient(http, authService);

    await expect(client.get('/sites/site-1')).resolves.toEqual({ id: 'site-1' });

    expect(http.request).toHaveBeenCalledWith(
      expect.objectContaining({
        method: 'GET',
        baseURL: 'https://graph.microsoft.com/v1.0',
        url: '/sites/site-1',
        headers: {
          Authorization: 'Bearer abc',
          Accept: 'application/json',
        },
      }),
    );
    expect(authService.getAccessToken).toHaveBeenCalledWith({ forceRefresh: false });
  });

  it('refreshes the token once after HTTP 401 and retries the call', async () => {
    const authService = {
      getAccessToken: jest.fn().mockResolvedValueOnce('stale').mockResolvedValueOnce('fresh'),
    };
    const http = {
      request: jest
        .fn()
        .mockRejectedValueOnce(httpError(401, { error: { code: 'InvalidAuthenticationToken', message: 'expired' } }))
        .mockResolvedValueOnce({ data: { ok: true } }),
    };
    const client = createClient(http, authService);

    await expect(client.get('/sites/site-1')).resolves.toEqual({ ok: true });
    expect(authService.getAccessToken).toHaveBeenNthCalledWith(2, { forceRefresh: true });
    expect(http.request.mock.calls[1][0].headers.Authorization).toBe('Bearer fresh');
    expect(client.sleep).not.toHaveBeenCalled();
  });

  it('retries HTTP 429 and then succeeds', async () => {
    const authService = { getAccessToken: jest.fn().mockResolvedValue('abc') };
    const http = {
      request: jest
        .fn()
        .mockRejectedValueOnce(httpError(429, {}, { 'retry-after': '1' }))
        .mockResolvedValueOnce({ data: { value: [] } }),
    };
    const client = createClient(http, authService);

    await expect(client.get('/drives/d/root/children')).resolves.toEqual({ value: [] });
    expect(client.sleep).toHaveBeenCalledWith(1000);
  });

  it('maps a second 401 to 502 so it is distinct from an anonymous app request', async () => {
    const authService = { getAccessToken: jest.fn().mockResolvedValue('abc') };
    const http = {
      request: jest.fn().mockRejectedValue(httpError(401, { error: { message: 'token rejected' } })),
    };
    const client = createClient(http, authService);

    await expect(client.get('/sites/site-1')).rejects.toMatchObject({
      statusCode: 502,
      message: 'token rejected',
    });
    expect(http.request).toHaveBeenCalledTimes(2);
  });

  it('does not retry a 404', async () => {
    const authService = { getAccessToken: jest.fn().mockResolvedValue('abc') };
    const http = {
      request: jest.fn().mockRejectedValue(httpError(404, { error: { message: 'Item not found' } })),
    };
    const client = createClient(http, authService);

    await expect(client.get('/sites/missing')).rejects.toMatchObject({
      statusCode: 404,
      message: 'Item not found',
    });
    expect(http.request).toHaveBeenCalledTimes(1);
  });

  it('does not retry an authentication failure raised before the HTTP call', async () => {
    const authService = {
      getAccessToken: jest.fn().mockRejectedValue(new AppError('Failed to acquire Microsoft Graph access token', 502)),
    };
    const http = { request: jest.fn() };
    const client = createClient(http, authService);

    await expect(client.get('/sites/site-1')).rejects.toMatchObject({ statusCode: 502 });
    expect(http.request).not.toHaveBeenCalled();
  });

  it('rejects an absolute URL before calling Graph', async () => {
    const client = createClient({ request: jest.fn() }, { getAccessToken: jest.fn() });

    await expect(client.get('https://evil.example/sites')).rejects.toMatchObject({
      message: 'Invalid Microsoft Graph path',
    });
  });
});
