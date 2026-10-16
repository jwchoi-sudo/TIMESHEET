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
});

module.exports = mongoose.model('CalendarColorLabel', calendarColorLabelSchema);
