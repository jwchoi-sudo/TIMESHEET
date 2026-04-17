const mongoose = require('mongoose');

const sourceFileSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true, trim: true },
    storedPath: { type: String, required: true, trim: true },
    size: { type: Number, required: true, min: 0 },
    hash: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const resultSummarySchema = new mongoose.Schema(
  {
    rowCount: { type: Number, default: 0, min: 0 },
    companyCount: { type: Number, default: 0, min: 0 },
    yearMonthRange: {
      start: { type: String, trim: true },
      end: { type: String, trim: true },
    },
  },
  { _id: false }
);

const adpImportJobSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['queued', 'running', 'succeeded', 'failed'],
      required: true,
      default: 'queued',
    },
    requestedBy: { type: String, required: true, trim: true },
    sourceFiles: {
      type: [sourceFileSchema],
      default: [],
    },
    startedAt: Date,
    finishedAt: Date,
    durationMs: { type: Number, min: 0 },
    errorCode: { type: String, trim: true },
    errorMessage: { type: String, trim: true },
    stderrSnippet: { type: String, trim: true },
    resultSummary: {
      type: resultSummarySchema,
      default: () => ({ rowCount: 0, companyCount: 0 }),
    },
  },
  {
    timestamps: true,
  }
);

adpImportJobSchema.index({ status: 1, createdAt: -1 });
adpImportJobSchema.index({ requestedBy: 1, createdAt: -1 });

const AdpImportJob = mongoose.model('AdpImportJob', adpImportJobSchema);

module.exports = AdpImportJob;
