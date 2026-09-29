const { getGraphConfig } = require('../../config/graphConfig');

describe('getGraphConfig', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  function setGraphEnv() {
    process.env.TENANT_ID = 'contoso.onmicrosoft.com';
    process.env.CLIENT_ID = '11111111-2222-3333-4444-555555555555';
    process.env.CLIENT_SECRET = 'super-secret';
    process.env.SHAREPOINT_SITE_ID = 'contoso.sharepoint.com,aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee,ffffffff-1111-2222-3333-444444444444';
  }

  it('returns client credential settings when every variable is present', () => {
    setGraphEnv();

    const config = getGraphConfig();

    expect(config.authority).toBe('https://login.microsoftonline.com/contoso.onmicrosoft.com');
    expect(config.scope).toBe('https://graph.microsoft.com/.default');
    expect(config.graphBaseUrl).toBe('https://graph.microsoft.com/v1.0');
    expect(config.clientSecret).toBe('super-secret');
    expect(config.siteId).toContain('contoso.sharepoint.com');
  });

  it('fails with 503 and lists only the missing names', () => {
    delete process.env.TENANT_ID;
    delete process.env.CLIENT_ID;
    delete process.env.CLIENT_SECRET;
    delete process.env.SHAREPOINT_SITE_ID;

    expect(() => getGraphConfig()).toThrow('Missing: TENANT_ID, CLIENT_ID, CLIENT_SECRET, SHAREPOINT_SITE_ID');
    try {
      getGraphConfig();
    } catch (error) {
      expect(error.statusCode).toBe(503);
    }
  });

  it('rejects a tenant id that cannot be placed in an authority URL', () => {
    setGraphEnv();
    process.env.TENANT_ID = 'not a tenant';

    expect(() => getGraphConfig()).toThrow('Invalid TENANT_ID');
  });
});
