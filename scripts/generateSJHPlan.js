/**
 * SJH(001) 타임시트 입력안 생성 스크립트 (DRY-RUN 전용)
 *
 * 요구사항 반영:
 * - SJH Audit 시간은 Client별 참조 Audit의 8~15%
 * - 시간 단위는 0.5h
 * - 입력일자는 YSS/JWC/WHJ의 Audit 수행일 기반
 * - 평일 8h / 주 40h 부족분은 Administration(CKP|000|600)으로 보충
 * - notes는 빈 값 유지
 *
 * 사용:
 *   node scripts/generateSJHPlan.js                 // DRY-RUN (파일 생성만)
 *   node scripts/generateSJHPlan.js --execute       // 실제 DB insert (중복 skip)
 *   node scripts/generateSJHPlan.js --replace-safe  // 백업 후 안전 교체
 */

require('dotenv').config();
const mongoose = require('mongoose');
const moment = require('moment-timezone');
const fs = require('fs');
const path = require('path');
const Timesheet = require('../model/timesheet');

const MONGODB_URI = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/timesheet-dev';

const TARGET_EMPLOYEE = '001'; // SJH
// 참조 대상을 전직원으로 확장
const REFERENCE_EMPLOYEES = null;
const AUDIT_PROJECT_CODES = ['100', '101', '104'];
const AUDIT_ACTIVITY_CODE = '010';
const ADMIN_CLIENT = 'CKP';
const ADMIN_PROJECT = '000';
const ADMIN_ACTIVITY = '600';
const TZ = 'America/Chicago';
// 연도/클라이언트 모두 약 10% 목표
const TARGET_RATIO = 0.1;

function isAudit(row) {
  return AUDIT_PROJECT_CODES.includes(row.projectCode) || row.activityCode === AUDIT_ACTIVITY_CODE;
}

function roundToHalf(hours) {
  return Math.max(0, Math.round(hours * 2) / 2);
}

function fmtDate(d) {
  return moment(d).tz(TZ).format('YYYY-MM-DD');
}

function isWeekday(date) {
  const day = moment(date).tz(TZ).isoWeekday(); // 1~7 (Mon~Sun)
  return day >= 1 && day <= 5;
}

function weekKey(date) {
  const m = moment(date).tz(TZ);
  return `${m.isoWeekYear()}-W${String(m.isoWeek()).padStart(2, '0')}`;
}

function cycleKey(date) {
  const m = moment(date).tz(TZ);
  const y = m.year();
  const start = moment.tz(`${y}-04-16`, TZ);
  if (m.isBefore(start)) return `${y - 1}-04-16~${y}-04-15`;
  return `${y}-04-16~${y + 1}-04-15`;
}

function listWeekdaysInRange(startDate, endDate) {
  const result = [];
  const cur = moment(startDate).tz(TZ).startOf('day');
  const end = moment(endDate).tz(TZ).startOf('day');
  while (cur.isSameOrBefore(end)) {
    if (cur.isoWeekday() >= 1 && cur.isoWeekday() <= 5) {
      result.push(cur.format('YYYY-MM-DD'));
    }
    cur.add(1, 'day');
  }
  return result;
}

// 재현 가능한 랜덤(클라이언트별/주차별 임의성)
function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
  }
  return h >>> 0;
}

function seededRandom(input) {
  const x = hashString(input);
  return (x % 10000) / 10000;
}

function pickRatio(clientCode, wk) {
  const r = seededRandom(`${clientCode}-${wk}`);
  // 11.5% 중심, +-2.5% 변동 후 8~15 클램프
  const raw = 0.115 + (r - 0.5) * 0.05;
  return Math.min(0.15, Math.max(0.08, raw));
}

function allocateWeekTargetsInCell(weekPlans, cellTargetHours, salt) {
  const refTotal = weekPlans.reduce((s, w) => s + w.refHours, 0);
  if (refTotal <= 0) {
    for (const w of weekPlans) w.targetHours = 0;
    return;
  }

  for (const w of weekPlans) {
    w.targetHours = roundToHalf((w.refHours / refTotal) * cellTargetHours);
  }

  let delta = roundToHalf(cellTargetHours - weekPlans.reduce((s, w) => s + w.targetHours, 0));
  let guard = 0;
  while (Math.abs(delta) >= 0.5 && guard < 100000) {
    guard += 1;
    weekPlans.sort((a, b) => seededRandom(`${salt}|wk|${a.id}`) - seededRandom(`${salt}|wk|${b.id}`));
    if (delta > 0) {
      weekPlans[0].targetHours = roundToHalf(weekPlans[0].targetHours + 0.5);
      delta = roundToHalf(delta - 0.5);
    } else if (weekPlans[0].targetHours >= 0.5) {
      weekPlans[0].targetHours = roundToHalf(weekPlans[0].targetHours - 0.5);
      delta = roundToHalf(delta + 0.5);
    } else {
      break;
    }
  }
}

function addEntry(bucket, entry) {
  const key = `${entry.clientCode}|${entry.projectCode}|${entry.activityCode}|${fmtDate(entry.timesheetDate)}`;
  const prev = bucket.get(key) || {
    employeeCode: entry.employeeCode,
    clientCode: entry.clientCode,
    projectCode: entry.projectCode,
    activityCode: entry.activityCode,
    timesheetDate: entry.timesheetDate,
    hoursWorked: 0,
    notes: '',
  };
  prev.hoursWorked = roundToHalf(prev.hoursWorked + entry.hoursWorked);
  bucket.set(key, prev);
}

async function loadReferenceAuditRows() {
  const query = REFERENCE_EMPLOYEES ? { employeeCode: { $in: REFERENCE_EMPLOYEES } } : {};
  const rows = await Timesheet.find(query)
    .sort({ timesheetDate: 1 })
    .lean();

  return rows.filter((r) => r.timesheetDate && isAudit(r) && (r.hoursWorked || 0) > 0);
}

function buildPlan(rows) {
  const byClientWeek = new Map();
  const byClientWeekDate = new Map();
  const byClientCycle = new Map();
  let minDate = null;
  let maxDate = null;

  for (const row of rows) {
    const dateStr = fmtDate(row.timesheetDate);
    const wk = weekKey(row.timesheetDate);
    const cwKey = `${row.clientCode}__${wk}`;
    const cwdKey = `${row.clientCode}__${wk}__${dateStr}`;
    const cyc = cycleKey(row.timesheetDate);
    const ccKey = `${row.clientCode}__${cyc}`;

    byClientWeek.set(cwKey, (byClientWeek.get(cwKey) || 0) + (row.hoursWorked || 0));
    byClientWeekDate.set(cwdKey, (byClientWeekDate.get(cwdKey) || 0) + (row.hoursWorked || 0));
    byClientCycle.set(ccKey, (byClientCycle.get(ccKey) || 0) + (row.hoursWorked || 0));

    if (!minDate || moment(row.timesheetDate).isBefore(minDate)) minDate = row.timesheetDate;
    if (!maxDate || moment(row.timesheetDate).isAfter(maxDate)) maxDate = row.timesheetDate;
  }

  const entries = new Map();

  // 1) client-cycle(cell) 단위 목표 생성
  const cellPlans = [];
  for (const [ccKey, refHours] of byClientCycle.entries()) {
    const [clientCode, cycle] = ccKey.split('__');
    const targetHours = roundToHalf(refHours * TARGET_RATIO);
    cellPlans.push({
      id: ccKey,
      clientCode,
      cycle,
      refHours,
      minHours: 0,
      maxHours: roundToHalf(refHours),
      targetHours,
    });
  }

  // 2) client-cycle 셀 비율을 직접 10%로 적용
  const cellTargetMap = new Map(cellPlans.map((c) => [c.id, roundToHalf(c.refHours * TARGET_RATIO)]));

  // 3) client-week 단위 계획 생성 (각 cell 목표에 맞게 재배분)
  const cwPlans = [];
  for (const [cwKey, refHours] of byClientWeek.entries()) {
    const [clientCode, wk] = cwKey.split('__');
    const cycle = cycleKey(moment.tz(`${wk}-1`, 'GGGG-[W]WW-E', TZ).toDate());

    const dateCandidates = Array.from(byClientWeekDate.entries())
      .filter(([key]) => key.startsWith(`${clientCode}__${wk}__`))
      .map(([key, hrs]) => ({ dateStr: key.split('__')[2], refHours: hrs }))
      .sort((a, b) => a.dateStr.localeCompare(b.dateStr));

    if (dateCandidates.length === 0) continue;

    cwPlans.push({
      id: `${clientCode}__${wk}`,
      clientCode,
      wk,
      cycle,
      refHours,
      targetHours: 0,
      dateCandidates,
    });
  }

  // 4) cell(client+cycle) 목표를 week로 분배
  const byCellWeeks = new Map();
  for (const w of cwPlans) {
    const key = `${w.clientCode}__${w.cycle}`;
    const arr = byCellWeeks.get(key) || [];
    arr.push(w);
    byCellWeeks.set(key, arr);
  }
  for (const [cellKey, weeks] of byCellWeeks.entries()) {
    const cellTarget = cellTargetMap.get(cellKey) || 0;
    allocateWeekTargetsInCell(weeks, cellTarget, cellKey);
  }

  // 5) Audit 계획 생성
  for (const plan of cwPlans) {
    // 참조 Audit 분포 비중으로 0.5 단위 배분
    let remain = plan.targetHours;
    const totalRefInWeek = plan.dateCandidates.reduce((s, d) => s + d.refHours, 0);

    for (let i = 0; i < plan.dateCandidates.length; i += 1) {
      const d = plan.dateCandidates[i];
      const isLast = i === plan.dateCandidates.length - 1;
      let alloc = 0;
      if (isLast) {
        alloc = remain;
      } else {
        const base = totalRefInWeek > 0 ? (plan.targetHours * d.refHours) / totalRefInWeek : 0;
        alloc = Math.min(remain, roundToHalf(base));
      }

      alloc = roundToHalf(alloc);
      if (alloc <= 0) continue;
      remain = roundToHalf(remain - alloc);

      addEntry(entries, {
        employeeCode: TARGET_EMPLOYEE,
        clientCode: plan.clientCode,
        projectCode: '100',
        activityCode: '010',
        timesheetDate: moment.tz(d.dateStr, TZ).toDate(),
        hoursWorked: alloc,
        notes: '',
      });
    }
  }

  // 2) 일 8h, 주 40h 보정 (Administration)
  const allEntries = Array.from(entries.values());
  const dayTotalMap = new Map();
  for (const e of allEntries) {
    const d = fmtDate(e.timesheetDate);
    dayTotalMap.set(d, roundToHalf((dayTotalMap.get(d) || 0) + e.hoursWorked));
  }

  const rangedWeekdays = minDate && maxDate ? listWeekdaysInRange(minDate, maxDate) : [];
  const allDates = Array.from(
    new Set([...rangedWeekdays, ...allEntries.map((e) => fmtDate(e.timesheetDate))])
  ).sort();
  for (const d of allDates) {
    const date = moment.tz(d, TZ).toDate();
    if (!isWeekday(date)) continue;

    const total = dayTotalMap.get(d) || 0;
    const shortfall = roundToHalf(8 - total);
    if (shortfall > 0) {
      addEntry(entries, {
        employeeCode: TARGET_EMPLOYEE,
        clientCode: ADMIN_CLIENT,
        projectCode: ADMIN_PROJECT,
        activityCode: ADMIN_ACTIVITY,
        timesheetDate: date,
        hoursWorked: shortfall,
        notes: '',
      });
      dayTotalMap.set(d, roundToHalf(total + shortfall));
    }
  }

  // 주 40h 보정 (일일 8h 상한 유지)
  const byWeekDate = new Map();
  for (const d of allDates) {
    const date = moment.tz(d, TZ).toDate();
    if (!isWeekday(date)) continue;
    const wk = weekKey(date);
    const arr = byWeekDate.get(wk) || [];
    arr.push(d);
    byWeekDate.set(wk, arr);
  }

  for (const [wk, dates] of byWeekDate.entries()) {
    const weekTotal = roundToHalf(dates.reduce((s, d) => s + (dayTotalMap.get(d) || 0), 0));
    let remain = roundToHalf(40 - weekTotal);
    if (remain <= 0) continue;

    // 주 후반(금 -> 목 -> 수 ...)에 우선 배정
    const reverseDates = [...dates].sort((a, b) => b.localeCompare(a));
    for (const d of reverseDates) {
      if (remain <= 0) break;
      const curr = dayTotalMap.get(d) || 0;
      const capacity = roundToHalf(8 - curr); // 일일 상한 8h
      if (capacity <= 0) continue;
      const alloc = Math.min(remain, capacity);
      if (alloc <= 0) continue;

      addEntry(entries, {
        employeeCode: TARGET_EMPLOYEE,
        clientCode: ADMIN_CLIENT,
        projectCode: ADMIN_PROJECT,
        activityCode: ADMIN_ACTIVITY,
        timesheetDate: moment.tz(d, TZ).toDate(),
        hoursWorked: alloc,
        notes: '',
      });
      dayTotalMap.set(d, roundToHalf(curr + alloc));
      remain = roundToHalf(remain - alloc);
    }
  }

  return Array.from(entries.values()).sort((a, b) => {
    const da = fmtDate(a.timesheetDate);
    const db = fmtDate(b.timesheetDate);
    if (da !== db) return da.localeCompare(db);
    if (a.clientCode !== b.clientCode) return a.clientCode.localeCompare(b.clientCode);
    return a.projectCode.localeCompare(b.projectCode);
  });
}

function buildReport(planRows) {
  const totalHours = roundToHalf(planRows.reduce((s, r) => s + r.hoursWorked, 0));
  const auditRows = planRows.filter((r) => isAudit(r));
  const adminRows = planRows.filter((r) => !isAudit(r));
  const auditHours = roundToHalf(auditRows.reduce((s, r) => s + r.hoursWorked, 0));
  const adminHours = roundToHalf(adminRows.reduce((s, r) => s + r.hoursWorked, 0));

  const lines = [];
  lines.push('# SJH(001) 입력 계획 (DRY-RUN)');
  lines.push('');
  lines.push(`- 생성시각: ${moment().tz(TZ).format('YYYY-MM-DD HH:mm')} (${TZ})`);
  lines.push(`- 총 레코드: ${planRows.length}건`);
  lines.push(`- 총 시간: ${totalHours}h`);
  lines.push(`- Audit: ${auditHours}h / Administration: ${adminHours}h`);
  lines.push('');
  lines.push('| Date | Client | Project | Activity | Hours | Notes |');
  lines.push('|------|--------|---------|----------|-------|-------|');
  for (const r of planRows) {
    lines.push(`| ${fmtDate(r.timesheetDate)} | ${r.clientCode} | ${r.projectCode} | ${r.activityCode} | ${r.hoursWorked} |  |`);
  }
  lines.push('');
  return lines.join('\n');
}

async function main() {
  const args = process.argv.slice(2);
  const shouldExecute = args.includes('--execute');
  const shouldReplaceSafe = args.includes('--replace-safe');

  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });

    const refRows = await loadReferenceAuditRows();
    if (refRows.length === 0) {
      console.log('참조 Audit 데이터(YSS/JWC/WHJ)가 없습니다.');
      return;
    }

    const planRows = buildPlan(refRows);
    const report = buildReport(planRows);
    const outDir = path.join(__dirname, '..', 'docs', 'analysis', 'sjh');
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, 'plan.md');
    fs.writeFileSync(outPath, report, 'utf8');

    const modeLabel = shouldReplaceSafe ? 'REPLACE-SAFE' : shouldExecute ? 'EXECUTE' : 'DRY-RUN';
    console.log(`SJH 계획 생성 완료 (${modeLabel})`);
    console.log('출력 파일:', outPath);
    console.log('레코드:', planRows.length);
    console.log('총 시간:', roundToHalf(planRows.reduce((s, r) => s + r.hoursWorked, 0)), 'h');

    if (!shouldExecute && !shouldReplaceSafe) {
      console.log('실제 입력하려면: node scripts/generateSJHPlan.js --execute');
      console.log('안전 교체하려면: node scripts/generateSJHPlan.js --replace-safe');
      return;
    }

    // 동일 키(직원/일자/클라이언트/프로젝트/액티비티) 중복 입력 방지
    const dates = planRows.map((r) => r.timesheetDate);
    const minDate = new Date(Math.min(...dates.map((d) => new Date(d).getTime())));
    const maxDate = new Date(Math.max(...dates.map((d) => new Date(d).getTime())));

    const existingRowsInDateRange = await Timesheet.find({
      employeeCode: TARGET_EMPLOYEE,
      timesheetDate: { $gte: minDate, $lte: maxDate },
    }).lean();

    const isManagedRow = (r) => {
      const audit = AUDIT_PROJECT_CODES.includes(r.projectCode) || r.activityCode === AUDIT_ACTIVITY_CODE;
      const admin =
        r.clientCode === ADMIN_CLIENT &&
        r.projectCode === ADMIN_PROJECT &&
        r.activityCode === ADMIN_ACTIVITY;
      return audit || admin;
    };

    const replaceScopeRows = existingRowsInDateRange.filter(isManagedRow);

    if (shouldReplaceSafe) {
      const backupDir = path.join(__dirname, '..', 'data', 'backups');
      fs.mkdirSync(backupDir, { recursive: true });
      const stamp = moment().tz(TZ).format('YYYYMMDD_HHmmss');
      const backupPath = path.join(backupDir, `sjh_replace_backup_${stamp}.json`);
      fs.writeFileSync(backupPath, JSON.stringify(replaceScopeRows, null, 2), 'utf8');
      console.log(`백업 완료: ${backupPath} (${replaceScopeRows.length}건)`);

      if (replaceScopeRows.length > 0) {
        const idsToDelete = replaceScopeRows.map((r) => r._id);
        const delResult = await Timesheet.deleteMany({ _id: { $in: idsToDelete } });
        console.log(`기존 관리대상 삭제: ${delResult.deletedCount}건`);
      } else {
        console.log('삭제할 기존 관리대상이 없습니다.');
      }

      const now = new Date();
      const replaceInsertRows = planRows.map((r) => ({
        ...r,
        entryDate: now,
        editDate: now,
      }));
      const inserted = await Timesheet.insertMany(replaceInsertRows, { ordered: false });
      console.log(`✅ 안전 교체 완료: ${inserted.length}건 삽입`);
      return;
    }

    const existingKeySet = new Set(
      existingRowsInDateRange.map(
        (r) => `${fmtDate(r.timesheetDate)}|${r.clientCode}|${r.projectCode}|${r.activityCode}`
      )
    );

    const now = new Date();
    const toInsert = planRows
      .filter((r) => {
        const key = `${fmtDate(r.timesheetDate)}|${r.clientCode}|${r.projectCode}|${r.activityCode}`;
        return !existingKeySet.has(key);
      })
      .map((r) => ({
        ...r,
        entryDate: now,
        editDate: now,
      }));

    if (toInsert.length === 0) {
      console.log('삽입할 신규 레코드가 없습니다. (기존 데이터와 중복)');
      return;
    }

    const result = await Timesheet.insertMany(toInsert, { ordered: false });
    console.log(`✅ DB 입력 완료: ${result.length}건 삽입, ${planRows.length - result.length}건 스킵`);
  } catch (err) {
    console.error('오류:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

if (require.main === module) {
  main();
}

module.exports = { buildPlan, buildReport, roundToHalf, pickRatio };
