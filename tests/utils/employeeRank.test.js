const { EMPLOYEE_RANKS, employeeRankLabel, parseEmployeeRank } = require('../../utils/employeeRank');

describe('employeeRank', () => {
  it('lists the firm ladder from Partner down to Staff Associate', () => {
    expect(EMPLOYEE_RANKS.map((item) => item.label)).toEqual([
      'Partner',
      'Principal/Junior Partner',
      'Director',
      'Senior Manager',
      'Manager',
      'Senior Associate',
      'Staff Associate',
    ]);
    expect(EMPLOYEE_RANKS.map((item) => item.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('returns the title for a stored rank', () => {
    expect(employeeRankLabel(2)).toBe('Principal/Junior Partner');
    expect(employeeRankLabel('6')).toBe('Senior Associate');
    expect(employeeRankLabel(null)).toBe('');
  });

  it('accepts a rank number or numeric string', () => {
    expect(parseEmployeeRank(2)).toEqual({ ok: true, rank: 2 });
    expect(parseEmployeeRank(' 4 ')).toEqual({ ok: true, rank: 4 });
  });

  it('rejects a missing rank', () => {
    expect(parseEmployeeRank('')).toEqual({ ok: false, error: 'Rank is required' });
    expect(parseEmployeeRank(undefined).ok).toBe(false);
  });

  it('rejects a rank outside the ladder', () => {
    const parsed = parseEmployeeRank('8');
    expect(parsed.ok).toBe(false);
    expect(parsed.error).toMatch(/Partner/);
  });
});
