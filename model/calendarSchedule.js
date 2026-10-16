const mongoose = require('mongoose');

const calendarScheduleSchema = new mongoose.Schema({
  clientAlias: {
    type: String,
    trim: true,
    uppercase: true,
    default: '',
  },
  projectCode: {
    type: String,
    trim: true,
    default: '',
  },
  work: {
    type: String,
    trim: true,
    default: '',
  },
  employees: {
    type: [String],
    default: [],
  },
  inCharge: {
    type: String,
    trim: true,
    uppercase: true,
    default: '',
  },
  dates: {
    type: [String],
    required: true,
  },
  color: {
    type: String,
    required: true,
    default: 'basil',
  },
  status: {
    type: String,
    enum: ['staged', 'changed', 'calendar'],
    default: 'staged',
    index: true,
  },
  googleEventIds: {
    type: [String],
    default: [],
  },
  rawSummary: {
    type: String,
    default: '',
  },
}, {
  timestamps: true,
});

module.exports = mongoose.model('CalendarSchedule', calendarScheduleSchema);
