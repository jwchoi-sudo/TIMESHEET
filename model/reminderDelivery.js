const mongoose = require('mongoose');

const reminderDeliverySchema = new mongoose.Schema({
  date: { type: String, required: true },
  slot: { type: String, required: true, enum: ['1630', '1640', '1650', '1700'] },
  employeeCode: { type: String, required: true },
  status: { type: String, required: true, enum: ['sending', 'sent', 'failed'] },
  error: { type: String },
}, { timestamps: true });

reminderDeliverySchema.index({ date: 1, slot: 1, employeeCode: 1 }, { unique: true });

module.exports = mongoose.models.ReminderDelivery
  || mongoose.model('ReminderDelivery', reminderDeliverySchema);
