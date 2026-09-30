const { normalizeTeamsUpn } = require('../../utils/teamsUpn');

describe('normalizeTeamsUpn', () => {
  it('lowercases and trims a valid email', () => {
    expect(normalizeTeamsUpn('  Kim@Firm.com ')).toEqual({ ok: true, upn: 'kim@firm.com' });
  });

  it('clears blank values', () => {
    expect(normalizeTeamsUpn('')).toEqual({ ok: true, upn: null });
    expect(normalizeTeamsUpn('   ')).toEqual({ ok: true, upn: null });
    expect(normalizeTeamsUpn(null)).toEqual({ ok: true, upn: null });
  });

  it('rejects a value that is not local@domain', () => {
    expect(normalizeTeamsUpn('kim').ok).toBe(false);
    expect(normalizeTeamsUpn('kim @firm.com').ok).toBe(false);
    expect(normalizeTeamsUpn('@firm.com').ok).toBe(false);
    expect(normalizeTeamsUpn('kim@').ok).toBe(false);
  });
});
