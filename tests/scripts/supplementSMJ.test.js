const moment = require('moment-timezone');
const {
  isWeekday,
  buildRecordsForDate,
  buildSupplementPlan,
  FILLER_CLIENT,
  FILLER_PROJECT,
  FILLER_ACTIVITY,
} = require('../../scripts/supplementSMJ');

describe('supplementSMJ', () => {
  const templateRows = [
    { clientCode: 'KORENS', projectCode: '100', activityCode: '010', hoursWorked: 4 },
    { clientCode: 'CKP', projectCode: '201', activityCode: '000', hoursWorked: 4 },
  ];

  describe('isWeekday', () => {
    it('returns true for Monday', () => {
      expect(isWeekday('2026-06-08')).toBe(true);
    });
    it('returns false for Sunday', () => {
      expect(isWeekday('2026-06-07')).toBe(false);
    });
  });

  describe('buildRecordsForDate', () => {
    it('copies template rows for target date', () => {
      const records = buildRecordsForDate('2026-06-08', '2026-04-14', templateRows);
      expect(records).toHaveLength(2);
      expect(records.every((r) => r.employeeCode === '010')).toBe(true);
      expect(records.map((r) => r.clientCode).sort()).toEqual(['CKP', 'KORENS']);
      expect(moment(records[0].timesheetDate).tz('America/Chicago').format('YYYY-MM-DD')).toBe('2026-06-08');
    });

    it('adds CKP filler when template total is under 8h', () => {
      const records = buildRecordsForDate('2026-06-08', '2026-04-14', [
        { clientCode: 'KORENS', projectCode: '100', activityCode: '010', hoursWorked: 6 },
      ]);
      expect(records).toHaveLength(2);
      const filler = records.find((r) => r.clientCode === FILLER_CLIENT);
      expect(filler).toMatchObject({
        projectCode: FILLER_PROJECT,
        activityCode: FILLER_ACTIVITY,
        hoursWorked: 2,
      });
    });

    it('does not add CKP filler when template total is at least 8h', () => {
      const records = buildRecordsForDate('2026-06-08', '2026-04-14', templateRows);
      const fillers = records.filter(
        (r) => r.clientCode === FILLER_CLIENT && r.projectCode === FILLER_PROJECT && r.activityCode === FILLER_ACTIVITY
      );
      expect(fillers).toHaveLength(0);
    });

    it('does not reduce template over 8h', () => {
      const records = buildRecordsForDate('2026-06-08', '2026-04-14', [
        { clientCode: 'CKP', projectCode: '000', activityCode: '600', hoursWorked: 8.5 },
      ]);
      expect(records).toHaveLength(1);
      expect(records[0].hoursWorked).toBe(8.5);
    });
  });

  describe('buildSupplementPlan', () => {
    const templates = Array.from({ length: 32 }, (_, i) => ({
      date: `2026-04-${String((i % 28) + 1).padStart(2, '0')}`,
      rows: templateRows,
    }));

    it('rotates templates by index modulo length', () => {
      const targetDates = [
        '2026-06-08', '2026-06-09', '2026-06-10', '2026-06-11', '2026-06-12',
        '2026-06-15', '2026-06-16', '2026-06-17', '2026-06-18', '2026-06-19',
        '2026-06-22', '2026-06-23', '2026-06-24', '2026-06-25', '2026-06-26',
        '2026-06-29', '2026-06-30',
      ];

      const { planRows } = buildSupplementPlan(templates, targetDates);
      expect(planRows.find((r) => r.date === '2026-06-30').templateDate).toBe(templates[16 % 32].date);
    });
  });
});
