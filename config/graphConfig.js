/**
 * Microsoft Graph / SharePoint 설정.
 * 앱 부팅에는 필요하지 않으며, SharePoint API를 호출할 때 검증합니다.
 */

const AppError = require('../utils/AppError');

const REQUIRED_ENV_VARS = ['TENANT_ID', 'CLIENT_ID', 'CLIENT_SECRET', 'SHAREPOINT_SITE_ID'];

const GRAPH_SCOPE = 'https://graph.microsoft.com/.default';
const GRAPH_BASE_URL = 'https://graph.microsoft.com/v1.0';

function readEnv(name) {
  const value = process.env[name];
  if (typeof value !== 'string') return '';
  return value.trim();
}

/**
 * Client Credentials 흐름에 필요한 설정을 반환합니다.
 * 값이 없으면 앱을 종료하지 않고 503 AppError를 던집니다.
 * @returns {{
 *   tenantId: string,
 *   clientId: string,
 *   clientSecret: string,
 *   siteId: string,
 *   authority: string,
 *   scope: string,
 *   graphBaseUrl: string
 * }}
 */
function getGraphConfig() {
  const missing = REQUIRED_ENV_VARS.filter((name) => !readEnv(name));
  if (missing.length > 0) {
    throw new AppError(`Microsoft Graph is not configured. Missing: ${missing.join(', ')}`, 503);
  }

  const tenantId = readEnv('TENANT_ID');
  const clientId = readEnv('CLIENT_ID');
  const siteId = readEnv('SHAREPOINT_SITE_ID');

  if (!/^[A-Za-z0-9.-]{1,128}$/.test(tenantId)) {
    throw new AppError('Invalid TENANT_ID', 503);
  }
  if (!/^[A-Za-z0-9-]{1,128}$/.test(clientId)) {
    throw new AppError('Invalid CLIENT_ID', 503);
  }
  if (/[\s\\]/.test(siteId) || siteId.includes('..')) {
    throw new AppError('Invalid SHAREPOINT_SITE_ID', 503);
  }

  return {
    tenantId,
    clientId,
    clientSecret: readEnv('CLIENT_SECRET'),
    siteId,
    authority: `https://login.microsoftonline.com/${tenantId}`,
    scope: GRAPH_SCOPE,
    graphBaseUrl: GRAPH_BASE_URL,
  };
}

module.exports = {
  REQUIRED_ENV_VARS,
  GRAPH_SCOPE,
  GRAPH_BASE_URL,
  getGraphConfig,
};
