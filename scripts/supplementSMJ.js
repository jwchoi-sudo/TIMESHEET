/**
 * SMJ(010) 타임시트 보완 스크립트
 *
 * 규칙:
 * 1. 참조: 2026-04-01 ~ 2026-05-31 평일 SMJ 입력일을 템플릿으로 수집
 * 2. 대상: 2026-06-08 ~ 2026-06-30 누락 평일에 템플릿 순환 복제
 * 3. 8h 미달분은 CKP|000|600 보충
 */

const mongoose = require('mongoose');
const moment = require('moment-timezone');
const fs = require('fs');
const path = require('path');
const dns = require('dns');
const Timesheet = require('../model/timesheet');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

dns.setServers(['8.8.8.8', '1.1.1.1']);

const SMJ_CODE = '010';
const TZ = 'America/Chicago';
const REF_START = '2026-04-01';
const REF_END = '2026-05-31';
const GAP_START = '2026-06-08';
const GAP_END = '2026-06-30';
const FILLER_CLIENT = 'CKP';
const FILLER_PROJECT = '000';
const FILLER_ACTIVITY = '600';
const PLAN_PATH = path.join(__dirname, '..', 'docs', 'archive', 'analysis', 'smj', '2026-07-07-supplement-plan.md');

function isWeekday(dateStr) {
  return moment.tz(dateStr, TZ).isoWeekday() <= 5;
}

function sortRows(rows) {
  return [...rows].sort((a, b) => {
    const c = (a.clientCode || '').localeCompare(b.clientCode || '');
    if (c !== 0) return c;
    const p = (a.projectCode || '').localeCompare(b.projectCode || '');
    if (p !== 0) return p;
    return (a.activityCode || '').localeCompare(b.activityCode || '');
  });
}

function buildRecordsForDate(targetDateStr, templateDateStr, templateRows) {
  const targetDate = moment.tz(targetDateStr, TZ).startOf('day').toDate();
  const records = sortRows(templateRows).map((row) => ({
    employeeCode: SMJ_CODE,
    clientCode: row.clientCode,
    projectCode: row.projectCode,
    activityCode: row.activityCode,
    timesheetDate: targetDate,
    hoursWorked: row.hoursWorked,
    _meta: { templateDate: templateDateStr, source: 'template' },
  }));

  const totalCopied = records.reduce((sum, r) => sum + r.hoursWorked, 0);
  const shortfall = Math.max(0, 8 - totalCopied);
  if (shortfall > 0) {
    records.push({
      employeeCode: SMJ_CODE,
      clientCode: FILLER_CLIENT,
      projectCode: FILLER_PROJECT,
      activityCode: FILLER_ACTIVITY,
      timesheetDate: targetDate,
      hoursWorked: shortfall,
      _meta: { templateDate: templateDateStr, source: 'CKP filler' },
    });
  }

  return records;
}

function groupRowsByDate(rows) {
  const map = new Map();
  for (const row of rows) {
    const dateStr = moment(row.timesheetDate).tz(TZ).format('YYYY-MM-DD');
    if (!map.has(dateStr)) map.set(dateStr, []);
    map.get(dateStr).push(row);
  }
  return map;
}

async function collectReferenceTemplates(TimesheetModel = Timesheet) {
  const rows = await TimesheetModel.find({
    employeeCode: SMJ_CODE,
    timesheetDate: {
      $gte: moment.tz(REF_START, TZ).startOf('day').toDate(),
      $lte: moment.tz(REF_END, TZ).endOf('day').toDate(),
    },
  })
    .sort({ timesheetDate: 1, clientCode: 1, projectCode: 1, activityCode: 1 })
    .lean();

  const byDay = groupRowsByDate(rows);
  const templates = [];

  for (const dateStr of [...byDay.keys()].sort()) {
    if (!isWeekday(dateStr)) continue;
    templates.push({ date: dateStr, rows: byDay.get(dateStr) });
  }

  if (templates.length === 0) {
    throw new Error('No reference templates found for Apr-May 2026');
  }

  return templates;
}

async function findTargetDates(TimesheetModel = Timesheet) {
  const targets = [];
  let cur = moment.tz(GAP_START, TZ);
  const end = moment.tz(GAP_END, TZ);

  while (cur.isSameOrBefore(end, 'day')) {
    const dateStr = cur.format('YYYY-MM-DD');
    if (isWeekday(dateStr)) {
      const dayStart = cur.clone().startOf('day').toDate();
      const dayEnd = cur.clone().endOf('day').toDate();
      const existing = await TimesheetModel.find({
        employeeCode: SMJ_CODE,
        timesheetDate: { $gte: dayStart, $lte: dayEnd },
      }).lean();

      if (existing.length === 0) {
        targets.push(dateStr);
      }
    }
    cur.add(1, 'day');
  }

  return targets;
}

function buildSupplementPlan(templates, targetDates) {
  const allRecords = [];
  const planRows = [];

  for (let i = 0; i < targetDates.length; i++) {
    const targetDate = targetDates[i];
    const template = templates[i % templates.length];
    const dayRecords = buildRecordsForDate(targetDate, template.date, template.rows);

    for (const record of dayRecords) {
      const { _meta, ...insertable } = record;
      allRecords.push(insertable);
      planRows.push({
        date: targetDate,
        templateDate: _meta.templateDate,
        client: insertable.clientCode,
        project: insertable.projectCode,
        activity: insertable.activityCode,
        hours: insertable.hoursWorked,
        source: _meta.source,
      });
    }
  }

  return { allRecords, planRows };
}

function writeSupplementPlan(planRows, summary) {
  fs.mkdirSync(path.dirname(PLAN_PATH), { recursive: true });

  const lines = [
    '# SMJ Supplement Plan (dry-run)',
    '',
    `- Generated: ${moment.tz(TZ).format('YYYY-MM-DD HH:mm:ss z')}`,
    `- Period: ${GAP_START} ~ ${GAP_END}`,
    `- Templates: ${summary.templateCount}`,
    `- Target weekdays: ${summary.targetCount}`,
    `- Records: ${summary.recordCount}`,
    `- Hours: ${summary.totalHours}h`,
    '',
    '| Date | TemplateDate | Client | Project | Activity | Hours | Source |',
    '|------|--------------|--------|---------|----------|-------|--------|',
  ];

  for (const row of planRows) {
    lines.push(
      `| ${row.date} | ${row.templateDate} | ${row.client} | ${row.project} | ${row.activity} | ${row.hours} | ${row.source} |`
    );
  }

  fs.writeFileSync(PLAN_PATH, lines.join('\n'), 'utf8');
  return PLAN_PATH;
}

function stripMeta(records) {
  return records.map(({ _meta, ...rest }) => rest);
}

async function executeInserts(recordsByDate) {
  let inserted = 0;
  for (const [dateStr, dayRecords] of recordsByDate) {
    if (dayRecords.length === 0) continue;
    await Timesheet.insertMany(dayRecords);
    inserted += dayRecords.length;
    console.log(`  ${dateStr}: ${dayRecords.length}건 삽입`);
  }
  return inserted;
}

async function main() {
  const dryRun = !process.argv.includes('--execute');

  console.log('='.repeat(60));
  console.log('SMJ 타임시트 보완 스크립트');
  console.log('='.repeat(60));
  console.log(`모드: ${dryRun ? 'DRY-RUN (미리보기)' : 'EXECUTE (실제 실행)'}`);
  console.log('');

  try {
    await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);
    console.log('✅ MongoDB 연결 성공\n');

    const templates = await collectReferenceTemplates();
    const targetDates = await findTargetDates();
    console.log(`참조 템플릿: ${templates.length}일`);
    console.log(`대상 평일: ${targetDates.length}일\n`);

    if (targetDates.length === 0) {
      console.log('보완할 대상일이 없습니다.');
      return;
    }

    const { allRecords, planRows } = buildSupplementPlan(templates, targetDates);
    const totalHours = Math.round(allRecords.reduce((s, r) => s + r.hoursWorked, 0) * 100) / 100;

    const summary = {
      templateCount: templates.length,
      targetCount: targetDates.length,
      recordCount: allRecords.length,
      totalHours,
    };

    writeSupplementPlan(planRows, summary);
    console.log(`📄 Plan written to ${PLAN_PATH}`);
    console.log(`총 ${allRecords.length}건 / ${totalHours}h 추가 예정\n`);

    if (!dryRun) {
      const byDate = new Map();
      for (const record of allRecords) {
        const dateStr = moment(record.timesheetDate).tz(TZ).format('YYYY-MM-DD');
        if (!byDate.has(dateStr)) byDate.set(dateStr, []);
        byDate.get(dateStr).push(record);
      }
      const inserted = await executeInserts(byDate);
      console.log(`\n✅ ${inserted}건 삽입 완료`);
    } else {
      console.log('💡 실제 실행: node scripts/supplementSMJ.js --execute');
    }
  } catch (error) {
    console.error('❌ 오류 발생:', error);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
    console.log('\n✅ MongoDB 연결 종료');
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  SMJ_CODE,
  TZ,
  REF_START,
  REF_END,
  GAP_START,
  GAP_END,
  FILLER_CLIENT,
  FILLER_PROJECT,
  FILLER_ACTIVITY,
  isWeekday,
  sortRows,
  buildRecordsForDate,
  collectReferenceTemplates,
  findTargetDates,
  buildSupplementPlan,
  writeSupplementPlan,
};
