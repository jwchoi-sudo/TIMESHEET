const {
  eventTitle,
  splitContiguous,
  toGoogleEventBody,
  datesFromGoogleEvent,
  parseSummary,
  planGoogleSync,
  monthCells,
  shiftMonth,
  employeeAliases,
  normalizeScheduleInput,
  googleColorId,
} = require('../../services/calendarSchedule');

const clients = [
  { alias: 'DCS_AL', name: 'DAECHANG SEAT CO.,LTD USA (AL)' },
  { alias: 'DIA', name: 'DIA USA CORP' },
  { alias: 'DAONM', name: 'DAON MANAGEMENT INC' },
];

const projects = [
  { code: '100', name: 'Audit' },
  { code: '101', name: 'Review' },
  { code: '200', name: 'Tax (Corporation & Partnership)' },
];

describe('calendarSchedule', () => {
  it('builds a title from client, project, and initials', () => {
    expect(eventTitle('DCS_AL', 'Audit', ['SJH', 'YSS'])).toBe('DCS_AL Audit (SJH, YSS)');
    expect(eventTitle('DCS_AL', 'Audit', [])).toBe('DCS_AL Audit');
  });

  it('splits selected days into contiguous ranges', () => {
    expect(splitContiguous(['2026-10-22', '2026-10-19', '2026-10-20'])).toEqual([
      ['2026-10-19', '2026-10-20'],
      ['2026-10-22'],
    ]);
  });

  it('maps a range to an all-day Google event with an exclusive end date', () => {
    expect(
      toGoogleEventBody({
        summary: 'DCS_AL Audit (SJH)',
        dates: ['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23'],
        color: 'basil',
      }),
    ).toEqual({
      summary: 'DCS_AL Audit (SJH)',
      start: { date: '2026-10-19' },
      end: { date: '2026-10-24' },
      colorId: '10',
    });
    expect(googleColorId('blueberry')).toBe('9');
  });

  it('expands a Google all-day event back into inclusive dates', () => {
    expect(
      datesFromGoogleEvent({
        start: { date: '2026-10-19' },
        end: { date: '2026-10-24' },
      }),
    ).toEqual(['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23']);
  });

  it('uses the start date of a timed event', () => {
    expect(
      datesFromGoogleEvent({
        start: { dateTime: '2026-10-19T09:00:00-05:00' },
        end: { dateTime: '2026-10-19T17:00:00-05:00' },
      }),
    ).toEqual(['2026-10-19']);
  });

  it('parses a title, including a project name that already has parentheses', () => {
    expect(parseSummary('DIA Review (JWC, WHJ)', clients, projects)).toEqual({
      clientAlias: 'DIA',
      projectCode: '101',
      employees: ['JWC', 'WHJ'],
    });
    expect(
      parseSummary('DAONM Tax (Corporation & Partnership) (SMJ)', clients, projects),
    ).toEqual({
      clientAlias: 'DAONM',
      projectCode: '200',
      employees: ['SMJ'],
    });
  });

  it('plans insert, patch, and delete so one schedule matches its Google events', () => {
    const actions = planGoogleSync({
      summary: 'DCS_AL Audit (SJH)',
      color: 'basil',
      dates: ['2026-10-19', '2026-10-20', '2026-10-22'],
      googleEventIds: ['evt-1', 'evt-old', 'evt-extra'],
    });

    expect(actions.map((action) => action.op)).toEqual(['patch', 'patch', 'delete']);
    expect(actions[0].eventId).toBe('evt-1');
    expect(actions[0].body.end.date).toBe('2026-10-21');
    expect(actions[1].eventId).toBe('evt-old');
    expect(actions[1].body.start.date).toBe('2026-10-22');
    expect(actions[2].eventId).toBe('evt-extra');
  });

  it('builds an October 2026 month grid starting on Thursday', () => {
    const cells = monthCells('2026-10');
    expect(cells.length % 7).toBe(0);
    expect(cells[4]).toBe('2026-10-01');
    expect(cells.filter(Boolean)).toHaveLength(31);
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-10', -1)).toBe('2026-09');
  });

  it('uses an employee alias in the title when the stored value is a code', () => {
    expect(employeeAliases(['001', '006'], [
      { code: '001', alias: 'SJH' },
      { code: '006', alias: 'YSS' },
    ])).toEqual(['SJH', 'YSS']);
  });

  it('rejects a schedule that is missing people or days', () => {
    expect(
      normalizeScheduleInput({
        clientAlias: 'DCS_AL',
        projectCode: '100',
        employees: ['SJH', 'yss'],
        dates: ['2026-10-20', '2026-10-19', '2026-10-19'],
        color: 'basil',
      }),
    ).toEqual({
      ok: true,
      value: {
        clientAlias: 'DCS_AL',
        projectCode: '100',
        employees: ['SJH', 'YSS'],
        dates: ['2026-10-19', '2026-10-20'],
        color: 'basil',
      },
    });

    expect(
      normalizeScheduleInput({
        clientAlias: 'DCS_AL',
        projectCode: '100',
        employees: [],
        dates: ['2026-10-19'],
        color: 'basil',
      }).ok,
    ).toBe(false);
  });
});
