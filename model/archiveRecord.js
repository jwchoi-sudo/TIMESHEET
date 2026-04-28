const mongoose = require('mongoose');

const archiveRecordSchema = new mongoose.Schema(
  {
    engCode: {
      type: String,
      required: true,
      trim: true,
    },
    clientCode: {
      type: String,
      required: true,
      trim: true,
    },
    projectCode: {
      type: String,
      required: true,
      trim: true,
    },
    settlementDate: {
      type: Date,
      required: true,
    },
    hash: {
      type: String,
      required: true,
      uppercase: true,
      match: /^[A-F0-9]{64}$/,
    },
    filePath: {
      type: String,
      required: true,
      trim: true,
    },
    reportDate: {
      type: Date,
      required: true,
    },
    serverTimestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
    complianceStatus: {
      type: String,
      required: true,
      enum: ['within_deadline', 'overdue'],
    },
  },
  { timestamps: true },
);

archiveRecordSchema.index({ engCode: 1, serverTimestamp: -1 });
archiveRecordSchema.index({ hash: 1 });
archiveRecordSchema.index({ clientCode: 1, projectCode: 1, settlementDate: 1 }, { unique: true });

const ArchiveRecord = mongoose.model('ArchiveRecord', archiveRecordSchema);

module.exports = ArchiveRecord;
