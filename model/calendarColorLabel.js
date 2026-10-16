const mongoose = require('mongoose');

const calendarColorLabelSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  label: {
    type: String,
    trim: true,
    default: '',
  },
  employeeCode: {
    type: String,
    trim: true,
    uppercase: true,
    default: '',
  },
});

module.exports = mongoose.model('CalendarColorLabel', calendarColorLabelSchema);
