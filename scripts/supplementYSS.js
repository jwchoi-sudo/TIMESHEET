/**
 * YSS 타임시트 보완 스크립트
 *
 * 규칙:
 * 1. 특정 기간(2025-11, 2025-12, 2026-01, 2026-02/23일까지, 2026-04-11~2026-07-31): JWC/WHJ Audit 중 큰 값으로 YSS 입력
 * 2. 같은 기간: 월~금 일별 8h, 주 40h 부족분을 CKP|000|600으로 채움
 * 3. 주는 일~토(월요일 시작), 월~금 8h/40h 목표
 * 4. 그 외 기간: 8h/40h 미달분만 CKP|000|600으로 채움
 */

const mongoose = require('mongoose');
const moment = require('moment-timezone');
const fs = require('fs');
const path = require('path');
const dns = require('dns');
const Timesheet = require('../model/timesheet');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// Atlas SRV lookup can fail on some local DNS resolvers
dns.setServers(['8.8.8.8', '1.1.1.1']);

// 설정
const YSS_CODE = '006';
const JWC_CODE = '002';
const WHJ_CODE = '005';
const AUDIT_PROJECT_CODES = ['100', '101', '104'];
const AUDIT_ACTIVITY_CODE = '010';
const FILLER_CLIENT = 'CKP';
const FILLER_PROJECT = '000';
const FILLER_ACTIVITY = '600';

// 특정 기간 정의
const SPECIAL_PERIODS = [
  { start: '2025-11-01', end: '2025-11-30' },
  { start: '2025-12-01', end: '2025-12-31' },
  { start: '2026-01-01', end: '2026-01-31' },
  { start: '2026-02-01', end: '2026-02-23' },
  { start: '2026-04-11', end: '2026-07-31' },
];

const NEW_PERIOD_START = '2026-04-11';
const NEW_PERIOD_END = '2026-07-31';

function isInNewPeriod(dateStr) {
  return dateStr >= NEW_PERIOD_START && dateStr <= NEW_PERIOD_END;
}

function recordDateStr(record) {
  return moment(record.timesheetDate).tz('America/Chicago').format('YYYY-MM-DD');
}

function sumHours(records) {
  return records.reduce((sum, r) => sum + r.hoursWorked, 0);
}

function writeSupplementPlan(rule1Records, rule2Records, rule4Records) {
  const outPath = path.join(__dirname, '..', 'docs', 'archive', 'analysis', 'yss', '2026-07-31-supplement-plan.md');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const filterNewPeriod = (r) => isInNewPeriod(recordDateStr(r));
  const r1 = rule1Records.filter(filterNewPeriod);
  const r2 = rule2Records.filter(filterNewPeriod);
  const r4 = rule4Records.filter(filterNewPeriod);

  const timestamp = moment.tz('America/Chicago').format('YYYY-MM-DD HH:mm:ss z');
  const rows = [];

  for (const r of r1) {
    rows.push({
      date: recordDateStr(r),
      rule: 1,
      client: r.clientCode,
      project: r.projectCode,
      activity: r.activityCode,
      hours: r.hoursWorked,
      source: 'JWC/WHJ Audit',
    });
  }
  for (const r of r2) {
    rows.push({
      date: recordDateStr(r),
      rule: 2,
      client: r.clientCode,
      project: r.projectCode,
      activity: r.activityCode,
      hours: r.hoursWorked,
      source: 'CKP filler',
    });
  }
  for (const r of r4) {
    rows.push({
      date: recordDateStr(r),
      rule: 4,
      client: r.clientCode,
      project: r.projectCode,
      activity: r.activityCode,
      hours: r.hoursWorked,
      source: 'CKP filler',
    });
  }
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.rule - b.rule);

  let md = '# YSS Supplement Plan (dry-run)\n\n';
  md += `- Generated: ${timestamp}\n`;
  md += `- Period: ${NEW_PERIOD_START} ~ ${NEW_PERIOD_END}\n`;
  md += `- Rule 1: ${r1.length} records / ${sumHours(r1)}h\n`;
  md += `- Rule 2: ${r2.length} records / ${sumHours(r2)}h\n`;
  md += `- Rule 4: ${r4.length} records / ${sumHours(r4)}h\n`;
  md += `- Total: ${r1.length + r2.length + r4.length} records / ${sumHours(r1) + sumHours(r2) + sumHours(r4)}h\n\n`;
  md += '| Date | Rule | Client | Project | Activity | Hours | Source |\n';
  md += '|------|------|--------|---------|----------|-------|--------|\n';
  for (const row of rows) {
    md += `| ${row.date} | ${row.rule} | ${row.client} | ${row.project} | ${row.activity} | ${row.hours} | ${row.source} |\n`;
  }

  fs.writeFileSync(outPath, md, 'utf8');
}

/**
 * Audit 조건 체크
 */
function isAudit(timesheet) {
  return (
    AUDIT_PROJECT_CODES.includes(timesheet.projectCode) ||
    timesheet.activityCode === AUDIT_ACTIVITY_CODE
  );
}

/**
 * 날짜가 특정 기간에 포함되는지 체크
 */
function isInSpecialPeriod(date) {
  const d = moment(date).tz('America/Chicago').format('YYYY-MM-DD');
  return SPECIAL_PERIODS.some((period) => {
    return d >= period.start && d <= period.end;
  });
}

/**
 * 평일인지 체크 (월~금)
 */
function isWeekday(date) {
  const day = moment(date).tz('America/Chicago').isoWeekday(); // 1=Mon, 7=Sun
  return day >= 1 && day <= 5;
}

/**
 * 규칙 1: JWC/WHJ Audit 중 큰 값으로 YSS 입력
 */
function buildRule1RecordForDate(dateStr, jwcAuditRecords, whjAuditRecords, existingYSSRecords) {
  if (existingYSSRecords.length > 0) return null;

  const jwcTotal = jwcAuditRecords.reduce((sum, ts) => sum + ts.hoursWorked, 0);
  const whjTotal = whjAuditRecords.reduce((sum, ts) => sum + ts.hoursWorked, 0);
  const maxHours = Math.max(jwcTotal, whjTotal);
  if (maxHours <= 0) return null;

  const sourceRecords = jwcTotal >= whjTotal ? jwcAuditRecords : whjAuditRecords;
  const representative = sourceRecords[0];
  return {
    employeeCode: YSS_CODE,
    clientCode: representative.clientCode,
    projectCode: representative.projectCode,
    activityCode: representative.activityCode,
    timesheetDate: moment.tz(dateStr, 'America/Chicago').toDate(),
    hoursWorked: maxHours,
  };
}

async function rule1_copyAuditFromJWCOrWHJ(dryRun = true) {
  console.log('\n=== 규칙 1: JWC/WHJ Audit 복사 (특정 기간) ===');

  const recordsToInsert = [];

  for (const period of SPECIAL_PERIODS) {
    const startDate = moment.tz(period.start, 'America/Chicago').startOf('day').toDate();
    const endDate = moment.tz(period.end, 'America/Chicago').endOf('day').toDate();

    console.log(`\n기간: ${period.start} ~ ${period.end}`);

    // 기간 내 모든 날짜 생성
    const dates = [];
    let current = moment.tz(period.start, 'America/Chicago');
    const end = moment.tz(period.end, 'America/Chicago');

    while (current <= end) {
      dates.push(current.format('YYYY-MM-DD'));
      current.add(1, 'day');
    }

    // 각 날짜별로 처리
    for (const dateStr of dates) {
      const dayStart = moment.tz(dateStr, 'America/Chicago').startOf('day').toDate();
      const dayEnd = moment.tz(dateStr, 'America/Chicago').endOf('day').toDate();

      // JWC Audit 조회
      const jwcAudits = await Timesheet.find({
        employeeCode: JWC_CODE,
        timesheetDate: { $gte: dayStart, $lte: dayEnd },
      }).lean();

      const jwcAuditRecords = jwcAudits.filter(isAudit);
      const jwcTotal = jwcAuditRecords.reduce((sum, ts) => sum + ts.hoursWorked, 0);

      // WHJ Audit 조회
      const whjAudits = await Timesheet.find({
        employeeCode: WHJ_CODE,
        timesheetDate: { $gte: dayStart, $lte: dayEnd },
      }).lean();

      const whjAuditRecords = whjAudits.filter(isAudit);
      const whjTotal = whjAuditRecords.reduce((sum, ts) => sum + ts.hoursWorked, 0);

      const existingYSS = await Timesheet.find({
        employeeCode: YSS_CODE,
        timesheetDate: { $gte: dayStart, $lte: dayEnd },
      }).lean();

      const record = buildRule1RecordForDate(dateStr, jwcAuditRecords, whjAuditRecords, existingYSS);
      if (record) {
        recordsToInsert.push(record);
        console.log(
          `  ${dateStr}: ${jwcTotal >= whjTotal ? JWC_CODE : WHJ_CODE} Audit ${record.hoursWorked}h → YSS (${record.clientCode}|${record.projectCode}|${record.activityCode})`
        );
      }
    }
  }

  console.log(`\n총 ${recordsToInsert.length}건 추가 예정`);

  if (!dryRun && recordsToInsert.length > 0) {
    await Timesheet.insertMany(recordsToInsert);
    console.log('✅ 레코드 삽입 완료');
  }

  return recordsToInsert;
}

/**
 * 규칙 2: 특정 기간 부족분 CKP|000|600 채우기
 */
function computeRule2Record(dateStr, existingHours, pendingRule1Hours) {
  if (!isWeekday(moment.tz(dateStr, 'America/Chicago').toDate())) return null;
  const totalEntered = existingHours + pendingRule1Hours;
  const shortfall = Math.max(0, 8 - totalEntered);
  if (shortfall <= 0) return null;
  return {
    employeeCode: YSS_CODE,
    clientCode: FILLER_CLIENT,
    projectCode: FILLER_PROJECT,
    activityCode: FILLER_ACTIVITY,
    timesheetDate: moment.tz(dateStr, 'America/Chicago').toDate(),
    hoursWorked: shortfall,
  };
}

async function rule2_fillGapsInSpecialPeriods(dryRun = true, pendingRule1ByDate = new Map()) {
  console.log('\n=== 규칙 2: 특정 기간 부족분 CKP|000|600 채우기 ===');

  const recordsToInsert = [];

  for (const period of SPECIAL_PERIODS) {
    console.log(`\n기간: ${period.start} ~ ${period.end}`);

    // 기간 내 모든 날짜 생성
    const dates = [];
    let current = moment.tz(period.start, 'America/Chicago');
    const end = moment.tz(period.end, 'America/Chicago');

    while (current <= end) {
      dates.push(current.format('YYYY-MM-DD'));
      current.add(1, 'day');
    }

    // 각 날짜별로 처리 (평일만)
    for (const dateStr of dates) {
      const date = moment.tz(dateStr, 'America/Chicago');

      if (!isWeekday(date.toDate())) {
        continue; // 주말은 스킵
      }

      const dayStart = date.clone().startOf('day').toDate();
      const dayEnd = date.clone().endOf('day').toDate();

      // YSS 기존 입력 조회
      const existingRecords = await Timesheet.find({
        employeeCode: YSS_CODE,
        timesheetDate: { $gte: dayStart, $lte: dayEnd },
      }).lean();

      const totalEntered = existingRecords.reduce((sum, ts) => sum + ts.hoursWorked, 0);
      const dateKey = dateStr;
      const pendingHours = dryRun ? (pendingRule1ByDate.get(dateKey) || 0) : 0;
      const record = computeRule2Record(dateStr, totalEntered, pendingHours);

      if (record) {
        recordsToInsert.push(record);
        console.log(
          `  ${dateStr} (${date.format('ddd')}): 기입력 ${totalEntered}h, 부족 ${record.hoursWorked}h → CKP|000|600`
        );
      }
    }
  }

  console.log(`\n총 ${recordsToInsert.length}건 추가 예정`);

  if (!dryRun && recordsToInsert.length > 0) {
    await Timesheet.insertMany(recordsToInsert);
    console.log('✅ 레코드 삽입 완료');
  }

  return recordsToInsert;
}

/**
 * 규칙 4: 그 외 기간 부족분 CKP|000|600 채우기
 */
async function rule4_fillGapsInOtherPeriods(dryRun = true) {
  console.log('\n=== 규칙 4: 그 외 기간 부족분 CKP|000|600 채우기 ===');

  const recordsToInsert = [];

  // YSS의 모든 타임시트 날짜 조회
  const allYSSDates = await Timesheet.distinct('timesheetDate', {
    employeeCode: YSS_CODE,
  });

  // 날짜별로 그룹화
  const dateMap = new Map();
  for (const date of allYSSDates) {
    const dateStr = moment(date).tz('America/Chicago').format('YYYY-MM-DD');
    if (!dateMap.has(dateStr)) {
      dateMap.set(dateStr, date);
    }
  }

  const uniqueDates = Array.from(dateMap.keys()).sort();

  console.log(`\n총 ${uniqueDates.length}개 날짜 확인 중...`);

  for (const dateStr of uniqueDates) {
    const date = moment.tz(dateStr, 'America/Chicago');

    // 특정 기간은 제외
    if (isInSpecialPeriod(date.toDate())) {
      continue;
    }

    // 평일만
    if (!isWeekday(date.toDate())) {
      continue;
    }

    const dayStart = date.clone().startOf('day').toDate();
    const dayEnd = date.clone().endOf('day').toDate();

    // YSS 기존 입력 조회
    const existingRecords = await Timesheet.find({
      employeeCode: YSS_CODE,
      timesheetDate: { $gte: dayStart, $lte: dayEnd },
    }).lean();

    const totalEntered = existingRecords.reduce((sum, ts) => sum + ts.hoursWorked, 0);
    const shortfall = Math.max(0, 8 - totalEntered);

    if (shortfall > 0) {
      const newRecord = {
        employeeCode: YSS_CODE,
        clientCode: FILLER_CLIENT,
        projectCode: FILLER_PROJECT,
        activityCode: FILLER_ACTIVITY,
        timesheetDate: date.toDate(),
        hoursWorked: shortfall,
      };

      recordsToInsert.push(newRecord);
      console.log(
        `  ${dateStr} (${date.format('ddd')}): 기입력 ${totalEntered}h, 부족 ${shortfall}h → CKP|000|600`
      );
    }
  }

  console.log(`\n총 ${recordsToInsert.length}건 추가 예정`);

  if (!dryRun && recordsToInsert.length > 0) {
    await Timesheet.insertMany(recordsToInsert);
    console.log('✅ 레코드 삽입 완료');
  }

  return recordsToInsert;
}

/**
 * 메인 실행 함수
 */
async function main() {
  const args = process.argv.slice(2);
  const dryRun = !args.includes('--execute');

  console.log('='.repeat(60));
  console.log('YSS 타임시트 보완 스크립트');
  console.log('='.repeat(60));
  console.log(`모드: ${dryRun ? 'DRY-RUN (미리보기)' : 'EXECUTE (실제 실행)'}`);
  console.log('');

  try {
    // MongoDB 연결
    await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);
    console.log('✅ MongoDB 연결 성공\n');

    // 규칙 1: JWC/WHJ Audit 복사
    const rule1Records = await rule1_copyAuditFromJWCOrWHJ(dryRun);
    const pendingRule1ByDate = new Map();
    for (const r of rule1Records) {
      const key = moment(r.timesheetDate).tz('America/Chicago').format('YYYY-MM-DD');
      pendingRule1ByDate.set(key, (pendingRule1ByDate.get(key) || 0) + r.hoursWorked);
    }

    // 규칙 2: 특정 기간 부족분 채우기
    const rule2Records = await rule2_fillGapsInSpecialPeriods(dryRun, pendingRule1ByDate);

    // 규칙 4: 그 외 기간 부족분 채우기
    const rule4Records = await rule4_fillGapsInOtherPeriods(dryRun);

    // 요약
    console.log('\n' + '='.repeat(60));
    console.log('요약');
    console.log('='.repeat(60));
    console.log(`규칙 1 (JWC/WHJ Audit 복사): ${rule1Records.length}건`);
    console.log(`규칙 2 (특정 기간 부족분 채우기): ${rule2Records.length}건`);
    console.log(`규칙 4 (그 외 기간 부족분 채우기): ${rule4Records.length}건`);
    console.log(`총 추가 예정: ${rule1Records.length + rule2Records.length + rule4Records.length}건`);
    console.log('');

    if (dryRun) {
      writeSupplementPlan(rule1Records, rule2Records, rule4Records);
      console.log('📄 Plan written to docs/archive/analysis/yss/2026-07-31-supplement-plan.md');
      console.log('💡 실제 실행하려면: node scripts/supplementYSS.js --execute');
    } else {
      console.log('✅ 모든 레코드 삽입 완료');
    }
  } catch (error) {
    console.error('❌ 오류 발생:', error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('\n✅ MongoDB 연결 종료');
  }
}

// 실행
if (require.main === module) {
  main();
}

module.exports = {
  rule1_copyAuditFromJWCOrWHJ,
  rule2_fillGapsInSpecialPeriods,
  rule4_fillGapsInOtherPeriods,
  isAudit,
  isInSpecialPeriod,
  isWeekday,
  SPECIAL_PERIODS,
  YSS_CODE,
  JWC_CODE,
  WHJ_CODE,
  FILLER_CLIENT,
  FILLER_PROJECT,
  FILLER_ACTIVITY,
  buildRule1RecordForDate,
  computeRule2Record,
  writeSupplementPlan,
};
