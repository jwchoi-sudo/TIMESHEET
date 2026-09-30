const { isUsFederalHoliday, placeObserved } = require('../../utils/usFederalHolidays');

describe('usFederalHolidays', () => {
  it('marks Thanksgiving 2026 and the observed Independence Day', () => {
    expect(isUsFederalHoliday('2026-11-26')).toBe(true);
    expect(isUsFederalHoliday('2026-07-03')).toBe(true);
    expect(isUsFederalHoliday('2026-07-04')).toBe(false);
    expect(isUsFederalHoliday('2026-09-29')).toBe(false);
  });

  it('moves the later colliding holiday to the next free weekday', () => {
    expect(placeObserved(['2026-07-04', '2026-07-03'])).toEqual(['2026-07-03', '2026-07-06']);
  });
});
