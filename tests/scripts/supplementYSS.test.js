const {
  isAudit,
  isInSpecialPeriod,
  isWeekday,
  SPECIAL_PERIODS,
} = require('../../scripts/supplementYSS');
const moment = require('moment-timezone');

describe('supplementYSS helpers', () => {
  describe('isAudit', () => {
    it('returns true for audit projects 100, 101, 104', () => {
      expect(isAudit({ projectCode: '100', activityCode: '000' })).toBe(true);
      expect(isAudit({ projectCode: '101', activityCode: '000' })).toBe(true);
      expect(isAudit({ projectCode: '104', activityCode: '000' })).toBe(true);
    });
    it('returns true for activity 010', () => {
      expect(isAudit({ projectCode: '200', activityCode: '010' })).toBe(true);
    });
    it('returns false for non-audit', () => {
      expect(isAudit({ projectCode: '000', activityCode: '600' })).toBe(false);
    });
  });

  describe('isInSpecialPeriod', () => {
    it('includes 2026-04-11 after period extension', () => {
      expect(SPECIAL_PERIODS.some((p) => p.start === '2026-04-11')).toBe(true);
      expect(isInSpecialPeriod(moment.tz('2026-04-11', 'America/Chicago').toDate())).toBe(true);
    });
    it('includes 2026-07-07', () => {
      expect(isInSpecialPeriod(moment.tz('2026-07-07', 'America/Chicago').toDate())).toBe(true);
    });
    it('excludes 2026-07-08', () => {
      expect(isInSpecialPeriod(moment.tz('2026-07-08', 'America/Chicago').toDate())).toBe(false);
    });
  });

  describe('isWeekday', () => {
    it('returns true for Monday', () => {
      expect(isWeekday(moment.tz('2026-04-13', 'America/Chicago').toDate())).toBe(true);
    });
    it('returns false for Sunday', () => {
      expect(isWeekday(moment.tz('2026-04-12', 'America/Chicago').toDate())).toBe(false);
    });
  });
});
