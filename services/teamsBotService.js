const TeamsConversation = require('../model/teamsConversation');

const GRAPH = 'https://graph.microsoft.com/v1.0';
const DEFAULT_SERVICE_URL = 'https://smba.trafficmanager.net/amer/';

function trimSlash(url) {
  return String(url || DEFAULT_SERVICE_URL).replace(/\/+$/, '');
}

class TeamsBotService {
  constructor({
    http,
    tenantId,
    clientId,
    clientSecret,
    teamsAppId,
    teamId,
    channelId,
    serviceUrl,
    conversations = TeamsConversation,
  }) {
    this.http = http;
    this.tenantId = tenantId;
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.teamsAppId = teamsAppId;
    this.teamId = teamId;
    this.channelId = channelId;
    this.serviceUrl = trimSlash(serviceUrl);
    this.conversations = conversations;
    this.graphToken = null;
    this.botToken = null;
  }

  async token(audience) {
    if (audience === 'bot' && this.botToken) return this.botToken;
    if (audience === 'graph' && this.graphToken) return this.graphToken;
    const url = audience === 'bot'
      ? 'https://login.microsoftonline.com/botframework.com/oauth2/v2.0/token'
      : `https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`;
    const scope = audience === 'bot'
      ? 'https://api.botframework.com/.default'
      : 'https://graph.microsoft.com/.default';
    const body = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      scope,
      grant_type: 'client_credentials',
    });
    const response = await this.http.request({
      method: 'POST',
      url,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      data: body.toString(),
    });
    const access = response.data.access_token;
    if (audience === 'bot') this.botToken = access;
    else this.graphToken = access;
    return access;
  }

  async graph(method, url, data) {
    const access = await this.token('graph');
    try {
      return await this.http.request({
        method,
        url,
        data,
        headers: { Authorization: `Bearer ${access}` },
      });
    } catch (error) {
      const status = error.response && error.response.status;
      if (method === 'POST' && status === 409) return { data: {} };
      if (status === 404) {
        const prefix = method === 'GET'
          ? 'Teams user not found'
          : 'Teams app was not found';
        throw new Error(`${prefix}: ${url}`);
      }
      throw error;
    }
  }

  async sendDirect({ upn, employeeCode, text }) {
    const user = await this.graph('GET', `${GRAPH}/users/${encodeURIComponent(upn)}`);
    const aadUserId = user.data.id;
    let saved = await this.conversations.findOne({ employeeCode });
    if (!saved || saved.aadUserId !== aadUserId) {
      await this.graph('POST', `${GRAPH}/users/${aadUserId}/teamwork/installedApps`, {
        'teamsApp@odata.bind': `${GRAPH}/appCatalogs/teamsApps/${this.teamsAppId}`,
      });
      const access = await this.token('bot');
      const created = await this.http.request({
        method: 'POST',
        url: `${this.serviceUrl}/v3/conversations`,
        headers: { Authorization: `Bearer ${access}` },
        data: {
          bot: { id: `28:${this.clientId}` },
          members: [{ id: `29:${aadUserId}` }],
          channelData: { tenant: { id: this.tenantId } },
          isGroup: false,
        },
      });
      saved = await this.conversations.findOneAndUpdate(
        { employeeCode },
        {
          employeeCode,
          aadUserId,
          conversationId: created.data.id,
          serviceUrl: created.data.serviceUrl || `${this.serviceUrl}/`,
        },
        { upsert: true, new: true },
      );
    }
    const access = await this.token('bot');
    const root = trimSlash(saved.serviceUrl);
    await this.http.request({
      method: 'POST',
      url: `${root}/v3/conversations/${saved.conversationId}/activities`,
      headers: { Authorization: `Bearer ${access}` },
      data: { type: 'message', text },
    });
  }

  async sendChannel({ text }) {
    let saved = await this.conversations.findOne({ employeeCode: '__channel__' });
    const access = await this.token('bot');
    if (!saved) {
      const created = await this.http.request({
        method: 'POST',
        url: `${this.serviceUrl}/v3/conversations`,
        headers: { Authorization: `Bearer ${access}` },
        data: {
          isGroup: true,
          channelData: {
            channel: { id: this.channelId },
            team: { id: this.teamId },
            tenant: { id: this.tenantId },
          },
          activity: { type: 'message', text },
        },
      });
      await this.conversations.findOneAndUpdate(
        { employeeCode: '__channel__' },
        {
          employeeCode: '__channel__',
          aadUserId: null,
          conversationId: created.data.id,
          serviceUrl: created.data.serviceUrl || `${this.serviceUrl}/`,
        },
        { upsert: true, new: true },
      );
      return;
    }
    const root = trimSlash(saved.serviceUrl);
    await this.http.request({
      method: 'POST',
      url: `${root}/v3/conversations/${saved.conversationId}/activities`,
      headers: { Authorization: `Bearer ${access}` },
      data: { type: 'message', text },
    });
  }
}

function createTeamsBotFromEnv(env, http) {
  return new TeamsBotService({
    http,
    tenantId: env.TENANT_ID,
    clientId: env.CLIENT_ID,
    clientSecret: env.CLIENT_SECRET,
    teamsAppId: env.TEAMS_APP_ID,
    teamId: env.TEAMS_TEAM_ID,
    channelId: env.TEAMS_CHANNEL_ID,
    serviceUrl: env.TEAMS_SERVICE_URL,
  });
}

module.exports = {
  TeamsBotService,
  createTeamsBotFromEnv,
};
