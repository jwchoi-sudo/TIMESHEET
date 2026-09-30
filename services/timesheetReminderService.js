const EmployeeModel = require('../model/employee');
const TimesheetModel = require('../model/timesheet');
const ReminderDeliveryModel = require('../model/reminderDelivery');
const { reminderSlot, isChicagoWeekday } = require('../utils/reminderSlot');
const { isUsFederalHoliday } = require('../utils/usFederalHolidays');

const DEFAULT_PUBLIC_URL = 'https://timesheet-z58n.onrender.com';
const CHANNEL_KEY = '__channel__';
const PERSONAL_SLOTS = ['1630', '1640', '1650'];
const STALE_SENDING_MS = 5 * 60 * 1000;
const DM_ENV = ['TENANT_ID', 'CLIENT_ID', 'CLIENT_SECRET', 'TEAMS_APP_ID'];
const CHANNEL_ENV = DM_ENV.concat(['TEAMS_TEAM_ID', 'TEAMS_CHANNEL_ID']);

function formatHours(hours) {
  const n = Number(hours) || 0;
  const rounded = Math.round(n * 10) / 10;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(1);
}

function personalMessage({ date, hours, publicUrl }) {
  const url = publicUrl || DEFAULT_PUBLIC_URL;
  return `오늘(${date}) 타임시트가 8시간 미만입니다. 현재 ${formatHours(hours)}시간. 5시 전에 입력을 마쳐 주세요.\n${url}`;
}

function withLabels(employees) {
  const counts = new Map();
  employees.forEach((employee) => {
    counts.set(employee.employeeName, (counts.get(employee.employeeName) || 0) + 1);
  });
  return employees.map((employee) => ({
    ...employee,
    label: counts.get(employee.employeeName) > 1
      ? `${employee.employeeName} (${employee.employeeCode})`
      : employee.employeeName,
  }));
}

function classify(employees) {
  const labeled = withLabels(employees.slice().sort((a, b) => a.employeeCode.localeCompare(b.employeeCode)));
  const groups = { met: [], missingEmail: [], sendFailed: [], incomplete: [] };
  labeled.forEach((employee) => {
    if (employee.hours >= 8) {
      groups.met.push(employee);
      return;
    }
    if (!employee.teamsUpn) {
      groups.missingEmail.push(employee);
      return;
    }
    if (employee.dmFailed && !employee.dmSent) {
      groups.sendFailed.push(employee);
      return;
    }
    groups.incomplete.push(employee);
  });
  return groups;
}

function channelMessage({ date, employees }) {
  const header = `${date} 타임시트`;
  if (!employees.length) return `${header}\n대상 직원 없음`;
  const groups = classify(employees);
  const lines = [header];
  if (groups.met.length) lines.push(`달성: ${groups.met.map((e) => e.label).join(', ')}`);
  if (groups.incomplete.length) {
    lines.push(`미달성: ${groups.incomplete.map((e) => `${e.label} (${formatHours(e.hours)}시간)`).join(', ')}`);
  }
  if (groups.missingEmail.length) lines.push(`메일 없음: ${groups.missingEmail.map((e) => e.label).join(', ')}`);
  if (groups.sendFailed.length) {
    lines.push(`발송 실패: ${groups.sendFailed.map((e) => `${e.label} (${formatHours(e.hours)}시간)`).join(', ')}`);
  }
  return lines.join('\n');
}

function claimAction(existing, nowMs) {
  if (!existing) return 'send';
  if (existing.status === 'sent') return 'skip';
  if (existing.status === 'sending') {
    const age = nowMs - new Date(existing.updatedAt).getTime();
    return age >= STALE_SENDING_MS ? 'send' : 'skip';
  }
  return 'send';
}

function missingEnv(slot, env) {
  const names = slot === '1700' ? CHANNEL_ENV : DM_ENV;
  return names.filter((name) => !env || !String(env[name] || '').trim());
}

async function loadRoster(date, models) {
  const employees = await models.Employee.find({ status: 'active' }).lean();
  const sums = await models.Timesheet.aggregate([
    {
      $project: {
        employeeCode: 1,
        hoursWorked: 1,
        day: { $dateToString: { format: '%Y-%m-%d', date: '$timesheetDate' } },
      },
    },
    { $match: { day: date } },
    { $group: { _id: '$employeeCode', hours: { $sum: '$hoursWorked' } } },
  ]);
  const hoursByCode = new Map(sums.map((row) => [row._id, row.hours]));
  const deliveries = await models.ReminderDelivery.find({
    date,
    slot: { $in: PERSONAL_SLOTS },
    status: { $in: ['sent', 'failed'] },
  }).lean();
  return employees
    .map((employee) => {
      const mine = deliveries.filter((row) => row.employeeCode === employee.employeeCode);
      return {
        employeeCode: employee.employeeCode,
        employeeName: employee.employeeName,
        teamsUpn: employee.teamsUpn || null,
        hours: hoursByCode.get(employee.employeeCode) || 0,
        dmSent: mine.some((row) => row.status === 'sent'),
        dmFailed: mine.some((row) => row.status === 'failed'),
      };
    })
    .sort((a, b) => a.employeeCode.localeCompare(b.employeeCode));
}

async function claim(models, key, nowMs) {
  const existing = await models.ReminderDelivery.findOne(key);
  if (claimAction(existing, nowMs) === 'skip') return null;
  if (!existing) {
    try {
      return await models.ReminderDelivery.create({ ...key, status: 'sending' });
    } catch (error) {
      if (error.code !== 11000) throw error;
      const raced = await models.ReminderDelivery.findOne(key);
      if (claimAction(raced, nowMs) === 'skip') return null;
      raced.status = 'sending';
      raced.error = undefined;
      raced.updatedAt = new Date(nowMs);
      await raced.save();
      return raced;
    }
  }
  existing.status = 'sending';
  existing.error = undefined;
  existing.updatedAt = new Date(nowMs);
  await existing.save();
  return existing;
}

async function mark(row, status, error) {
  row.status = status;
  row.error = error ? String(error.message || error).slice(0, 300) : undefined;
  await row.save();
}

async function runReminder({
  now,
  dryRun = false,
  env = process.env,
  models = {
    Employee: EmployeeModel,
    Timesheet: TimesheetModel,
    ReminderDelivery: ReminderDeliveryModel,
  },
  bot = null,
  output = (text) => {
    process.stdout.write(`${text}\n`);
  },
  logger,
}) {
  const slotInfo = reminderSlot(now);
  if (!slotInfo) return { exitCode: 0, reason: 'no-slot', text: '' };
  if (!isChicagoWeekday(slotInfo.date) || isUsFederalHoliday(slotInfo.date)) {
    return { exitCode: 0, reason: 'not-business-day', text: '' };
  }

  const roster = await loadRoster(slotInfo.date, models);
  const publicUrl = (env && env.TIMESHEET_PUBLIC_URL) || DEFAULT_PUBLIC_URL;

  if (slotInfo.slot !== '1700' && dryRun) {
    const lines = roster
      .filter((employee) => employee.hours < 8 && employee.teamsUpn)
      .map((employee) => personalMessage({ date: slotInfo.date, hours: employee.hours, publicUrl }));
    const text = lines.join('\n\n');
    output(text);
    return { exitCode: 0, reason: 'dry-run', text };
  }

  if (slotInfo.slot === '1700' && dryRun) {
    const text = channelMessage({ date: slotInfo.date, employees: roster });
    output(text);
    return { exitCode: 0, reason: 'dry-run', text };
  }

  const absent = missingEnv(slotInfo.slot, env);
  if (absent.length) {
    logger.error('Timesheet reminder is missing env', { missing: absent, slot: slotInfo.slot });
    return { exitCode: 1, reason: 'missing-env', text: '' };
  }

  const nowMs = now.getTime();
  if (slotInfo.slot === '1700') {
    const row = await claim(models, {
      date: slotInfo.date,
      slot: '1700',
      employeeCode: CHANNEL_KEY,
    }, nowMs);
    if (!row) return { exitCode: 0, reason: 'already-sent', text: '' };
    const text = channelMessage({ date: slotInfo.date, employees: roster });
    try {
      await bot.sendChannel({ text });
      await mark(row, 'sent');
      return { exitCode: 0, reason: 'channel-sent', text };
    } catch (error) {
      logger.error('Channel reminder failed', { message: error.message });
      await mark(row, 'failed', error);
      return { exitCode: 0, reason: 'channel-failed', text };
    }
  }

  for (const employee of roster) {
    if (employee.hours >= 8) continue;
    if (!employee.teamsUpn) {
      logger.info('Skipping employee without Teams email', { employeeCode: employee.employeeCode });
      continue;
    }
    const row = await claim(models, {
      date: slotInfo.date,
      slot: slotInfo.slot,
      employeeCode: employee.employeeCode,
    }, nowMs);
    if (!row) continue;
    try {
      await bot.sendDirect({
        upn: employee.teamsUpn,
        employeeCode: employee.employeeCode,
        text: personalMessage({ date: slotInfo.date, hours: employee.hours, publicUrl }),
      });
      await mark(row, 'sent');
    } catch (error) {
      logger.error('Direct reminder failed', {
        employeeCode: employee.employeeCode,
        message: error.message,
      });
      await mark(row, 'failed', error);
    }
  }
  return { exitCode: 0, reason: 'dm-complete', text: '' };
}

module.exports = {
  DEFAULT_PUBLIC_URL,
  formatHours,
  personalMessage,
  classify,
  channelMessage,
  claimAction,
  CHANNEL_KEY,
  PERSONAL_SLOTS,
  STALE_SENDING_MS,
  runReminder,
};
