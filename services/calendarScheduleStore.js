const moment = require('moment-timezone');
const AppError = require('../utils/AppError');
const CalendarScheduleModel = require('../model/calendarSchedule');
const CalendarColorLabelModel = require('../model/calendarColorLabel');
const CalendarWorkModel = require('../model/calendarWork');
const googleCalendarClient = require('./googleCalendarClient');
const {
  COLORS,
  normalizeScheduleInput,
  cleanWork,
  eventTitle,
  projectLabel,
  datesFromGoogleEvent,
  parseSummary,
  colorKeyFromGoogle,
  employeeAliases,
  assignEmployeeColors,
  orderEmployees,
} = require('./calendarSchedule');

function createCalendarStore({ CalendarSchedule, googleCalendar, ColorLabel, Work }) {
  async function create(input) {
    const normalized = normalizeScheduleInput(input);
    if (!normalized.ok) throw new AppError(normalized.error, 400);
    await ensureWork(normalized.value.work);
    return CalendarSchedule.create({
      ...normalized.value,
      status: 'staged',
      googleEventIds: [],
      rawSummary: '',
    });
  }

  async function update(id, input) {
    const doc = await CalendarSchedule.findById(id);
    if (!doc) throw new AppError('Schedule not found.', 404);
    const normalized = normalizeScheduleInput(input);
    if (!normalized.ok) throw new AppError(normalized.error, 400);
    doc.clientAlias = normalized.value.clientAlias;
    doc.projectCode = normalized.value.projectCode;
    doc.work = normalized.value.work;
    await ensureWork(normalized.value.work);
    doc.employees = normalized.value.employees;
    doc.inCharge = normalized.value.inCharge;
    doc.dates = normalized.value.dates;
    doc.color = normalized.value.color;
    doc.rawSummary = '';
    if (doc.status !== 'staged') doc.status = 'changed';
    await doc.save();
    return doc;
  }

  async function remove(id) {
    const doc = await CalendarSchedule.findById(id);
    if (!doc) throw new AppError('Schedule not found.', 404);
    if (doc.status !== 'staged') {
      if (!googleCalendar.isConfigured()) {
        throw new AppError('Google Calendar is not connected. Connect it before removing a schedule that is already on the calendar.', 400);
      }
      await googleCalendar.syncSchedule({
        summary: doc.rawSummary || 'Schedule',
        color: doc.color || 'basil',
        dates: [],
        googleEventIds: doc.googleEventIds || [],
      });
    }
    await doc.deleteOne();
  }

  function summaryFor(doc, projects, roster) {
    const people = employeeAliases(orderEmployees(doc.employees, doc.inCharge, roster), roster);
    if (doc.work) return eventTitle(doc.clientAlias, doc.work, people);
    if (doc.rawSummary && !doc.projectCode) return doc.rawSummary;
    return eventTitle(doc.clientAlias, projectLabel(projects, doc.projectCode), people);
  }

  async function listWorkNames() {
    const names = [];
    if (Work) {
      const rows = await Work.find({});
      rows.forEach((row) => names.push(row.name));
    }
    if (CalendarSchedule.distinct) {
      const used = await CalendarSchedule.distinct('work');
      (used || []).forEach((name) => names.push(name));
    }
    return names;
  }

  async function ensureWork(name) {
    const text = cleanWork(name);
    if (!text || !Work) return text;
    await Work.findOneAndUpdate({ name: text }, { name: text }, { upsert: true });
    return text;
  }

  async function applyAll(projects, roster) {
    if (!googleCalendar.isConfigured()) {
      throw new AppError('Google Calendar is not connected. Add the Google credentials, then apply again.', 400);
    }
    const pending = await CalendarSchedule.find({ status: { $in: ['staged', 'changed'] } });
    for (let i = 0; i < pending.length; i += 1) {
      const doc = pending[i];
      const ids = await googleCalendar.syncSchedule({
        summary: summaryFor(doc, projects, roster),
        color: doc.color,
        dates: doc.dates,
        googleEventIds: doc.googleEventIds || [],
      });
      doc.googleEventIds = ids;
      doc.status = 'calendar';
      await doc.save();
    }
    return pending.length;
  }

  function importBounds(month, schedules) {
    const start = moment.tz(`${month}-01`, 'YYYY-MM-DD', 'America/Chicago').startOf('day');
    let end = start.clone().add(1, 'month');
    (schedules || []).forEach((item) => {
      (item.dates || []).forEach((iso) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
        const next = moment.tz(iso, 'YYYY-MM-DD', 'America/Chicago').add(1, 'day').startOf('day');
        if (next.isAfter(end)) end = next;
      });
    });
    return { timeMin: start.toISOString(), timeMax: end.toISOString() };
  }

  async function importMonth(month, clients, projects) {
    if (!googleCalendar.isConfigured()) {
      throw new AppError('Google Calendar is not connected. Add the Google credentials, then import again.', 400);
    }
    const schedules = await CalendarSchedule.find({});
    const { timeMin, timeMax } = importBounds(month, schedules);
    const events = await googleCalendar.listEvents(timeMin, timeMax);
    let created = 0;
    for (let i = 0; i < events.length; i += 1) {
      const event = events[i];
      if (!event || event.status === 'cancelled' || !event.id) continue;
      const dates = datesFromGoogleEvent(event);
      if (dates.length === 0) continue;
      const existing = await CalendarSchedule.findOne({ googleEventIds: event.id });
      if (existing) continue;
      const parsed = parseSummary(event.summary || '', clients, projects);
      await CalendarSchedule.create({
        clientAlias: parsed.clientAlias,
        projectCode: parsed.projectCode,
        employees: parsed.employees,
        dates,
        color: colorKeyFromGoogle(event.colorId),
        status: 'calendar',
        googleEventIds: [event.id],
        rawSummary: event.summary || '',
      });
      created += 1;
    }
    return created;
  }

  async function list() {
    return CalendarSchedule.find({}).sort({ updatedAt: -1 });
  }

  async function ensureEmployeeColors(employees, randomIndex) {
    if (!ColorLabel) return [];
    const rows = await ColorLabel.find({});
    const existing = rows
      .filter((row) => row.key && row.employeeCode)
      .map((row) => ({
        key: row.key,
        employeeCode: String(row.employeeCode).toUpperCase(),
      }));
    const created = assignEmployeeColors(
      COLORS.map((color) => color.key),
      existing,
      employees,
      randomIndex,
    );
    await Promise.all(created.map((row) => ColorLabel.findOneAndUpdate(
      { key: row.key },
      { employeeCode: row.employeeCode },
      { upsert: true },
    )));
    return existing.concat(created);
  }

  async function findById(id) {
    return CalendarSchedule.findById(id);
  }

  return {
    create,
    update,
    remove,
    applyAll,
    importMonth,
    list,
    findById,
    summaryFor,
    listWorkNames,
    ensureWork,
    ensureEmployeeColors,
  };
}

module.exports = createCalendarStore({
  CalendarSchedule: CalendarScheduleModel,
  googleCalendar: googleCalendarClient,
  ColorLabel: CalendarColorLabelModel,
  Work: CalendarWorkModel,
});
module.exports.createCalendarStore = createCalendarStore;
