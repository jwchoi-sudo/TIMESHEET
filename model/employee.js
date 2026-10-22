const mongoose = require('mongoose');

/**
 * Employee 모델 스키마
 * 직원 정보를 관리하는 MongoDB 모델
 */
const employeeSchema = new mongoose.Schema({
  employeeCode: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
    index: true,
  },
  employeeName: {
    type: String,
    required: true,
    trim: true,
  },
  teamsUpn: {
    type: String,
    trim: true,
    lowercase: true,
  },
  rank: {
    type: Number,
    enum: [1, 2, 3, 4, 5, 6, 7],
    index: true,
  },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active',
    index: true,
  },
  deactivatedAt: {
    type: Date,
    default: null,
  },
}, {
  timestamps: true, // createdAt, updatedAt 자동 생성
});

// 인덱스 추가
employeeSchema.index({ employeeCode: 1, status: 1 });
employeeSchema.index({ status: 1, createdAt: -1 });

const Employee = mongoose.model('Employee', employeeSchema);

module.exports = Employee;
