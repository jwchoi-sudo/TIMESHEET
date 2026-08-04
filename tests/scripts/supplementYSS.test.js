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
    it('includes 2026-07-08 after extension to 07-31', () => {
      expect(isInSpecialPeriod(moment.tz('2026-07-08', 'America/Chicago').toDate())).toBe(true);
    });
    it('includes 2026-07-31', () => {
      expect(SPECIAL_PERIODS.some((p) => p.end === '2026-07-31')).toBe(true);
      expect(isInSpecialPeriod(moment.tz('2026-07-31', 'America/Chicago').toDate())).toBe(true);
    });
    it('excludes 2026-08-01', () => {
      expect(isInSpecialPeriod(moment.tz('2026-08-01', 'America/Chicago').toDate())).toBe(false);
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

describe('buildRule1RecordForDate', () => {
  const { buildRule1RecordForDate } = require('../../scripts/supplementYSS');

  it('returns null when YSS record exists', () => {
    expect(
      buildRule1RecordForDate(
        '2026-04-14',
        [{ hoursWorked: 6, clientCode: 'KS', projectCode: '100', activityCode: '010' }],
        [],
        [{ hoursWorked: 2 }]
      )
    ).toBeNull();
  });

  it('picks JWC on tie', () => {
    const rec = buildRule1RecordForDate(
      '2026-04-14',
      [{ hoursWorked: 6, clientCode: 'KS', projectCode: '100', activityCode: '010' }],
      [{ hoursWorked: 6, clientCode: 'GH', projectCode: '100', activityCode: '010' }],
      []
    );
    expect(rec.clientCode).toBe('KS');
    expect(rec.hoursWorked).toBe(6);
  });

  it('picks WHJ when higher', () => {
    const rec = buildRule1RecordForDate(
      '2026-04-14',
      [{ hoursWorked: 4, clientCode: 'KS', projectCode: '100', activityCode: '010' }],
      [{ hoursWorked: 7, clientCode: 'GH', projectCode: '100', activityCode: '010' }],
      []
    );
    expect(rec.clientCode).toBe('GH');
    expect(rec.hoursWorked).toBe(7);
  });

  it('returns null when no audit hours', () => {
    expect(buildRule1RecordForDate('2026-04-14', [], [], [])).toBeNull();
  });
});

describe('computeRule2Record', () => {
  const { computeRule2Record } = require('../../scripts/supplementYSS');

  it('fills only shortfall after pending rule1 hours', () => {
    const rec = computeRule2Record('2026-04-14', 0, 6);
    expect(rec.hoursWorked).toBe(2);
  });

  it('returns null when pending rule1 already reaches 8h', () => {
    expect(computeRule2Record('2026-04-14', 0, 8)).toBeNull();
  });

  it('returns null on weekends', () => {
    expect(computeRule2Record('2026-04-12', 0, 0)).toBeNull();
  });
});
