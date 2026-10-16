const moment = require('moment-timezone');
const AppError = require('../utils/AppError');
const CalendarScheduleModel = require('../model/calendarSchedule');
const CalendarColorLabelModel = require('../model/calendarColorLabel');
const googleCalendarClient = require('./googleCalendarClient');
const {
  COLORS,
  normalizeScheduleInput,
  eventTitle,
  projectLabel,
  datesFromGoogleEvent,
  parseSummary,
  colorKeyFromGoogle,
  employeeAliases,
  asList,
} = require('./calendarSchedule');

function createCalendarStore({ CalendarSchedule, googleCalendar, ColorLabel }) {
  async function create(input) {
    const normalized = normalizeScheduleInput(input);
    if (!normalized.ok) throw new AppError(normalized.error, 400);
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
    doc.employees = normalized.value.employees;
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
      throw new AppError('Only a staged schedule can be removed before it is on the calendar.', 400);
    }
    await doc.deleteOne();
  }

  function summaryFor(doc, projects, roster) {
    if (doc.rawSummary && !doc.projectCode) return doc.rawSummary;
    return eventTitle(
      doc.clientAlias,
      projectLabel(projects, doc.projectCode),
      employeeAliases(doc.employees, roster),
    );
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

  async function importMonth(month, clients, projects) {
    if (!googleCalendar.isConfigured()) {
      throw new AppError('Google Calendar is not connected. Add the Google credentials, then import again.', 400);
    }
    const start = moment.tz(`${month}-01`, 'YYYY-MM-DD', 'America/Chicago').startOf('day');
    const timeMin = start.toISOString();
    const timeMax = start.clone().add(1, 'month').toISOString();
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

  async function colorLabels() {
    if (!ColorLabel) return {};
    const rows = await ColorLabel.find({});
    const labels = {};
    rows.forEach((row) => {
      if (row.key && row.label) labels[row.key] = row.label;
    });
    return labels;
  }

  async function saveColorLabels(keys, names) {
    if (!ColorLabel) return;
    const keyList = asList(keys);
    const nameList = asList(names);
    const known = new Set(COLORS.map((color) => color.key));
    for (let i = 0; i < keyList.length; i += 1) {
      const key = String(keyList[i] || '').trim();
      if (!known.has(key)) continue;
      const fallback = COLORS.find((color) => color.key === key).name;
      const label = String(nameList[i] || '').trim().slice(0, 24) || fallback;
      await ColorLabel.findOneAndUpdate({ key }, { label }, { upsert: true });
    }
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
    colorLabels,
    saveColorLabels,
  };
}

module.exports = createCalendarStore({
  CalendarSchedule: CalendarScheduleModel,
  googleCalendar: googleCalendarClient,
  ColorLabel: CalendarColorLabelModel,
});
module.exports.createCalendarStore = createCalendarStore;
