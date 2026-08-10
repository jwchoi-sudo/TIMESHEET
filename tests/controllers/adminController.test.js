const adminController = require('../../controllers/adminController');
const exportService = require('../../services/exportService');

jest.mock('../../services/exportService');

describe('AdminController exportAllData', () => {
  let req;
  let res;

  beforeEach(() => {
    req = { flash: jest.fn() };
    res = {
      setHeader: jest.fn(),
      send: jest.fn(),
      redirect: jest.fn(),
    };
    jest.clearAllMocks();
  });

  it('downloads the complete workbook as an xlsx attachment', async () => {
    const buffer = Buffer.from('xlsx');
    exportService.buildAllDataWorkbook.mockResolvedValue({
      buffer,
      filename: 'all-data-export_2026-08-10_102200.xlsx',
      counts: {},
    });

    await adminController.exportAllData(req, res, jest.fn());

    expect(exportService.buildAllDataWorkbook).toHaveBeenCalledTimes(1);
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(res.setHeader).toHaveBeenCalledWith(
      'Content-Disposition',
      'attachment; filename="all-data-export_2026-08-10_102200.xlsx"',
    );
    expect(res.send).toHaveBeenCalledWith(buffer);
  });

  it('flashes an error and returns to monitoring when workbook creation fails', async () => {
    exportService.buildAllDataWorkbook.mockRejectedValue(new Error('export failed'));

    await adminController.exportAllData(req, res, jest.fn());

    expect(req.flash).toHaveBeenCalledWith('error', 'Failed to export data');
    expect(res.redirect).toHaveBeenCalledWith('/admin/monitoring');
  });
});
