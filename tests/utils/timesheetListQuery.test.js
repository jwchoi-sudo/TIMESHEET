const { buildTimesheetListPath } = require('../../utils/timesheetListQuery');

describe('buildTimesheetListPath', () => {
  it('keeps the employee filter in the list URL', () => {
    expect(
      buildTimesheetListPath({ page: 1, limit: 1000, employee: 'js' }),
    ).toBe('/index?page=1&limit=1000&employee=JS');
  });

  it('omits employee when the filter is cleared', () => {
    expect(buildTimesheetListPath({ page: 2, limit: 50, employee: '' })).toBe(
      '/index?page=2&limit=50',
    );
  });
});
