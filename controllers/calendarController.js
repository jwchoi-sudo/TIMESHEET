const dataService = require('../services/dataService');
const store = require('../services/calendarScheduleStore');
const googleCalendar = require('../services/googleCalendarClient');
const {
  COLORS,
  asList,
  currentMonth,
  formatRanges,
  isRangeStart,
  rangeLink,
  assignLanes,
  monthCells,
  monthGrid,
  monthLabel,
  shiftMonth,
  todayIso,
  eventTitle,
  employeeAliases,
  orderEmployees,
  workChoices,
} = require('../services/calendarSchedule');

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEK_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function dayMeta(iso) {
  const parts = iso.split('-').map(Number);
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const dow = date.getUTCDay();
  let kind = '';
  if (dow === 0) kind = 'is-sun';
  if (dow === 6) kind = 'is-sat';
  return {
    letter: WEEK_LETTERS[dow],
    kind,
    label: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
  };
}

function presentClients(list) {
  return (list || [])
    .map((row) => ({
      alias: String(row.clientalias || row.alias || '').trim().toUpperCase(),
      name: row.clientname || row.name || '',
    }))
    .filter((row) => row.alias && row.alias !== 'ALIAS');
}

function presentProjects(list) {
  return (list || [])
    .map((row) => ({
      code: row.projectcode || row.code || '',
      name: row.projectdescription || row.name || '',
    }))
    .filter((row) => row.code);
}

function presentEmployees(list) {
  return (list || [])
    .map((row) => {
      const code = String(row.employeecode || row.code || '').trim().toUpperCase();
      const alias = String(row.employeename || row.employeeName || row.alias || row.name || '').trim();
      return { code, alias: alias && alias !== '-' ? alias : code };
    })
    .filter((row) => row.code && row.code !== 'CODE' && row.code !== '-');
}

function readMonth(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}$/.test(value) ? value : currentMonth();
}

function blankDraft(colors) {
  return {
    clientAlias: '',
    projectCode: '',
    work: '',
    notice: '',
    employees: [],
    dates: [],
    color: colors && colors[0] ? colors[0].key : 'basil',
    inCharge: '',
  };
}

function draftFrom(source) {
  const isNotice = source.color === 'notice';
  const notice = String(source.notice || '').trim() || (isNotice ? source.work || '' : '');
  return {
    clientAlias: source.clientAlias || '',
    projectCode: source.projectCode || '',
    work: isNotice ? '' : (source.work || ''),
    notice,
    employees: asList(source.employees).map((item) => String(item).toUpperCase()),
    dates: asList(source.dates),
    color: source.color || 'basil',
    inCharge: String(source.inCharge || '').trim().toUpperCase(),
  };
}

function previewTitle(draft, employees) {
  if (draft.notice) return draft.notice;
  if (!draft.work) return 'Client 업무 (initials)';
  return eventTitle(draft.clientAlias, draft.work, employeeAliases(draft.employees, employees));
}

async function employeeColors(employees) {
  const assignments = await store.ensureEmployeeColors(employees);
  const aliasByCode = new Map(employees.map((person) => [person.code, person.alias]));
  return COLORS.reduce((list, color) => {
    const assigned = assignments.find((row) => row.key === color.key);
    const alias = assigned ? aliasByCode.get(assigned.employeeCode) : '';
    if (!alias) return list;
    list.push({ key: color.key, name: alias, code: assigned.employeeCode });
    return list;
  }, []);
}

function colorName(colors, key) {
  const found = colors.find((color) => color.key === key);
  if (found) return found.name;
  if (key === 'notice') return '공지';
  const known = COLORS.find((color) => color.key === key);
  return known ? known.name : key;
}

function queryHasDraft(query) {
  return Boolean(
    query.clientAlias || query.work || query.notice || query.employees || query.dates || query.color || query.inCharge,
  );
}

function tintEmployees(employees, colors) {
  const byCode = new Map(colors.map((color) => [color.code, color.key]));
  return employees.map((person) => ({
    ...person,
    color: byCode.get(person.code) || '',
  }));
}

function inferInCharge(draft, colors) {
  if (draft.inCharge && draft.employees.includes(draft.inCharge)) return draft.inCharge;
  const match = colors.find((color) => color.key === draft.color && draft.employees.includes(color.code));
  return match ? match.code : '';
}

async function applyInCharge(body) {
  const lists = await options();
  const colors = await employeeColors(lists.employees);
  const selected = asList(body.employees)
    .map((item) => String(item).trim().toUpperCase())
    .filter((item) => item && item !== '-');
  const clientAlias = String(body.clientAlias || '').trim();
  if (!clientAlias && selected.length === 0) {
    body.clientAlias = '';
    body.employees = [];
    body.inCharge = '';
    body.color = 'notice';
    return body;
  }
  let inCharge = String(body.inCharge || '').trim().toUpperCase();
  if (!selected.includes(inCharge)) inCharge = selected[0] || '';
  const assigned = colors.find((color) => color.code === inCharge);
  body.inCharge = inCharge;
  body.employees = orderEmployees(selected, inCharge, lists.employees);
  if (assigned) body.color = assigned.key;
  return body;
}

async function formWorks(extra) {
  const saved = await store.listWorkNames();
  return workChoices(saved, extra);
}

async function options() {
  const [employees, clients, projects] = await Promise.all([
    dataService.getEmployees(),
    dataService.getClients(),
    Promise.resolve(dataService.getProjects()),
  ]);
  return {
    employees: presentEmployees(employees),
    clients: presentClients(clients),
    projects: presentProjects(projects),
  };
}

function fail(req, res, next, error, redirectTo) {
  if (error && error.statusCode && error.statusCode < 500) {
    req.flash('error', error.message);
    return res.redirect(redirectTo);
  }
  return next(error);
}

function presentRows(schedules, month, lists, colors) {
  return schedules
    .filter((item) => (item.dates || []).some((iso) => iso.slice(0, 7) === month))
    .map((item) => ({
      id: item._id,
      title: store.summaryFor(item, lists.projects, lists.employees),
      when: formatRanges(item.dates || []),
      sortKey: [...(item.dates || [])].sort()[0] || '',
      status: item.status,
      color: item.color,
      colorName: colorName(colors, item.color),
    }))
    .sort((left, right) => left.sortKey.localeCompare(right.sortKey) || left.title.localeCompare(right.title));
}

function dayEvents(schedules, iso, lanes, lists, colors) {
  const present = schedules
    .filter((item) => (item.dates || []).includes(iso))
    .map((item) => ({ item, lane: lanes.get(String(item._id)) || 0 }));
  if (!present.length) return [];
  const maxLane = present.reduce((max, row) => Math.max(max, row.lane), 0);
  const byLane = new Map(present.map((row) => [row.lane, row.item]));
  const slots = [];
  for (let lane = 0; lane <= maxLane; lane += 1) {
    const item = byLane.get(lane);
    if (!item) {
      slots.push({ spacer: true });
      continue;
    }
    const link = rangeLink(iso, item.dates || []);
    slots.push({
      spacer: false,
      id: item._id,
      title: store.summaryFor(item, lists.projects, lists.employees),
      color: item.color,
      colorName: colorName(colors, item.color),
      showLabel: isRangeStart(iso, item.dates) || link.edgeLeft,
      continues: link.continues,
      continued: link.continued,
      edgeLeft: link.edgeLeft,
      edgeRight: link.edgeRight,
    });
  }
  return slots;
}

async function index(req, res, next) {
  try {
    const month = readMonth(req.query.month);
    const lists = await options();
    const colors = await employeeColors(lists.employees);
    let syncError = '';
    if (googleCalendar.isConfigured()) {
      try {
        await store.importMonth(month, lists.clients, lists.projects);
      } catch (error) {
        syncError = error && error.statusCode && error.statusCode < 500
          ? error.message
          : 'Google Calendar could not be synced. Saved schedules are still shown.';
      }
    }
    const schedules = await store.list();
    const lanes = assignLanes(schedules);
    const today = todayIso();
    const cells = monthGrid(month).map((cell) => ({
      iso: cell.iso,
      outside: cell.outside,
      day: Number(cell.iso.slice(-2)),
      today: cell.iso === today,
      ...dayMeta(cell.iso),
      events: dayEvents(schedules, cell.iso, lanes, lists, colors),
    }));
    const rows = presentRows(schedules, month, lists, colors);
    const stagingRows = rows.filter((row) => row.status === 'staged' || row.status === 'changed');
    const calendarRows = rows.filter((row) => row.status === 'calendar');
    const pending = schedules.filter((item) => item.status === 'staged' || item.status === 'changed').length;
    res.render('calendar/index', {
      month,
      prevMonth: shiftMonth(month, -1),
      nextMonth: shiftMonth(month, 1),
      todayMonth: currentMonth(),
      monthLabel: monthLabel(month),
      weekdays: WEEKDAYS,
      cells,
      stagingRows,
      calendarRows,
      pending,
      syncError,
      colors,
      counts: {
        staged: stagingRows.filter((row) => row.status === 'staged').length,
        changed: stagingRows.filter((row) => row.status === 'changed').length,
        calendar: calendarRows.length,
      },
      googleConfigured: googleCalendar.isConfigured(),
    });
  } catch (error) {
    next(error);
  }
}

async function newForm(req, res, next) {
  try {
    const lists = await options();
    const colors = await employeeColors(lists.employees);
    const draft = queryHasDraft(req.query) ? draftFrom(req.query) : blankDraft(colors);
    const month = readMonth(req.query.month);
    res.render('calendar/form', {
      mode: 'new',
      action: '/calendar',
      month,
      prevMonth: shiftMonth(month, -1),
      nextMonth: shiftMonth(month, 1),
      todayMonth: currentMonth(),
      monthLabel: monthLabel(month),
      weekdays: WEEKDAYS,
      cells: monthCells(month),
      today: todayIso(),
      draft,
      works: await formWorks(draft.work),
      title: previewTitle(draft, lists.employees),
      saveLabel: 'Stage schedule',
      ...lists,
      employees: tintEmployees(lists.employees, colors),
    });
  } catch (error) {
    next(error);
  }
}

async function editForm(req, res, next) {
  try {
    const doc = await store.findById(req.params.id);
    if (!doc) {
      req.flash('error', 'Schedule not found.');
      return res.redirect('/calendar');
    }
    const lists = await options();
    const colors = await employeeColors(lists.employees);
    const fallback = draftFrom(doc);
    fallback.inCharge = inferInCharge(fallback, colors);
    const draft = queryHasDraft(req.query) ? draftFrom(req.query) : fallback;
    const month = readMonth(req.query.month || (draft.dates[0] ? draft.dates[0].slice(0, 7) : ''));
    return res.render('calendar/form', {
      mode: 'edit',
      action: `/calendar/${doc._id}`,
      month,
      prevMonth: shiftMonth(month, -1),
      nextMonth: shiftMonth(month, 1),
      todayMonth: currentMonth(),
      monthLabel: monthLabel(month),
      weekdays: WEEKDAYS,
      cells: monthCells(month),
      today: todayIso(),
      draft,
      works: await formWorks(draft.work),
      scheduleId: doc._id,
      title: store.summaryFor({ ...doc.toObject(), ...draft, rawSummary: '' }, lists.projects, lists.employees),
      saveLabel: doc.status === 'staged' ? 'Update staged' : 'Save edit',
      ...lists,
      employees: tintEmployees(lists.employees, colors),
    });
  } catch (error) {
    return next(error);
  }
}

async function create(req, res, next) {
  try {
    await applyInCharge(req.body);
    await store.create(req.body);
    req.flash('success', 'Schedule staged.');
    return res.redirect('/calendar');
  } catch (error) {
    return fail(req, res, next, error, '/calendar/new');
  }
}

async function update(req, res, next) {
  try {
    await applyInCharge(req.body);
    await store.update(req.params.id, req.body);
    req.flash('success', 'Schedule saved.');
    return res.redirect('/calendar');
  } catch (error) {
    return fail(req, res, next, error, `/calendar/${req.params.id}/edit`);
  }
}

async function remove(req, res, next) {
  try {
    await store.remove(req.params.id);
    req.flash('success', 'Schedule removed.');
    return res.redirect(`/calendar?month=${readMonth(req.body.month)}`);
  } catch (error) {
    return fail(req, res, next, error, '/calendar');
  }
}

async function addWork(req, res, next) {
  try {
    const name = await store.ensureWork(req.body.name);
    if (!name) return res.status(400).json({ ok: false, error: 'Work name is required.' });
    return res.json({ ok: true, name });
  } catch (error) {
    return next(error);
  }
}

async function importEvents(req, res, next) {
  try {
    const month = readMonth(req.body.month);
    const lists = await options();
    const created = await store.importMonth(month, lists.clients, lists.projects);
    req.flash('success', created === 1 ? 'Imported 1 schedule.' : `Imported ${created} schedules.`);
    return res.redirect(`/calendar?month=${month}`);
  } catch (error) {
    const month = readMonth(req.body.month);
    return fail(req, res, next, error, `/calendar?month=${month}`);
  }
}

async function apply(req, res, next) {
  try {
    const month = readMonth(req.body.month);
    const lists = await options();
    const imported = await store.importMonth(month, lists.clients, lists.projects);
    const count = await store.applyAll(lists.projects, lists.employees);
    let message = `${count} schedules were written to Google Calendar.`;
    if (count === 0) message = 'Nothing is waiting to be written.';
    if (count === 1) message = '1 schedule was written to Google Calendar.';
    if (imported > 0) {
      const synced = imported === 1 ? 'Synced 1 schedule' : `Synced ${imported} schedules`;
      message = `${synced} from Google Calendar. ${message}`;
    }
    req.flash('success', message);
    return res.redirect(`/calendar?month=${month}`);
  } catch (error) {
    const month = readMonth(req.body.month);
    return fail(req, res, next, error, `/calendar?month=${month}`);
  }
}

module.exports = {
  index,
  newForm,
  editForm,
  create,
  update,
  remove,
  addWork,
  importEvents,
  apply,
};
