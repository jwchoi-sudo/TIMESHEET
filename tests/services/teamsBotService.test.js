jest.mock('../../model/teamsConversation');
jest.mock('../../config/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
}));

const TeamsConversation = require('../../model/teamsConversation');
const { createTeamsBotFromEnv } = require('../../services/teamsBotService');

function env() {
  return {
    TENANT_ID: 'tenant',
    CLIENT_ID: 'client-id',
    CLIENT_SECRET: 'secret',
    TEAMS_APP_ID: 'catalog-app',
    TEAMS_TEAM_ID: 'team-1',
    TEAMS_CHANNEL_ID: 'channel-1',
    TEAMS_SERVICE_URL: 'https://smba.trafficmanager.net/amer/',
  };
}

function tokenResponse(url) {
  if (String(url).includes('botframework.com')) return { data: { access_token: 'bot-token' } };
  return { data: { access_token: 'graph-token' } };
}

describe('TeamsBotService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('installs the app and reuses the saved direct conversation', async () => {
    const http = { request: jest.fn() };
    http.request
      .mockResolvedValueOnce(tokenResponse('graph'))
      .mockResolvedValueOnce({ data: { id: 'aad-1' } })
      .mockResolvedValueOnce({ data: {} })
      .mockResolvedValueOnce(tokenResponse('botframework.com'))
      .mockResolvedValueOnce({ data: { id: 'conv-1', serviceUrl: 'https://smba.trafficmanager.net/amer/' } })
      .mockResolvedValueOnce({ data: { id: 'activity-1' } });
    TeamsConversation.findOne = jest.fn().mockResolvedValue(null);
    TeamsConversation.findOneAndUpdate = jest.fn().mockResolvedValue({
      employeeCode: 'ANN',
      aadUserId: 'aad-1',
      conversationId: 'conv-1',
      serviceUrl: 'https://smba.trafficmanager.net/amer/',
    });

    const bot = createTeamsBotFromEnv(env(), http);
    await bot.sendDirect({ upn: 'ann@firm.com', employeeCode: 'ANN', text: 'hello' });

    expect(http.request).toHaveBeenCalledWith(expect.objectContaining({
      method: 'GET',
      url: 'https://graph.microsoft.com/v1.0/users/ann%40firm.com',
      headers: { Authorization: 'Bearer graph-token' },
    }));
    expect(http.request).toHaveBeenCalledWith(expect.objectContaining({
      method: 'POST',
      url: 'https://graph.microsoft.com/v1.0/users/aad-1/teamwork/installedApps',
      data: {
        'teamsApp@odata.bind': 'https://graph.microsoft.com/v1.0/appCatalogs/teamsApps/catalog-app',
      },
    }));
    const createCall = http.request.mock.calls.map((call) => call[0]).find((cfg) => (
      cfg.url === 'https://smba.trafficmanager.net/amer/v3/conversations' && cfg.data && cfg.data.members
    ));
    expect(createCall.data.bot).toEqual({ id: '28:client-id' });
    expect(createCall.data.members).toEqual([{ id: '29:aad-1' }]);
    expect(http.request).toHaveBeenCalledWith(expect.objectContaining({
      method: 'POST',
      url: 'https://smba.trafficmanager.net/amer/v3/conversations/conv-1/activities',
      data: { type: 'message', text: 'hello' },
    }));
  });

  it('sends on the saved direct conversation when the AAD id matches', async () => {
    const http = { request: jest.fn().mockResolvedValueOnce(tokenResponse('graph'))
      .mockResolvedValueOnce({ data: { id: 'aad-1' } })
      .mockResolvedValueOnce(tokenResponse('botframework.com'))
      .mockResolvedValueOnce({ data: { id: 'activity-2' } }) };
    TeamsConversation.findOne = jest.fn().mockResolvedValue({
      employeeCode: 'ANN',
      aadUserId: 'aad-1',
      conversationId: 'conv-existing',
      serviceUrl: 'https://smba.trafficmanager.net/amer/',
    });

    const bot = createTeamsBotFromEnv(env(), http);
    await bot.sendDirect({ upn: 'ann@firm.com', employeeCode: 'ANN', text: 'again' });

    const urls = http.request.mock.calls.map((call) => call[0].url);
    expect(urls.some((url) => String(url).includes('installedApps'))).toBe(false);
    expect(urls).toContain('https://smba.trafficmanager.net/amer/v3/conversations/conv-existing/activities');
  });

  it('rejects sendDirect when the user GET returns 404', async () => {
    const http = { request: jest.fn() };
    http.request
      .mockResolvedValueOnce(tokenResponse('graph'))
      .mockRejectedValueOnce({ response: { status: 404 } });

    const bot = createTeamsBotFromEnv(env(), http);
    await expect(bot.sendDirect({
      upn: 'missing@firm.com',
      employeeCode: 'MISS',
      text: 'hello',
    })).rejects.toThrow(/^Teams user not found/);
  });

  it('rejects sendDirect when app install POST returns 404', async () => {
    const http = { request: jest.fn() };
    http.request
      .mockResolvedValueOnce(tokenResponse('graph'))
      .mockResolvedValueOnce({ data: { id: 'aad-1' } })
      .mockRejectedValueOnce({ response: { status: 404 } });
    TeamsConversation.findOne = jest.fn().mockResolvedValue(null);

    const bot = createTeamsBotFromEnv(env(), http);
    let message = '';
    try {
      await bot.sendDirect({ upn: 'ann@firm.com', employeeCode: 'ANN', text: 'hello' });
    } catch (error) {
      message = error.message;
    }
    expect(message).toMatch(/^Teams app was not found/);
    expect(message).not.toMatch(/Teams user not found/);
  });

  it('creates the channel conversation once and posts the text', async () => {
    const http = {
      request: jest.fn()
        .mockResolvedValueOnce(tokenResponse('botframework.com'))
        .mockResolvedValueOnce({ data: { id: 'chan-conv' } }),
    };
    TeamsConversation.findOne = jest.fn().mockResolvedValue(null);
    TeamsConversation.findOneAndUpdate = jest.fn().mockResolvedValue({
      conversationId: 'chan-conv',
      serviceUrl: 'https://smba.trafficmanager.net/amer/',
    });

    const bot = createTeamsBotFromEnv(env(), http);
    await bot.sendChannel({ text: 'report' });

    expect(http.request).toHaveBeenCalledWith(expect.objectContaining({
      method: 'POST',
      url: 'https://smba.trafficmanager.net/amer/v3/conversations',
      data: expect.objectContaining({
        isGroup: true,
        activity: { type: 'message', text: 'report' },
        channelData: {
          channel: { id: 'channel-1' },
          team: { id: 'team-1' },
          tenant: { id: 'tenant' },
        },
      }),
    }));
    expect(TeamsConversation.findOneAndUpdate).toHaveBeenCalledWith(
      { employeeCode: '__channel__' },
      expect.objectContaining({ conversationId: 'chan-conv' }),
      { upsert: true, new: true },
    );
  });
});
