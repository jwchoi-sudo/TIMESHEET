jest.mock('../../config/logger', () => ({
  error: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
}));

const { MsGraphAuthService } = require('../../services/msGraphAuthService');

function tokenResult(accessToken, expiresInMs) {
  return {
    accessToken,
    expiresOn: new Date(Date.now() + expiresInMs),
  };
}

describe('MsGraphAuthService', () => {
  it('reuses a token that is outside the expiry skew', async () => {
    const client = {
      acquireTokenByClientCredential: jest.fn().mockResolvedValue(tokenResult('token-1', 60 * 60 * 1000)),
    };
    const service = new MsGraphAuthService({ client, logger: { error: jest.fn() } });

    await expect(service.getAccessToken()).resolves.toBe('token-1');
    await expect(service.getAccessToken()).resolves.toBe('token-1');

    expect(client.acquireTokenByClientCredential).toHaveBeenCalledTimes(1);
    expect(client.acquireTokenByClientCredential).toHaveBeenCalledWith({
      scopes: ['https://graph.microsoft.com/.default'],
      skipCache: false,
    });
  });

  it('re-acquires a token inside the skew window and skips the MSAL cache when forced', async () => {
    const client = {
      acquireTokenByClientCredential: jest
        .fn()
        .mockResolvedValueOnce(tokenResult('stale', 60 * 1000))
        .mockResolvedValueOnce(tokenResult('fresh', 60 * 60 * 1000))
        .mockResolvedValueOnce(tokenResult('refreshed', 60 * 60 * 1000)),
    };
    const service = new MsGraphAuthService({ client, logger: { error: jest.fn() } });

    await expect(service.getAccessToken()).resolves.toBe('stale');
    await expect(service.getAccessToken()).resolves.toBe('fresh');
    await expect(service.getAccessToken({ forceRefresh: true })).resolves.toBe('refreshed');

    expect(client.acquireTokenByClientCredential).toHaveBeenNthCalledWith(2, {
      scopes: ['https://graph.microsoft.com/.default'],
      skipCache: false,
    });
    expect(client.acquireTokenByClientCredential).toHaveBeenNthCalledWith(3, {
      scopes: ['https://graph.microsoft.com/.default'],
      skipCache: true,
    });
  });

  it('shares one in-flight acquisition', async () => {
    let resolveToken;
    const client = {
      acquireTokenByClientCredential: jest.fn(
        () =>
          new Promise((resolve) => {
            resolveToken = resolve;
          }),
      ),
    };
    const service = new MsGraphAuthService({ client, logger: { error: jest.fn() } });

    const first = service.getAccessToken();
    const second = service.getAccessToken();
    resolveToken(tokenResult('shared', 60 * 60 * 1000));

    await expect(Promise.all([first, second])).resolves.toEqual(['shared', 'shared']);
    expect(client.acquireTokenByClientCredential).toHaveBeenCalledTimes(1);
  });

  it('returns 502 when MSAL rejects the client credentials', async () => {
    const client = {
      acquireTokenByClientCredential: jest.fn().mockRejectedValue({ errorCode: 'invalid_client' }),
    };
    const service = new MsGraphAuthService({ client, logger: { error: jest.fn() } });

    await expect(service.getAccessToken()).rejects.toMatchObject({
      statusCode: 502,
      message: 'Failed to acquire Microsoft Graph access token (invalid_client)',
    });
  });
});
