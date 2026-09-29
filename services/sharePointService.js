/**
 * SharePoint 비즈니스 호출.
 * Graph 응답은 프론트에 필요한 필드만 추려서 반환합니다.
 *
 * @typedef {Object} SharePointSiteInfo
 * @property {string} id
 * @property {string|null} name
 * @property {string|null} displayName
 * @property {string|null} webUrl
 * @property {string|null} description
 *
 * @typedef {Object} SharePointListItemsResult
 * @property {Object[]} items
 * @property {string|null} nextLink
 *
 * @typedef {Object} SharePointDriveItem
 * @property {string} id
 * @property {string} name
 * @property {number|null} size
 * @property {string|null} webUrl
 * @property {boolean} isFolder
 * @property {string|null} lastModifiedDateTime
 * @property {string|null} mimeType
 *
 * @typedef {Object} SharePointDriveItemsResult
 * @property {SharePointDriveItem[]} items
 * @property {string|null} nextLink
 *
 * @typedef {Object} SharePointDownloadLink
 * @property {string} id
 * @property {string|null} name
 * @property {number|null} size
 * @property {string|null} webUrl
 * @property {string} downloadUrl
 */

const AppError = require('../utils/AppError');
const { getGraphConfig } = require('../config/graphConfig');
const { getMsGraphClient } = require('./msGraphClient');

const LIST_QUERY_ALIASES = {
  $select: '$select',
  $filter: '$filter',
  $top: '$top',
  $skip: '$skip',
  $orderby: '$orderby',
  $search: '$search',
  select: '$select',
  filter: '$filter',
  top: '$top',
  skip: '$skip',
  orderby: '$orderby',
  search: '$search',
};

function assertResourceId(value, name) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 512) {
    throw new AppError(`Invalid ${name}`, 400);
  }
  if (/[\s\\/]/.test(value) || value.includes('..')) {
    throw new AppError(`Invalid ${name}`, 400);
  }
}

function encodeFolderPath(folderPath) {
  if (folderPath == null || folderPath === '' || folderPath === '/') return '';
  const raw = String(folderPath).trim();
  if (raw.length > 1000) {
    throw new AppError('Invalid folderPath', 400);
  }
  const segments = raw.split('/').filter((segment) => segment.length > 0);
  if (segments.length === 0) return '';
  for (const segment of segments) {
    if (segment === '.' || segment === '..') {
      throw new AppError('Invalid folderPath', 400);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join('/');
}

function firstQueryValue(value) {
  if (Array.isArray(value)) return value[0];
  return value;
}

function buildListParams(queryParams = {}) {
  const params = { $expand: 'fields' };
  for (const [key, raw] of Object.entries(queryParams)) {
    const graphKey = LIST_QUERY_ALIASES[key];
    if (!graphKey) continue;
    const value = firstQueryValue(raw);
    if (value == null || value === '') continue;
    const text = String(value);
    if (graphKey === '$top' || graphKey === '$skip') {
      const number = Number(text);
      if (!Number.isInteger(number) || number < 0) {
        throw new AppError(`Invalid ${graphKey}`, 400);
      }
      if (graphKey === '$top' && number > 200) {
        throw new AppError('$top cannot exceed 200', 400);
      }
      params[graphKey] = number;
      continue;
    }
    if (text.length > 2000) {
      throw new AppError(`Invalid ${graphKey}`, 400);
    }
    params[graphKey] = text;
  }
  return params;
}

function mapDriveItem(item) {
  return {
    id: item.id,
    name: item.name,
    size: item.size == null ? null : item.size,
    webUrl: item.webUrl || null,
    isFolder: Boolean(item.folder),
    lastModifiedDateTime: item.lastModifiedDateTime || null,
    mimeType: item.file && item.file.mimeType ? item.file.mimeType : null,
  };
}

class SharePointService {
  /**
   * @param {{ graphClient: { get: Function }, siteId: string }} options
   */
  constructor({ graphClient, siteId }) {
    if (!graphClient) throw new Error('graphClient is required');
    assertResourceId(siteId, 'SHAREPOINT_SITE_ID');
    this.graphClient = graphClient;
    this.siteId = siteId;
  }

  /**
   * @returns {Promise<SharePointSiteInfo>}
   */
  async getSiteInfo() {
    const site = await this.graphClient.get(`/sites/${encodeURIComponent(this.siteId)}`);
    return {
      id: site.id,
      name: site.name || null,
      displayName: site.displayName || null,
      webUrl: site.webUrl || null,
      description: site.description || null,
    };
  }

  /**
   * @param {string} listId
   * @param {Object} [queryParams]
   * @returns {Promise<SharePointListItemsResult>}
   */
  async getListItems(listId, queryParams = {}) {
    assertResourceId(listId, 'listId');
    const data = await this.graphClient.get(
      `/sites/${encodeURIComponent(this.siteId)}/lists/${encodeURIComponent(listId)}/items`,
      buildListParams(queryParams),
    );
    return {
      items: Array.isArray(data.value) ? data.value : [],
      nextLink: data['@odata.nextLink'] || null,
    };
  }

  /**
   * @param {string} driveId
   * @param {string} [folderPath]
   * @returns {Promise<SharePointDriveItemsResult>}
   */
  async getDriveFiles(driveId, folderPath) {
    assertResourceId(driveId, 'driveId');
    const encodedPath = encodeFolderPath(folderPath);
    const path = encodedPath
      ? `/drives/${encodeURIComponent(driveId)}/root:/${encodedPath}:/children`
      : `/drives/${encodeURIComponent(driveId)}/root/children`;
    const data = await this.graphClient.get(path, {
      $select: 'id,name,size,webUrl,folder,file,lastModifiedDateTime',
    });
    return {
      items: Array.isArray(data.value) ? data.value.map(mapDriveItem) : [],
      nextLink: data['@odata.nextLink'] || null,
    };
  }

  /**
   * @param {string} driveId
   * @param {string} itemId
   * @returns {Promise<SharePointDownloadLink>}
   */
  async getFileDownloadUrl(driveId, itemId) {
    assertResourceId(driveId, 'driveId');
    assertResourceId(itemId, 'itemId');
    const item = await this.graphClient.get(
      `/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}`,
    );
    const downloadUrl = item['@microsoft.graph.downloadUrl'];
    if (!downloadUrl) {
      throw new AppError('Item does not have a download URL', 404);
    }
    return {
      id: item.id,
      name: item.name || null,
      size: item.size == null ? null : item.size,
      webUrl: item.webUrl || null,
      downloadUrl,
    };
  }
}

let singleton = null;

function getSharePointService() {
  if (!singleton) {
    const config = getGraphConfig();
    singleton = new SharePointService({
      graphClient: getMsGraphClient(),
      siteId: config.siteId,
    });
  }
  return singleton;
}

function resetSharePointService() {
  singleton = null;
}

module.exports = {
  SharePointService,
  buildListParams,
  encodeFolderPath,
  getSharePointService,
  resetSharePointService,
};
