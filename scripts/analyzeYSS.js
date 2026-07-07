/**
 * YSS(직원코드 006) 타임시트 추출 및 분석 스크립트
 *
 * 사용법: node scripts/analyzeYSS.js
 * 결과: docs/analysis/yss/overview.md 생성 및 콘솔 요약 출력
 */

require('dotenv').config();
const mongoose = require('mongoose');
const moment = require('moment-timezone');
const fs = require('fs');
const path = require('path');
const dns = require('dns');
const Timesheet = require('../model/timesheet');

dns.setServers(['8.8.8.8', '1.1.1.1']);

const YSS_EMPLOYEE_CODE = '006';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/timesheet-dev';

function formatDate(d) {
  return d ? moment(d).tz('America/Chicago').format('YYYY-MM-DD') : '-';
}

async function run() {
  const rows = await Timesheet.find({ employeeCode: YSS_EMPLOYEE_CODE })
    .sort({ timesheetDate: 1, clientCode: 1 })
    .lean();

  if (rows.length === 0) {
    return {
      totalEntries: 0,
      totalHours: 0,
      dateRange: null,
      byMonth: [],
      byClient: [],
      raw: [],
    };
  }

  const totalHours = rows.reduce((sum, r) => sum + (r.hoursWorked || 0), 0);
  const dates = rows.map((r) => r.timesheetDate).filter(Boolean);
  const minDate = dates.length ? new Date(Math.min(...dates.map((d) => new Date(d)))) : null;
  const maxDate = dates.length ? new Date(Math.max(...dates.map((d) => new Date(d)))) : null;

  // 월별 집계 (YYYY-MM)
  const byMonthMap = new Map();
  for (const r of rows) {
    if (!r.timesheetDate) continue;
    const key = moment(r.timesheetDate).format('YYYY-MM');
    const cur = byMonthMap.get(key) || { hours: 0, count: 0 };
    cur.hours += r.hoursWorked || 0;
    cur.count += 1;
    byMonthMap.set(key, cur);
  }
  const byMonth = Array.from(byMonthMap.entries())
    .map(([month, v]) => ({ month, hours: Math.round(v.hours * 100) / 100, count: v.count }))
    .sort((a, b) => a.month.localeCompare(b.month));

  // Client별 집계
  const byClientMap = new Map();
  for (const r of rows) {
    const code = r.clientCode || '(미지정)';
    const cur = byClientMap.get(code) || { hours: 0, count: 0 };
    cur.hours += r.hoursWorked || 0;
    cur.count += 1;
    byClientMap.set(code, cur);
  }
  const byClient = Array.from(byClientMap.entries())
    .map(([clientCode, v]) => ({
      clientCode,
      hours: Math.round(v.hours * 100) / 100,
      count: v.count,
    }))
    .sort((a, b) => b.hours - a.hours);

  // 월별 40시간 미달: 해당 월 합계가 40h 미만인 경우
  const under40 = byMonth.filter((m) => m.hours < 40).map((m) => ({
    month: m.month,
    hours: m.hours,
    shortfall: Math.round((40 - m.hours) * 100) / 100,
  }));
  // 월별 160시간 미달 (주 40h × 4주 기준)
  const under160 = byMonth.filter((m) => m.hours < 160).map((m) => ({
    month: m.month,
    hours: m.hours,
    shortfall: Math.round((160 - m.hours) * 100) / 100,
  }));

  return {
    totalEntries: rows.length,
    totalHours: Math.round(totalHours * 100) / 100,
    dateRange: minDate && maxDate ? { from: minDate, to: maxDate } : null,
    byMonth,
    byClient,
    under40,
    under160,
    raw: rows,
  };
}

function buildMarkdown(data) {
  const lines = [];
  lines.push('# YSS(006) 타임시트 분석');
  lines.push('');
  lines.push(`- **분석 시점:** ${moment().tz('America/Chicago').format('YYYY-MM-DD HH:mm')} (America/Chicago)`);
  lines.push(`- **총 레코드 수:** ${data.totalEntries}건`);
  lines.push(`- **총 투입 시간:** ${data.totalHours}시간`);
  if (data.dateRange) {
    lines.push(`- **기간:** ${formatDate(data.dateRange.from)} ~ ${formatDate(data.dateRange.to)}`);
  }
  lines.push('');

  // 월별 40시간 입력 누락
  if (data.under40 && data.under40.length > 0) {
    lines.push('## 월별 40시간 미입력/누락 현황');
    lines.push('');
    lines.push(`- **40시간 미만인 달:** **${data.under40.length}개월** (해당 월 합계가 40h 미만)`);
    lines.push('');
    lines.push('| 월 | 입력(h) | 40h 대비 부족분 |');
    lines.push('|---|--------|-----------------|');
    for (const { month, hours, shortfall } of data.under40) {
      lines.push(`| ${month} | ${hours} | ${shortfall}h |`);
    }
    lines.push('');
    if (data.under160 && data.under160.length > 0) {
      lines.push(`- **160시간 미만인 달 (주 40h 기준):** ${data.under160.length}개월`);
      lines.push('');
      lines.push('| 월 | 입력(h) | 160h 대비 부족분 |');
      lines.push('|---|--------|------------------|');
      for (const { month, hours, shortfall } of data.under160) {
        lines.push(`| ${month} | ${hours} | ${shortfall}h |`);
      }
      lines.push('');
    }
  } else if (data.byMonth && data.byMonth.length > 0) {
    lines.push('## 월별 40시간 미입력/누락 현황');
    lines.push('');
    lines.push('- **40시간 미만인 달:** **0개월** (모든 월에 40h 이상 입력됨)');
    if (data.under160 && data.under160.length > 0) {
      lines.push(`- **160시간 미만인 달 (주 40h 기준):** ${data.under160.length}개월`);
      lines.push('');
      lines.push('| 월 | 입력(h) | 160h 대비 부족분 |');
      lines.push('|---|--------|------------------|');
      for (const { month, hours, shortfall } of data.under160) {
        lines.push(`| ${month} | ${hours} | ${shortfall}h |`);
      }
      lines.push('');
    } else {
      lines.push('');
    }
  }

  if (data.byMonth.length > 0) {
    lines.push('## 월별 투입 시간');
    lines.push('');
    lines.push('| 월 | 시간(h) | 건수 |');
    lines.push('|---|--------|------|');
    for (const { month, hours, count } of data.byMonth) {
      lines.push(`| ${month} | ${hours} | ${count} |`);
    }
    lines.push('');
  }

  if (data.byClient.length > 0) {
    lines.push('## Client별 투입 시간');
    lines.push('');
    lines.push('| Client | 시간(h) | 건수 |');
    lines.push('|--------|--------|------|');
    for (const { clientCode, hours, count } of data.byClient) {
      lines.push(`| ${clientCode} | ${hours} | ${count} |`);
    }
    lines.push('');
  }

  if (data.raw.length > 0 && data.raw.length <= 500) {
    lines.push('## 상세 내역 (원본)');
    lines.push('');
    lines.push('| 일자 | Client | Project | Activity | 시간 | 비고 |');
    lines.push('|------|--------|---------|----------|------|------|');
    for (const r of data.raw) {
      const note = (r.notes || '').replace(/\|/g, ',').replace(/\n/g, ' ');
      lines.push(`| ${formatDate(r.timesheetDate)} | ${r.clientCode || ''} | ${r.projectCode || ''} | ${r.activityCode || ''} | ${r.hoursWorked ?? ''} | ${note} |`);
    }
  } else if (data.raw.length > 500) {
    lines.push('## 상세 내역');
    lines.push('');
    lines.push(`(총 ${data.raw.length}건으로 표 생략. CSV/DB에서 직접 조회 권장)`);
  }

  return lines.join('\n');
}

async function main() {
  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });

    const data = await run();
    const md = buildMarkdown(data);

    const outDir = path.join(__dirname, '..', 'docs', 'analysis', 'yss');
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, 'overview.md');
    fs.writeFileSync(outPath, md, 'utf8');
    console.log('YSS 분석 완료. 결과 파일:', outPath);
    console.log('');
    console.log('--- 요약 ---');
    console.log('총 레코드:', data.totalEntries);
    console.log('총 시간(h):', data.totalHours);
    if (data.dateRange) {
      console.log('기간:', formatDate(data.dateRange.from), '~', formatDate(data.dateRange.to));
    }
    if (data.byMonth.length) {
      console.log('월별:', data.byMonth.map((m) => `${m.month}: ${m.hours}h`).join(', '));
    }
    if (data.byClient.length) {
      console.log('Client Top5:', data.byClient.slice(0, 5).map((c) => `${c.clientCode} ${c.hours}h`).join(', '));
    }
    if (data.under40 && data.under40.length > 0) {
      console.log('월별 40h 미만:', data.under40.length, '개월 →', data.under40.map((m) => m.month).join(', '));
    } else {
      console.log('월별 40h 미만: 0개월');
    }
    if (data.under160 && data.under160.length > 0) {
      console.log('월별 160h 미만(주40h 기준):', data.under160.length, '개월');
    }
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  } finally {
    await mongoose.connection.close();
  }
}

if (require.main === module) {
  main();
}

module.exports = { run, buildMarkdown };
