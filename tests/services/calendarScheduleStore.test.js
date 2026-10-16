const { createCalendarStore } = require('../../services/calendarScheduleStore');

function doc(data) {
  return {
    ...data,
    save: jest.fn(async function save() { return this; }),
    deleteOne: jest.fn(async () => {}),
  };
}

function memoryModel(seed) {
  const rows = seed.map((item) => doc(item));
  return {
    rows,
    find: jest.fn(async (query) => {
      if (query && query.status && query.status.$in) {
        return rows.filter((row) => query.status.$in.includes(row.status));
      }
      return rows;
    }),
    findById: jest.fn(async (id) => rows.find((row) => row._id === id) || null),
    findOne: jest.fn(async (query) => (
      rows.find((row) => (row.googleEventIds || []).includes(query.googleEventIds)) || null
    )),
    create: jest.fn(async (data) => {
      const created = doc({ _id: `new-${rows.length + 1}`, ...data });
      rows.push(created);
      return created;
    }),
  };
}

const projects = [{ code: '100', name: 'Audit' }];

describe('calendarScheduleStore', () => {
  it('stages a new schedule', async () => {
    const model = memoryModel([]);
    const store = createCalendarStore({ CalendarSchedule: model, googleCalendar: { isConfigured: () => false } });
    const created = await store.create({
      clientAlias: 'dcs_al',
      work: '중간감사',
      employees: 'SJH',
      dates: '2026-10-19',
      color: 'basil',
    });
    expect(created.status).toBe('staged');
    expect(created.clientAlias).toBe('DCS_AL');
    expect(created.employees).toEqual(['SJH']);
  });

  it('marks an on-calendar schedule as changed when it is edited', async () => {
    const model = memoryModel([{
      _id: '1',
      clientAlias: 'DIA',
      projectCode: '101',
      employees: ['JWC'],
      dates: ['2026-11-02'],
      color: 'blueberry',
      status: 'calendar',
      googleEventIds: ['evt-1'],
    }]);
    const store = createCalendarStore({ CalendarSchedule: model, googleCalendar: {} });
    const updated = await store.update('1', {
      clientAlias: 'DIA',
      work: '중간감사',
      employees: ['JWC', 'WHJ'],
      dates: ['2026-11-02', '2026-11-03'],
      color: 'blueberry',
    });
    expect(updated.status).toBe('changed');
    expect(updated.employees).toEqual(['JWC', 'WHJ']);
  });

  it('removes a staged schedule without calling Google', async () => {
    const model = memoryModel([{
      _id: '1',
      status: 'staged',
      dates: ['2026-11-02'],
      googleEventIds: [],
    }]);
    const googleCalendar = { isConfigured: () => true, syncSchedule: jest.fn() };
    const store = createCalendarStore({ CalendarSchedule: model, googleCalendar });
    await store.remove('1');
    expect(googleCalendar.syncSchedule).not.toHaveBeenCalled();
    expect(model.rows[0].deleteOne).toHaveBeenCalled();
  });

  it('removes an on-calendar schedule from Google and locally', async () => {
    const model = memoryModel([{
      _id: '1',
      status: 'calendar',
      color: 'basil',
      dates: ['2026-11-02'],
      googleEventIds: ['evt-1'],
      rawSummary: 'DIA Review',
    }]);
    const googleCalendar = {
      isConfigured: () => true,
      syncSchedule: jest.fn(async () => []),
    };
    const store = createCalendarStore({ CalendarSchedule: model, googleCalendar });
    await store.remove('1');
    expect(googleCalendar.syncSchedule).toHaveBeenCalledWith(expect.objectContaining({
      dates: [],
      googleEventIds: ['evt-1'],
    }));
    expect(model.rows[0].deleteOne).toHaveBeenCalled();
  });

  it('writes pending schedules and stores the Google event ids', async () => {
    const model = memoryModel([{
      _id: '1',
      clientAlias: 'DCS_AL',
      projectCode: '100',
      employees: ['SJH'],
      dates: ['2026-10-19', '2026-10-20'],
      color: 'basil',
      status: 'staged',
      googleEventIds: [],
    }]);
    const googleCalendar = {
      isConfigured: () => true,
      syncSchedule: jest.fn(async () => ['evt-new']),
    };
    const store = createCalendarStore({ CalendarSchedule: model, googleCalendar });
    const count = await store.applyAll(projects);
    expect(count).toBe(1);
    expect(googleCalendar.syncSchedule).toHaveBeenCalledWith(expect.objectContaining({
      summary: 'DCS_AL Audit (SJH)',
    }));
    expect(model.rows[0].status).toBe('calendar');
    expect(model.rows[0].googleEventIds).toEqual(['evt-new']);
  });

  it('imports a new Google event and skips one already stored', async () => {
    const model = memoryModel([{
      _id: '1',
      googleEventIds: ['known'],
      dates: ['2026-11-02'],
      status: 'calendar',
    }]);
    const googleCalendar = {
      isConfigured: () => true,
      listEvents: jest.fn(async () => ([
        {
          id: 'known',
          summary: 'DIA Review (JWC)',
          colorId: '9',
          start: { date: '2026-11-02' },
          end: { date: '2026-11-03' },
        },
        {
          id: 'fresh',
          summary: 'DIA Review (WHJ)',
          colorId: '9',
          start: { date: '2026-11-04' },
          end: { date: '2026-11-05' },
        },
      ])),
    };
    const store = createCalendarStore({ CalendarSchedule: model, googleCalendar });
    const created = await store.importMonth('2026-11', [{ alias: 'DIA', name: 'DIA USA CORP' }], [
      { code: '101', name: 'Review' },
    ]);
    expect(created).toBe(1);
    expect(model.rows).toHaveLength(2);
    expect(model.rows[1].clientAlias).toBe('DIA');
    expect(model.rows[1].googleEventIds).toEqual(['fresh']);
  });

  it('imports through the latest stored schedule when that day is after the month', async () => {
    const moment = require('moment-timezone');
    const model = memoryModel([{
      _id: '1',
      googleEventIds: ['known'],
      dates: ['2026-12-02'],
      status: 'calendar',
    }]);
    const googleCalendar = {
      isConfigured: () => true,
      listEvents: jest.fn(async () => []),
    };
    const store = createCalendarStore({ CalendarSchedule: model, googleCalendar });
    await store.importMonth('2026-10', [], []);
    const start = moment.tz('2026-10-01', 'YYYY-MM-DD', 'America/Chicago').startOf('day').toISOString();
    const end = moment.tz('2026-12-03', 'YYYY-MM-DD', 'America/Chicago').startOf('day').toISOString();
    expect(googleCalendar.listEvents).toHaveBeenCalledWith(start, end);
  });

  it('assigns a free color once and keeps that employee on the same color', async () => {
    const rows = [{ key: 'basil', employeeCode: 'SJH' }];
    const ColorLabel = {
      find: jest.fn(async () => rows.map((row) => ({ ...row }))),
      findOneAndUpdate: jest.fn(async (query, update) => {
        const row = { key: query.key, employeeCode: update.employeeCode };
        rows.push(row);
        return row;
      }),
    };
    const store = createCalendarStore({
      CalendarSchedule: memoryModel([]),
      googleCalendar: {},
      ColorLabel,
    });
    const first = await store.ensureEmployeeColors(
      [{ code: 'SJH' }, { code: 'YSS' }],
      () => 0,
    );
    const second = await store.ensureEmployeeColors(
      [{ code: 'SJH' }, { code: 'YSS' }],
      () => 0,
    );
    expect(first.map((row) => row.employeeCode)).toEqual(['SJH', 'YSS']);
    expect(first[0].key).toBe('basil');
    expect(first[1].key).not.toBe('basil');
    expect(second).toEqual(first);
    expect(ColorLabel.findOneAndUpdate).toHaveBeenCalledTimes(1);
  });
});
