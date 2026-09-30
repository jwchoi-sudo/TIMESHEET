const { reminderSlot, isChicagoWeekday } = require('../../utils/reminderSlot');

describe('reminderSlot', () => {
  it('maps Chicago wall time, including both DST offsets', () => {
    expect(reminderSlot(new Date('2026-09-29T21:29:00Z'))).toBeNull();
    expect(reminderSlot(new Date('2026-09-29T21:30:00Z'))).toEqual({ date: '2026-09-29', slot: '1630' });
    expect(reminderSlot(new Date('2026-09-29T21:39:59Z'))).toEqual({ date: '2026-09-29', slot: '1630' });
    expect(reminderSlot(new Date('2026-09-29T21:40:00Z'))).toEqual({ date: '2026-09-29', slot: '1640' });
    expect(reminderSlot(new Date('2026-01-15T22:30:00Z'))).toEqual({ date: '2026-01-15', slot: '1630' });
    expect(reminderSlot(new Date('2026-01-15T22:40:00Z'))).toEqual({ date: '2026-01-15', slot: '1640' });
    expect(reminderSlot(new Date('2026-01-15T22:50:00Z'))).toEqual({ date: '2026-01-15', slot: '1650' });
    expect(reminderSlot(new Date('2026-01-15T23:00:00Z'))).toEqual({ date: '2026-01-15', slot: '1700' });
    expect(reminderSlot(new Date('2026-01-15T23:09:59Z'))).toEqual({ date: '2026-01-15', slot: '1700' });
    expect(reminderSlot(new Date('2026-01-15T23:10:00Z'))).toBeNull();
  });

  it('treats the Chicago date as the weekday', () => {
    expect(isChicagoWeekday('2026-09-29')).toBe(true);
    expect(isChicagoWeekday('2026-09-26')).toBe(false);
    expect(isChicagoWeekday('2026-09-27')).toBe(false);
  });
});
