const dataService = require('../services/dataService');
const store = require('../services/calendarScheduleStore');
const googleCalendar = require('../services/googleCalendarClient');
const {
  COLORS,
  asList,
  currentMonth,
  formatRanges,
  isRangeStart,
  monthCells,
  monthLabel,
  projectLabel,
  shiftMonth,
  todayIso,
  eventTitle,
  employeeAliases,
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

function blankDraft() {
  return {
    clientAlias: '',
    projectCode: '',
    employees: [],
    dates: [],
    color: 'basil',
  };
}

function draftFrom(source) {
  return {
    clientAlias: source.clientAlias || '',
    projectCode: source.projectCode || '',
    employees: asList(source.employees).map((item) => String(item).toUpperCase()),
    dates: asList(source.dates),
    color: source.color || 'basil',
  };
}

async function colorList(query) {
  const stored = await store.colorLabels();
  const keys = asList(query && query.colorKey);
  const names = asList(query && query.colorName);
  keys.forEach((key, index) => {
    const name = String(names[index] || '').trim();
    if (name) stored[key] = name;
  });
  return COLORS.map((color) => ({
    key: color.key,
    name: stored[color.key] || color.name,
  }));
}

function colorName(colors, key) {
  const found = colors.find((color) => color.key === key);
  return found ? found.name : key;
}

function queryHasDraft(query) {
  return Boolean(query.clientAlias || query.projectCode || query.employees || query.dates || query.color);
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

async function index(req, res, next) {
  try {
    const month = readMonth(req.query.month);
    const lists = await options();
    const colors = await colorList();
    const schedules = await store.list();
    const today = todayIso();
    const cells = monthCells(month).map((iso) => ({
      iso,
      day: iso ? Number(iso.slice(-2)) : null,
      today: iso === today,
      ...(iso ? dayMeta(iso) : { letter: '', kind: '', label: '' }),
      events: iso
        ? schedules
          .filter((item) => (item.dates || []).includes(iso))
          .map((item) => ({
            id: item._id,
            title: store.summaryFor(item, lists.projects, lists.employees),
            color: item.color,
            colorName: colorName(colors, item.color),
            showLabel: isRangeStart(iso, item.dates),
          }))
        : [],
    }));
    const rows = schedules.map((item) => ({
      id: item._id,
      title: store.summaryFor(item, lists.projects, lists.employees),
      when: formatRanges(item.dates || []),
      status: item.status,
      color: item.color,
      colorName: colorName(colors, item.color),
      canRemove: item.status === 'staged',
    }));
    res.render('calendar/index', {
      month,
      prevMonth: shiftMonth(month, -1),
      nextMonth: shiftMonth(month, 1),
      todayMonth: currentMonth(),
      monthLabel: monthLabel(month),
      weekdays: WEEKDAYS,
      cells,
      rows,
      colors,
      counts: {
        staged: rows.filter((row) => row.status === 'staged').length,
        changed: rows.filter((row) => row.status === 'changed').length,
        calendar: rows.filter((row) => row.status === 'calendar').length,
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
    const colors = await colorList(req.query);
    const draft = queryHasDraft(req.query) ? draftFrom(req.query) : blankDraft();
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
      title: draft.clientAlias && draft.projectCode
        ? eventTitle(
          draft.clientAlias,
          projectLabel(lists.projects, draft.projectCode),
          employeeAliases(draft.employees, lists.employees),
        )
        : 'Client Project (initials)',
      saveLabel: 'Stage schedule',
      colors,
      ...lists,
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
    const colors = await colorList(req.query);
    const fallback = draftFrom(doc);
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
      scheduleId: doc._id,
      title: store.summaryFor({ ...doc.toObject(), ...draft, rawSummary: '' }, lists.projects, lists.employees),
      saveLabel: doc.status === 'staged' ? 'Update staged' : 'Save edit',
      colors,
      ...lists,
    });
  } catch (error) {
    return next(error);
  }
}

async function create(req, res, next) {
  try {
    await store.saveColorLabels(req.body.colorKey, req.body.colorName);
    await store.create(req.body);
    req.flash('success', 'Schedule staged.');
    return res.redirect('/calendar');
  } catch (error) {
    return fail(req, res, next, error, '/calendar/new');
  }
}

async function update(req, res, next) {
  try {
    await store.saveColorLabels(req.body.colorKey, req.body.colorName);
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
    req.flash('success', 'Staged schedule removed.');
    return res.redirect('/calendar');
  } catch (error) {
    return fail(req, res, next, error, '/calendar');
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
    const count = await store.applyAll(lists.projects, lists.employees);
    let message = `${count} schedules were written to Google Calendar.`;
    if (count === 0) message = 'Nothing is waiting to be written.';
    if (count === 1) message = '1 schedule was written to Google Calendar.';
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
  importEvents,
  apply,
};
