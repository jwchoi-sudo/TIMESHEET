const mongoose = require('mongoose');

const changeLogSchema = new mongoose.Schema({
  documentId: { type: mongoose.Schema.Types.ObjectId, required: true },
  changes: { type: Object, required: true },
  timestamp: { type: Date, default: Date.now },
});

const ChangeLog = mongoose.model('ChangeLog', changeLogSchema);

module.exports = ChangeLog;
