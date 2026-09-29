/**
 * Microsoft Graph Client Credentials 토큰 발급과 메모리 캐시.
 * ConfidentialClientApplication 인스턴스를 프로세스당 하나만 유지합니다.
 */

const AppError = require('../utils/AppError');
const logger = require('../config/logger');
const { getGraphConfig } = require('../config/graphConfig');

const TOKEN_SKEW_MS = 5 * 60 * 1000;

class MsGraphAuthService {
  /**
   * @param {{
   *   client: { acquireTokenByClientCredential: Function },
   *   scope?: string,
   *   logger?: { error: Function, warn?: Function, info?: Function },
   *   skewMs?: number
   * }} options
   */
  constructor({ client, scope = 'https://graph.microsoft.com/.default', logger: log = logger, skewMs = TOKEN_SKEW_MS }) {
    if (!client || typeof client.acquireTokenByClientCredential !== 'function') {
      throw new Error('MSAL confidential client is required');
    }
    this.client = client;
    this.scope = scope;
    this.logger = log;
    this.skewMs = skewMs;
    this.cached = null;
    this.pending = null;
    this.version = 0;
  }

  isFresh() {
    if (!this.cached || !this.cached.expiresOn) return false;
    return this.cached.expiresOn.getTime() - this.skewMs > Date.now();
  }

  /**
   * 유효한 액세스 토큰을 반환합니다. 만료가 가까우면 다시 발급합니다.
   * @param {{ forceRefresh?: boolean }} [options]
   * @returns {Promise<string>}
   */
  async getAccessToken({ forceRefresh = false } = {}) {
    if (forceRefresh) {
      this.version += 1;
      this.cached = null;
      this.pending = null;
    } else if (this.isFresh()) {
      return this.cached.accessToken;
    } else if (this.pending) {
      return this.pending;
    }

    const version = this.version;
    const pending = this.acquire(forceRefresh, version);
    this.pending = pending;
    try {
      return await pending;
    } finally {
      if (this.pending === pending) this.pending = null;
    }
  }

  /**
   * @param {boolean} forceRefresh
   * @param {number} version
   * @returns {Promise<string>}
   */
  async acquire(forceRefresh, version) {
    let result;
    try {
      result = await this.client.acquireTokenByClientCredential({
        scopes: [this.scope],
        skipCache: forceRefresh,
      });
    } catch (error) {
      if (this.version === version) this.cached = null;
      const errorCode = error && error.errorCode ? error.errorCode : 'auth_error';
      this.logger.error('Microsoft Graph token acquisition failed', { errorCode });
      throw new AppError(`Failed to acquire Microsoft Graph access token (${errorCode})`, 502);
    }

    if (!result || !result.accessToken) {
      if (this.version === version) this.cached = null;
      throw new AppError('Failed to acquire Microsoft Graph access token (empty_token)', 502);
    }

    const expiresOn = result.expiresOn instanceof Date ? result.expiresOn : new Date(Date.now() + 50 * 60 * 1000);
    if (this.version === version) {
      this.cached = {
        accessToken: result.accessToken,
        expiresOn,
      };
    }
    return result.accessToken;
  }

  invalidate() {
    this.version += 1;
    this.cached = null;
    this.pending = null;
  }
}

let singleton = null;

function createConfidentialClient(config) {
  let msal;
  try {
    msal = require('@azure/msal-node');
  } catch (error) {
    throw new AppError('Microsoft Graph authentication library is not installed', 503);
  }

  return new msal.ConfidentialClientApplication({
    auth: {
      clientId: config.clientId,
      authority: config.authority,
      clientSecret: config.clientSecret,
    },
  });
}

function getMsGraphAuthService() {
  if (!singleton) {
    const config = getGraphConfig();
    singleton = new MsGraphAuthService({
      client: createConfidentialClient(config),
      scope: config.scope,
    });
  }
  return singleton;
}

function resetMsGraphAuthService() {
  singleton = null;
}

module.exports = {
  TOKEN_SKEW_MS,
  MsGraphAuthService,
  getMsGraphAuthService,
  resetMsGraphAuthService,
};
