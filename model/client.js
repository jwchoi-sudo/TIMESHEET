const mongoose = require('mongoose');

/**
 * Client 모델 스키마
 * 고객 정보를 관리하는 MongoDB 모델
 */
const clientSchema = new mongoose.Schema({
  clientAlias: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    uppercase: true,
    index: true,
  },
  clientName: {
    type: String,
    required: true,
    trim: true,
  },
  status: {
    type: String,
    enum: ['active', 'inactive'],
    default: 'active',
    index: true,
  },
}, {
  timestamps: true, // createdAt, updatedAt 자동 생성
});

// 인덱스 추가
clientSchema.index({ clientAlias: 1, status: 1 });
clientSchema.index({ status: 1, createdAt: -1 });

const Client = mongoose.model('Client', clientSchema);

module.exports = Client;
