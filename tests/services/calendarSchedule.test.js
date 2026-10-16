const {
  eventTitle,
  splitContiguous,
  toGoogleEventBody,
  datesFromGoogleEvent,
  parseSummary,
  planGoogleSync,
  monthCells,
  monthGrid,
  shiftMonth,
  employeeAliases,
  normalizeScheduleInput,
  workChoices,
  googleColorId,
  assignEmployeeColors,
  orderEmployees,
  rangeLink,
  assignLanes,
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

  it('fills leading and trailing days so a week stays Monday through Saturday', () => {
    const october = monthGrid('2026-10');
    expect(october.slice(0, 7).map((cell) => cell.iso)).toEqual([
      '2026-09-27', '2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03',
    ]);
    expect(october.slice(0, 4).every((cell) => cell.outside)).toBe(true);
    expect(october[4].outside).toBe(false);

    const september = monthGrid('2026-09');
    expect(september.slice(-7).map((cell) => cell.iso)).toEqual([
      '2026-09-27', '2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03',
    ]);
    expect(september.slice(-3).every((cell) => cell.outside)).toBe(true);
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
        work: ' 중간감사 ',
        employees: ['SJH', 'yss'],
        dates: ['2026-10-20', '2026-10-19', '2026-10-19'],
        color: 'basil',
      }),
    ).toEqual({
      ok: true,
      value: {
        clientAlias: 'DCS_AL',
        projectCode: '',
        work: '중간감사',
        employees: ['SJH', 'YSS'],
        dates: ['2026-10-19', '2026-10-20'],
        color: 'basil',
        inCharge: '',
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

  it('treats a schedule without a client or employees as a notice', () => {
    expect(normalizeScheduleInput({
      work: '중간감사',
      dates: ['2026-10-19'],
    })).toEqual({
      ok: true,
      value: {
        clientAlias: '',
        projectCode: '',
        work: '중간감사',
        employees: [],
        dates: ['2026-10-19'],
        color: 'notice',
        inCharge: '',
      },
    });
    expect(eventTitle('', '중간감사', [])).toBe('중간감사');
    expect(normalizeScheduleInput({
      notice: '사무실 휴무',
      clientAlias: 'BCNC',
      work: '중간감사',
      employees: ['SJH'],
      dates: ['2026-10-19'],
      color: 'basil',
    }).value).toEqual({
      clientAlias: '',
      projectCode: '',
      work: '사무실 휴무',
      employees: [],
      dates: ['2026-10-19'],
      color: 'notice',
      inCharge: '',
    });
    expect(normalizeScheduleInput({
      clientAlias: 'BCNC',
      work: '중간감사',
      dates: ['2026-10-19'],
      color: 'basil',
    }).ok).toBe(false);
  });

  it('lists the default works first and keeps a newly added work', () => {
    expect(workChoices(['세무', '중간감사'], '재고실사')).toEqual([
      '중간감사',
      '기말감사',
      '재고실사',
      '세무',
    ]);
  });

  it('keeps an existing color and assigns a free color to a new employee', () => {
    const created = assignEmployeeColors(
      ['basil', 'grape', 'tomato'],
      [{ key: 'basil', employeeCode: 'SJH' }],
      [{ code: 'SJH' }, { code: 'YSS' }, { code: 'NEW' }],
      () => 0,
    );
    expect(created).toEqual([
      { key: 'grape', employeeCode: 'YSS' },
      { key: 'tomato', employeeCode: 'NEW' },
    ]);
  });

  it('links a schedule across weekdays and stops the line at the weekend edge', () => {
    expect(rangeLink('2026-10-20', ['2026-10-19', '2026-10-20', '2026-10-21'])).toEqual({
      continued: true,
      continues: true,
      edgeLeft: false,
      edgeRight: false,
    });
    expect(rangeLink('2026-10-24', ['2026-10-24', '2026-10-25'])).toEqual({
      continued: false,
      continues: false,
      edgeLeft: false,
      edgeRight: true,
    });
  });

  it('stacks overlapping schedules and reuses a lane after one ends', () => {
    const lanes = assignLanes([
      { _id: 'a', dates: ['2026-10-19', '2026-10-21'] },
      { _id: 'b', dates: ['2026-10-20', '2026-10-21'] },
      { _id: 'c', dates: ['2026-10-22'] },
    ]);
    expect(lanes.get('a')).toBe(0);
    expect(lanes.get('b')).toBe(1);
    expect(lanes.get('c')).toBe(0);
  });

  it('puts the in-charge first and SJH last', () => {
    const roster = [
      { code: '001', alias: 'SJH' },
      { code: '002', alias: 'JWC' },
      { code: '006', alias: 'YSS' },
    ];
    expect(orderEmployees(['001', '002', '006'], '006', roster)).toEqual(['006', '002', '001']);
    expect(orderEmployees(['001', '002'], '001', roster)).toEqual(['001', '002']);
  });

  it('leaves a new employee unassigned when every color is already taken', () => {
    const created = assignEmployeeColors(
      ['basil'],
      [{ key: 'basil', employeeCode: 'OLD' }],
      [{ code: 'NEW' }],
      () => 0,
    );
    expect(created).toEqual([]);
  });
});
