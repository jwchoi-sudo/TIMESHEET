const mongoose = require('mongoose');

const changeLogSchema = new mongoose.Schema({
  documentId: { type: mongoose.Schema.Types.ObjectId, required: true },
  changes: { type: Object, required: true },
  timestamp: { type: Date, default: Date.now },
});

// 인덱스 추가 - 쿼리 성능 최적화
// 1. documentId 인덱스 (특정 문서의 변경 이력 조회)
changeLogSchema.index({ documentId: 1 });

// 2. timestamp 인덱스 (시간순 정렬 및 필터링)
changeLogSchema.index({ timestamp: -1 });

// 3. 복합 인덱스: documentId + timestamp (특정 문서의 시간순 변경 이력 조회)
changeLogSchema.index({ documentId: 1, timestamp: -1 });

const ChangeLog = mongoose.model('ChangeLog', changeLogSchema);

module.exports = ChangeLog;
