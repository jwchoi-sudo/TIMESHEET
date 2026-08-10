/**
 * 전체 DB 데이터를 Excel(.xlsx)로 추출
 * 사용법: node scripts/exportAllToExcel.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const path = require('path');
const dns = require('dns');
const fs = require('fs');
const { buildAllDataWorkbook } = require('../services/exportService');

dns.setServers(['8.8.8.8', '1.1.1.1']);

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/timesheet-dev';

async function run() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGODB_URI);
  console.log('Connected.');

  const { buffer, filename, counts } = await buildAllDataWorkbook();
  const outDir = path.join(__dirname, '..', 'data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, filename);
  fs.writeFileSync(outPath, buffer);

  console.log('\nExport complete:');
  for (const [name, count] of Object.entries(counts)) {
    console.log(`  ${name}: ${count} rows`);
  }
  console.log(`\nFile: ${outPath}`);

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('Export failed:', err);
  try {
    await mongoose.disconnect();
  } catch (_) {
    /* ignore */
  }
  process.exit(1);
});
