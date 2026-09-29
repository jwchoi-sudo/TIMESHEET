const AppError = require('../../utils/AppError');
const { SharePointService } = require('../../services/sharePointService');

const SITE_ID = 'contoso.sharepoint.com,aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee,ffffffff-1111-2222-3333-444444444444';

function serviceWith(get) {
  return new SharePointService({
    graphClient: { get },
    siteId: SITE_ID,
  });
}

describe('SharePointService', () => {
  it('loads site info for the configured site id', async () => {
    const get = jest.fn().mockResolvedValue({
      id: SITE_ID,
      displayName: 'Engagements',
      webUrl: 'https://contoso.sharepoint.com/sites/engagements',
    });
    const service = serviceWith(get);

    await expect(service.getSiteInfo()).resolves.toEqual({
      id: SITE_ID,
      name: null,
      displayName: 'Engagements',
      webUrl: 'https://contoso.sharepoint.com/sites/engagements',
      description: null,
    });
    expect(get).toHaveBeenCalledWith(`/sites/${encodeURIComponent(SITE_ID)}`);
  });

  it('expands list fields and keeps an allow-listed query', async () => {
    const get = jest.fn().mockResolvedValue({
      value: [{ id: '1', fields: { Title: 'A' } }],
      '@odata.nextLink': 'https://graph.microsoft.com/v1.0/next',
    });
    const service = serviceWith(get);

    const result = await service.getListItems('list-1', { top: '25', filter: "fields/Title eq 'A'", ignored: 'nope' });

    expect(result.items).toHaveLength(1);
    expect(result.nextLink).toBe('https://graph.microsoft.com/v1.0/next');
    expect(get).toHaveBeenCalledWith(`/sites/${encodeURIComponent(SITE_ID)}/lists/list-1/items`, {
      $expand: 'fields',
      $top: 25,
      $filter: "fields/Title eq 'A'",
    });
  });

  it('lists a folder by encoded path and maps files and folders', async () => {
    const get = jest.fn().mockResolvedValue({
      value: [
        { id: 'folder', name: '2026', folder: { childCount: 1 } },
        { id: 'file', name: 'memo.pdf', size: 12, file: { mimeType: 'application/pdf' } },
      ],
    });
    const service = serviceWith(get);

    const result = await service.getDriveFiles('b!drive', 'Clients/Q1 Reports');

    expect(result.items).toEqual([
      {
        id: 'folder',
        name: '2026',
        size: null,
        webUrl: null,
        isFolder: true,
        lastModifiedDateTime: null,
        mimeType: null,
      },
      {
        id: 'file',
        name: 'memo.pdf',
        size: 12,
        webUrl: null,
        isFolder: false,
        lastModifiedDateTime: null,
        mimeType: 'application/pdf',
      },
    ]);
    expect(get.mock.calls[0][0]).toBe('/drives/b!drive/root:/Clients/Q1%20Reports:/children');
  });

  it('rejects a parent-directory folder path', async () => {
    const get = jest.fn();
    const service = serviceWith(get);

    await expect(service.getDriveFiles('b!drive', 'Clients/../secret')).rejects.toBeInstanceOf(AppError);
    expect(get).not.toHaveBeenCalled();
  });

  it('returns the preauthenticated download URL', async () => {
    const get = jest.fn().mockResolvedValue({
      id: 'item-1',
      name: 'memo.pdf',
      size: 12,
      '@microsoft.graph.downloadUrl': 'https://download.example/memo',
    });
    const service = serviceWith(get);

    await expect(service.getFileDownloadUrl('b!drive', 'item-1')).resolves.toEqual({
      id: 'item-1',
      name: 'memo.pdf',
      size: 12,
      webUrl: null,
      downloadUrl: 'https://download.example/memo',
    });
  });

  it('returns 404 when the item has no download URL', async () => {
    const service = serviceWith(jest.fn().mockResolvedValue({ id: 'folder-1', name: 'Clients', folder: {} }));

    await expect(service.getFileDownloadUrl('b!drive', 'folder-1')).rejects.toMatchObject({
      statusCode: 404,
      message: 'Item does not have a download URL',
    });
  });
});
