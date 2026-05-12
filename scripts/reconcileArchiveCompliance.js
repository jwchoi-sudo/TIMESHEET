/**
 * 기존 Archive 레코드의 complianceStatus만 현재 정책(UTC 달력일 60일)으로 재계산합니다.
 * hash, filePath, reportDate, serverTimestamp, settlementDate, engCode 등 입증 필드는 변경하지 않습니다.
 *
 * 사용법:
 *   node scripts/reconcileArchiveCompliance.js --dry-run   # 변경 없이 대상만 로그
 *   node scripts/reconcileArchiveCompliance.js             # DB 반영
 *
 * 환경: MONGODB_URI (.env)
 */

require('dotenv').config();
const mongoose = require('mongoose');
const ArchiveRecord = require('../model/archiveRecord');
const archiveService = require('../services/archiveService');
const logger = require('../config/logger');

const MONGODB_URI = process.env.MONGODB_URI;
const dryRun = process.argv.includes('--dry-run');

async function main() {
  if (!MONGODB_URI) {
    logger.error('MONGODB_URI is required');
    process.exitCode = 1;
    return;
  }

  await mongoose.connect(MONGODB_URI);
  const collName = ArchiveRecord.collection.collectionName;

  let examined = 0;
  let unchanged = 0;
  let changed = 0;

  const cursor = ArchiveRecord.find({}).select('engCode reportDate serverTimestamp complianceStatus').cursor();

  for await (const doc of cursor) {
    examined += 1;
    const next = archiveService.getComplianceStatus(doc.reportDate, doc.serverTimestamp);
    if (next === doc.complianceStatus) {
      unchanged += 1;
      continue;
    }

    logger.info(
      `${dryRun ? '[dry-run] ' : ''}engCode=${doc.engCode} complianceStatus: ${doc.complianceStatus} -> ${next}`,
    );

    if (!dryRun) {
      await mongoose.connection.db.collection(collName).updateOne(
        { _id: doc._id },
        { $set: { complianceStatus: next } },
      );
    }
    changed += 1;
  }

  await mongoose.connection.close();

  logger.info(
    `reconcileArchiveCompliance: examined=${examined} unchanged=${unchanged} ${dryRun ? 'would_change=' : 'changed='}${changed}`,
  );
}

main().catch((err) => {
  logger.error(err);
  process.exitCode = 1;
});
