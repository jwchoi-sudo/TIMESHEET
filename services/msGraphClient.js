/**
 * Microsoft Graph HTTP 클라이언트.
 * Bearer 토큰 주입, 401 재발급 1회, 429/5xx 재시도를 담당합니다.
 */

const AppError = require('../utils/AppError');
const logger = require('../config/logger');
const { getGraphConfig } = require('../config/graphConfig');
const { getMsGraphAuthService } = require('./msGraphAuthService');

const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_TIMEOUT_MS = 30000;

function defaultSleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function graphErrorBody(error) {
  const body = error && error.response && error.response.data;
  const graphError = body && body.error;
  if (!graphError || typeof graphError !== 'object') {
    return { code: null, message: null };
  }
  const message = typeof graphError.message === 'string' ? graphError.message.slice(0, 300) : null;
  const code = typeof graphError.code === 'string' ? graphError.code.slice(0, 80) : null;
  return { code, message };
}

function isRetryableStatus(status) {
  return !status || status === 408 || status === 429 || status >= 500;
}

function retryDelayMs(error, attempt) {
  const header = error && error.response && error.response.headers && error.response.headers['retry-after'];
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 10000);
  }
  return Math.min(200 * 2 ** (attempt - 1), 5000);
}

function toGraphError(error) {
  const status = error && error.response && error.response.status;
  const { code, message } = graphErrorBody(error);

  if (status === 401) {
    return new AppError(message || 'Microsoft Graph authentication failed', 502);
  }
  if (status === 403) {
    return new AppError(message || 'Microsoft Graph denied the request', 403);
  }
  if (status === 404) {
    return new AppError(message || 'SharePoint resource was not found', 404);
  }
  if (status === 400) {
    return new AppError(message || 'Microsoft Graph rejected the request', 400);
  }
  if (status === 429) {
    return new AppError('Microsoft Graph rate limit exceeded', 429);
  }
  const detail = code ? ` (${code})` : '';
  return new AppError(`Microsoft Graph request failed${detail}`, 502);
}

class MsGraphClient {
  /**
   * @param {{
   *   authService: { getAccessToken: Function },
   *   http: { request: Function },
   *   baseUrl?: string,
   *   logger?: { warn: Function, error: Function },
   *   sleep?: (ms: number) => Promise<void>,
   *   maxAttempts?: number,
   *   timeoutMs?: number
   * }} options
   */
  constructor({
    authService,
    http,
    baseUrl = 'https://graph.microsoft.com/v1.0',
    logger: log = logger,
    sleep = defaultSleep,
    maxAttempts = DEFAULT_MAX_ATTEMPTS,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  }) {
    if (!authService) throw new Error('authService is required');
    if (!http) throw new Error('http client is required');
    this.authService = authService;
    this.http = http;
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.logger = log;
    this.sleep = sleep;
    this.maxAttempts = maxAttempts;
    this.timeoutMs = timeoutMs;
  }

  assertRelativePath(path) {
    if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) {
      throw new AppError('Invalid Microsoft Graph path', 500);
    }
  }

  /**
   * @param {{ method?: string, path: string, params?: Object }} request
   * @returns {Promise<any>}
   */
  async request({ method = 'GET', path, params } = {}) {
    this.assertRelativePath(path);
    let authRetried = false;
    let attempt = 0;

    for (;;) {
      try {
        const token = await this.authService.getAccessToken({ forceRefresh: authRetried });
        const response = await this.http.request({
          method,
          baseURL: this.baseUrl,
          url: path,
          params,
          timeout: this.timeoutMs,
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: 'application/json',
          },
        });
        return response.data;
      } catch (error) {
        if (error instanceof AppError) throw error;

        const status = error && error.response && error.response.status;
        const { code } = graphErrorBody(error);
        this.logger.warn('Microsoft Graph request failed', { path, status: status || null, code, attempt });

        if (status === 401 && !authRetried) {
          authRetried = true;
          continue;
        }

        attempt += 1;
        if (!isRetryableStatus(status) || attempt >= this.maxAttempts) {
          throw toGraphError(error);
        }
        await this.sleep(retryDelayMs(error, attempt));
      }
    }
  }

  get(path, params) {
    return this.request({ method: 'GET', path, params });
  }
}

let singleton = null;

function getMsGraphClient() {
  if (!singleton) {
    let axios;
    try {
      axios = require('axios');
    } catch (error) {
      throw new AppError('HTTP client for Microsoft Graph is not installed', 503);
    }
    const config = getGraphConfig();
    singleton = new MsGraphClient({
      authService: getMsGraphAuthService(),
      http: axios,
      baseUrl: config.graphBaseUrl,
    });
  }
  return singleton;
}

function resetMsGraphClient() {
  singleton = null;
}

module.exports = {
  DEFAULT_MAX_ATTEMPTS,
  MsGraphClient,
  retryDelayMs,
  toGraphError,
  getMsGraphClient,
  resetMsGraphClient,
};
