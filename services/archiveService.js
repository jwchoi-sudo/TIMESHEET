const ArchiveRecord = require('../model/archiveRecord');
const AppError = require('../utils/AppError');
const { getUtcCalendarDaysAfterReport: utcDaysAfterReport } = require('../utils/archiveDates');

class ArchiveService {
  /**
   * 60-day rule on UTC calendar dates so archive time late US evening
   * (next UTC day) does not false-flag overdue vs reportDate stored as UTC midnight.
   */
  getComplianceStatus(reportDate, serverTimestamp) {
    const due = new Date(
      Date.UTC(
        reportDate.getUTCFullYear(),
        reportDate.getUTCMonth(),
        reportDate.getUTCDate() + 60,
      ),
    );
    const archivedDay = new Date(
      Date.UTC(
        serverTimestamp.getUTCFullYear(),
        serverTimestamp.getUTCMonth(),
        serverTimestamp.getUTCDate(),
      ),
    );
    return archivedDay <= due ? 'within_deadline' : 'overdue';
  }

  getUtcCalendarDaysAfterReport(reportDate, serverTimestamp) {
    return utcDaysAfterReport(reportDate, serverTimestamp);
  }

  async createRecord(payload, serverTimestamp = new Date()) {
    const existing = await ArchiveRecord.findOne({
      clientCode: payload.clientCode,
      projectCode: payload.projectCode,
      settlementDate: payload.settlementDate,
    });
    if (existing) {
      throw new AppError('Settlement date already exists for selected client/project', 409);
    }

    const normalizedHash = payload.hash.toUpperCase();
    const complianceStatus = this.getComplianceStatus(payload.reportDate, serverTimestamp);

    return ArchiveRecord.create({
      engCode: payload.engCode,
      clientCode: payload.clientCode,
      projectCode: payload.projectCode,
      settlementDate: payload.settlementDate,
      hash: normalizedHash,
      filePath: payload.filePath,
      reportDate: payload.reportDate,
      serverTimestamp,
      complianceStatus,
    });
  }

  async verifyRecord(engCode, hash) {
    const record = await ArchiveRecord.findOne({ engCode }).sort({ serverTimestamp: -1 });
    if (!record) {
      throw new AppError('Archive record not found', 404);
    }

    const status = record.hash === hash.toUpperCase() ? 'authentic' : 'compromised';
    return { status, record };
  }

  async getRecentRecords(limit = 30) {
    return ArchiveRecord.find({}).sort({ serverTimestamp: -1 }).limit(limit);
  }
}

module.exports = new ArchiveService();
