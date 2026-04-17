const mongoose = require('mongoose');

const adpMonthlyRowSchema = new mongoose.Schema(
  {
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'AdpImportJob',
      index: true,
    },
    adviceOfDebitNumber: { type: String, trim: true },
    adviceOfDebitDate: Date,
    sourceFile: { type: String, trim: true },
    yearMonth: { type: String, required: true, trim: true },
    companyCode: { type: String, required: true, trim: true },
    companyName: { type: String, trim: true },
    quantitySum: { type: Number, default: 0 },
    amountSum: { type: Number, default: 0 },
    parseNotes: { type: String, trim: true },
  },
  {
    timestamps: true,
  }
);

adpMonthlyRowSchema.index({ jobId: 1, companyCode: 1, yearMonth: 1 });
adpMonthlyRowSchema.index({ jobId: 1, yearMonth: 1 });

const AdpMonthlyRow = mongoose.model('AdpMonthlyRow', adpMonthlyRowSchema);

module.exports = AdpMonthlyRow;
