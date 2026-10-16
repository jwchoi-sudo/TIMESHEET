const COLORS = [
  { key: 'blueberry', name: 'Blueberry', googleColorId: '9' },
  { key: 'peacock', name: 'Peacock', googleColorId: '7' },
  { key: 'basil', name: 'Basil', googleColorId: '10' },
  { key: 'banana', name: 'Banana', googleColorId: '5' },
  { key: 'tangerine', name: 'Tangerine', googleColorId: '6' },
  { key: 'tomato', name: 'Tomato', googleColorId: '11' },
  { key: 'flamingo', name: 'Flamingo', googleColorId: '4' },
  { key: 'grape', name: 'Grape', googleColorId: '3' },
  { key: 'graphite', name: 'Graphite', googleColorId: '8' },
];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_WORKS = ['중간감사', '기말감사', '재고실사'];

function cleanWork(name, max = 40) {
  const text = String(name || '').replace(/\s+/g, ' ').trim();
  if (!text || text.length > max) return '';
  return text;
}

function workChoices(saved, extra) {
  const names = [];
  const add = (name) => {
    const text = cleanWork(name && name.name ? name.name : name);
    if (!text || names.includes(text)) return;
    names.push(text);
  };
  DEFAULT_WORKS.forEach(add);
  (saved || []).forEach(add);
  add(extra);
  return names;
}

function googleColorId(key) {
  if (key === 'notice') return '1';
  const found = COLORS.find((color) => color.key === key);
  return found ? found.googleColorId : '10';
}

function colorKeyFromGoogle(colorId) {
  const found = COLORS.find((color) => color.googleColorId === String(colorId || ''));
  return found ? found.key : 'basil';
}

function eventTitle(clientAlias, projectName, employees) {
  const people = employees && employees.length ? ` (${employees.join(', ')})` : '';
  if (!clientAlias && !people) return projectName || '';
  return `${clientAlias} ${projectName}${people}`.trim();
}

function addDays(iso, count) {
  const date = new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

function splitContiguous(dates) {
  const sorted = [...new Set(dates)].sort();
  const groups = [];
  sorted.forEach((iso) => {
    const last = groups[groups.length - 1];
    if (last && addDays(last[last.length - 1], 1) === iso) last.push(iso);
    else groups.push([iso]);
  });
  return groups;
}

function dayLabel(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function formatRanges(dates) {
  if (!dates || dates.length === 0) return 'No days selected';
  return splitContiguous(dates)
    .map((group) => {
      if (group.length === 1) return dayLabel(group[0]);
      return `${dayLabel(group[0])} – ${dayLabel(group[group.length - 1])}`;
    })
    .join(', ');
}

function toGoogleEventBody({ summary, dates, color }) {
  const sorted = [...dates].sort();
  return {
    summary,
    start: { date: sorted[0] },
    end: { date: addDays(sorted[sorted.length - 1], 1) },
    colorId: googleColorId(color),
  };
}

function datesFromGoogleEvent(event) {
  const start = event && event.start;
  if (!start) return [];
  if (start.date) {
    const dates = [];
    let cursor = start.date;
    const end = event.end && event.end.date ? event.end.date : addDays(cursor, 1);
    while (cursor < end) {
      dates.push(cursor);
      cursor = addDays(cursor, 1);
    }
    return dates;
  }
  if (start.dateTime) return [start.dateTime.slice(0, 10)];
  return [];
}

function parseSummary(summary, clients, projects) {
  const match = String(summary || '').match(/^(.*) \(([^)]+)\)\s*$/);
  const head = match ? match[1] : String(summary || '');
  const employees = match
    ? match[2].split(',').map((part) => part.trim().toUpperCase()).filter(Boolean)
    : [];
  const aliases = [...clients].sort((a, b) => b.alias.length - a.alias.length);
  const client = aliases.find((row) => head === row.alias || head.startsWith(`${row.alias} `));
  if (!client) return { clientAlias: '', projectCode: '', employees };
  const remainder = head.slice(client.alias.length).trim();
  const projectList = [...projects].sort((a, b) => b.name.length - a.name.length);
  const project = projectList.find((row) => row.name === remainder);
  return {
    clientAlias: client.alias,
    projectCode: project ? project.code : '',
    employees,
  };
}

function planGoogleSync(schedule) {
  const ranges = splitContiguous(schedule.dates);
  const existing = schedule.googleEventIds || [];
  const actions = ranges.map((dates, index) => {
    const body = toGoogleEventBody({
      summary: schedule.summary,
      dates,
      color: schedule.color,
    });
    if (existing[index]) return { op: 'patch', eventId: existing[index], body };
    return { op: 'insert', body };
  });
  existing.slice(ranges.length).forEach((eventId) => {
    actions.push({ op: 'delete', eventId });
  });
  return actions;
}

function isRangeStart(iso, dates) {
  return splitContiguous(dates).some((group) => group[0] === iso);
}

function rangeLink(iso, dates) {
  const list = new Set(dates || []);
  const dow = new Date(`${iso}T12:00:00Z`).getUTCDay();
  const hasPrev = list.has(addDays(iso, -1));
  const hasNext = list.has(addDays(iso, 1));
  return {
    continued: hasPrev && dow !== 0,
    continues: hasNext && dow !== 6,
    edgeLeft: hasPrev && dow === 0,
    edgeRight: hasNext && dow === 6,
  };
}

function assignLanes(schedules) {
  const items = (schedules || []).map((item) => ({
    id: String(item._id || item.id),
    dates: [...new Set(item.dates || [])].filter(Boolean).sort(),
  })).filter((item) => item.dates.length);
  items.sort((a, b) => a.dates[0].localeCompare(b.dates[0]) || a.id.localeCompare(b.id));
  const laneEnds = [];
  const lanes = new Map();
  items.forEach((item) => {
    const start = item.dates[0];
    let lane = laneEnds.findIndex((end) => end < start);
    if (lane < 0) {
      lane = laneEnds.length;
      laneEnds.push(item.dates[item.dates.length - 1]);
    } else {
      laneEnds[lane] = item.dates[item.dates.length - 1];
    }
    lanes.set(item.id, lane);
  });
  return lanes;
}

function monthCells(cursor) {
  const [year, month] = cursor.split('-').map(Number);
  const lead = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells = Array.from({ length: lead }, () => null);
  const monthText = String(month).padStart(2, '0');
  for (let day = 1; day <= days; day += 1) {
    cells.push(`${year}-${monthText}-${String(day).padStart(2, '0')}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function monthGrid(cursor) {
  const cells = monthCells(cursor);
  const firstIndex = cells.findIndex(Boolean);
  const firstIso = cells[firstIndex];
  return cells.map((iso, index) => (
    iso
      ? { iso, outside: false }
      : { iso: addDays(firstIso, index - firstIndex), outside: true }
  ));
}

function shiftMonth(cursor, delta) {
  const [year, month] = cursor.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(cursor) {
  const [year, month] = cursor.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function todayIso(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((part) => part.type === 'year').value;
  const month = parts.find((part) => part.type === 'month').value;
  const day = parts.find((part) => part.type === 'day').value;
  return `${year}-${month}-${day}`;
}

function currentMonth(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);
  const year = parts.find((part) => part.type === 'year').value;
  const month = parts.find((part) => part.type === 'month').value;
  return `${year}-${month}`;
}

function normalizeScheduleInput(input) {
  const source = input || {};
  const clientAlias = String(source.clientAlias || '').trim().toUpperCase();
  const notice = cleanWork(source.notice, 80);
  const work = cleanWork(source.work);
  const rawEmployees = Array.isArray(source.employees)
    ? source.employees
    : String(source.employees || '').split(',');
  const employees = [...new Set(
    rawEmployees.map((item) => String(item).trim().toUpperCase()).filter((item) => item && item !== '-'),
  )];
  const rawDates = Array.isArray(source.dates) ? source.dates : String(source.dates || '').split(',');
  const dates = [...new Set(rawDates.map((item) => String(item).trim()).filter((item) => ISO_DATE.test(item)))].sort();
  const color = COLORS.some((item) => item.key === source.color) ? source.color : '';
  const inCharge = String(source.inCharge || '').trim().toUpperCase();
  if (notice || (!clientAlias && employees.length === 0)) {
    const label = notice || work;
    if (!label || dates.length === 0) {
      return { ok: false, error: 'Work and days are required for a notice.' };
    }
    return {
      ok: true,
      value: {
        clientAlias: '',
        projectCode: '',
        work: label,
        employees: [],
        dates,
        color: 'notice',
        inCharge: '',
      },
    };
  }
  if (!clientAlias || !work || employees.length === 0 || dates.length === 0 || !color) {
    return {
      ok: false,
      error: 'Client, work, at least one employee, days, and an in-charge are required.',
    };
  }
  return {
    ok: true,
    value: {
      clientAlias,
      projectCode: '',
      work,
      employees,
      dates,
      color,
      inCharge: employees.includes(inCharge) ? inCharge : '',
    },
  };
}

function orderEmployees(codes, inCharge, roster) {
  const aliasByCode = new Map();
  (roster || []).forEach((person) => {
    if (!person || !person.code) return;
    aliasByCode.set(String(person.code).toUpperCase(), person.alias || person.code);
  });
  const list = [...new Set(
    (codes || []).map((item) => String(item).trim().toUpperCase()).filter((item) => item && item !== '-'),
  )];
  const lead = String(inCharge || '').trim().toUpperCase();
  const isSjh = (code) => {
    const alias = String(aliasByCode.get(code) || code).toUpperCase();
    return alias === 'SJH' || code === 'SJH';
  };
  const head = list.includes(lead) ? [lead] : [];
  const tail = list.filter((code) => code !== lead && isSjh(code));
  const middle = list.filter((code) => code !== lead && !isSjh(code));
  return head.concat(middle, tail);
}

function employeeAliases(stored, roster) {
  const byCode = new Map();
  (roster || []).forEach((person) => {
    if (!person || !person.code) return;
    byCode.set(String(person.code).toUpperCase(), person.alias || person.code);
  });
  return (stored || []).map((value) => byCode.get(String(value).toUpperCase()) || value);
}

function projectLabel(projects, code) {
  const found = (projects || []).find((row) => (row.code || row.projectcode) === code);
  if (!found) return code || '';
  return found.name || found.projectdescription || code;
}

function asList(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (!value) return [];
  return [value];
}

function assignEmployeeColors(colorKeys, existing, employees, randomIndex) {
  const pick = typeof randomIndex === 'function'
    ? randomIndex
    : (length) => Math.floor(Math.random() * length);
  const usedKeys = new Set();
  const usedCodes = new Set();
  (existing || []).forEach((row) => {
    const key = String((row && row.key) || '').trim();
    const code = String((row && row.employeeCode) || '').trim().toUpperCase();
    if (!key || !code) return;
    usedKeys.add(key);
    usedCodes.add(code);
  });
  const free = (colorKeys || []).filter((key) => !usedKeys.has(key));
  const pending = [];
  (employees || []).forEach((person) => {
    const code = String((person && (person.code || person.employeeCode)) || '').trim().toUpperCase();
    if (!code || usedCodes.has(code) || pending.includes(code)) return;
    pending.push(code);
  });
  const created = [];
  pending.forEach((code) => {
    if (!free.length) return;
    const raw = pick(free.length);
    const index = Number.isInteger(raw) ? Math.min(free.length - 1, Math.max(0, raw)) : 0;
    created.push({ key: free.splice(index, 1)[0], employeeCode: code });
  });
  return created;
}

module.exports = {
  COLORS,
  googleColorId,
  colorKeyFromGoogle,
  eventTitle,
  splitContiguous,
  formatRanges,
  toGoogleEventBody,
  datesFromGoogleEvent,
  parseSummary,
  planGoogleSync,
  monthCells,
  monthGrid,
  shiftMonth,
  monthLabel,
  currentMonth,
  todayIso,
  isRangeStart,
  rangeLink,
  assignLanes,
  employeeAliases,
  normalizeScheduleInput,
  cleanWork,
  workChoices,
  DEFAULT_WORKS,
  projectLabel,
  asList,
  assignEmployeeColors,
  orderEmployees,
};
