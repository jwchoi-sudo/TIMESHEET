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

// 인덱스 추가 - 쿼리 성능 최적화
// 1. timesheetDate 인덱스 (가장 자주 정렬/필터링되는 필드)
timesheetSchema.index({ timesheetDate: -1 });

// 2. employeeCode 인덱스 (필터링 및 정렬에 사용)
timesheetSchema.index({ employeeCode: 1 });

// 3. clientCode 인덱스 (필터링에 사용)
timesheetSchema.index({ clientCode: 1 });

// 4. 복합 인덱스: timesheetDate + employeeCode (가장 자주 사용되는 조합)
timesheetSchema.index({ timesheetDate: -1, employeeCode: 1 });

// 5. 복합 인덱스: employeeCode + clientCode (특정 직원의 특정 고객 작업 조회)
timesheetSchema.index({ employeeCode: 1, clientCode: 1 });

// 6. hoursWorked 인덱스 (필터링: hoursWorked !== 0)
timesheetSchema.index({ hoursWorked: 1 });

// 7. 복합 인덱스: timesheetDate + hoursWorked (정렬 및 필터링 조합)
timesheetSchema.index({ timesheetDate: -1, hoursWorked: 1 });

// 8. createdAt 인덱스 (최근 생성된 항목 조회)
timesheetSchema.index({ createdAt: -1 });
  
const Timesheet = mongoose.model('Timesheet', timesheetSchema);

module.exports = Timesheet;
