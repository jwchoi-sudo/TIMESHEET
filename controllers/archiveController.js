const archiveService = require('../services/archiveService');
const AppError = require('../utils/AppError');
const { getUtcCalendarDaysAfterReport } = require('../utils/archiveDates');

function enrichArchiveRecordForApi(record) {
  if (!record) return record;
  const plain = typeof record.toObject === 'function' ? record.toObject() : { ...record };
  const daysAfterReportDate = getUtcCalendarDaysAfterReport(plain.reportDate, plain.serverTimestamp);
  return { ...plain, daysAfterReportDate };
}

class ArchiveController {
  async createRecord(req, res, next) {
    try {
      const { clientCode, projectCode, settlementDate, hash, filePath, reportDate } = req.body;
      if (!clientCode || !projectCode || !settlementDate || !hash || !filePath || !reportDate) {
        throw new AppError(
          'clientCode, projectCode, settlementDate, hash, filePath, reportDate are required',
          400,
        );
      }
      const yearendCode = String(settlementDate).replace(/-/g, '');
      const engCode = `${clientCode}-${projectCode}-${yearendCode}`;

      const record = await archiveService.createRecord({
        engCode,
        clientCode,
        projectCode,
        settlementDate: new Date(settlementDate),
        hash,
        filePath,
        reportDate: new Date(reportDate),
      });

      const verification = await archiveService.verifyRecord(engCode, hash);

      res.status(201).json({
        ok: true,
        record: enrichArchiveRecordForApi(record),
        verification: {
          ...verification,
          record: enrichArchiveRecordForApi(verification.record),
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async verifyRecord(req, res, next) {
    try {
      const { engCode, hash } = req.body;
      if (!engCode || !hash) {
        throw new AppError('engCode and hash are required', 400);
      }

      const verification = await archiveService.verifyRecord(engCode, hash);
      res.json({
        ok: true,
        status: verification.status,
        record: enrichArchiveRecordForApi(verification.record),
      });
    } catch (error) {
      next(error);
    }
  }

  async getRecords(req, res, next) {
    try {
      const records = await archiveService.getRecentRecords();
      res.json({
        ok: true,
        records: records.map((r) => enrichArchiveRecordForApi(r)),
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new ArchiveController();
