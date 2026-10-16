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
      projectCode: '100',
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
      projectCode: '101',
      employees: ['JWC', 'WHJ'],
      dates: ['2026-11-02', '2026-11-03'],
      color: 'blueberry',
    });
    expect(updated.status).toBe('changed');
    expect(updated.employees).toEqual(['JWC', 'WHJ']);
  });

  it('refuses to remove a schedule that is already on the calendar', async () => {
    const model = memoryModel([{
      _id: '1',
      status: 'calendar',
      dates: ['2026-11-02'],
      googleEventIds: ['evt-1'],
    }]);
    const store = createCalendarStore({ CalendarSchedule: model, googleCalendar: {} });
    await expect(store.remove('1')).rejects.toThrow(/staged/);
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
});
