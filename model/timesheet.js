const mongoose = require('mongoose');

// Define the Timesheet schema
const timesheetSchema = new mongoose.Schema({
    entryDate: Date,
    editDate: Date,
    employeeCode: {
      type: String,
      required: true,
      validate: {
        validator: function(value) {
          // Add your custom validation logic here
          return value !== 'CODE';
        },
        message: 'Employee Code cannot be the default value.',
      },
    },
    clientCode:  {
      type: String,
      required: true,
      validate: {
        validator: function(value) {
          // Add your custom validation logic here
          return value !== 'ALIAS';
        },
        message: 'Client Alias cannot be the default value.',
      },
    },
    projectCode: String,
    activityCode: String,
    timesheetDate: Date,
    hoursWorked: {
      type: Number,
      required: true,
      validate: {
        validator: function(value) {
          // Add your custom validation logic here
          console.log(value);
          return value !== 0;
        },
        message: 'hoursWorked cannot be below or equal to zero',
      },
    },
    notes: String,
  },{
    timestamps: true // Add createdAt and updatedAt fields
  });
  
const Timesheet = mongoose.model('Timesheet', timesheetSchema);

module.exports = Timesheet;
