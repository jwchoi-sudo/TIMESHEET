const Timesheet = require('../../model/timesheet');

function build(hoursWorked) {
  return new Timesheet({
    employeeCode: 'AA',
    clientCode: 'ACME',
    hoursWorked,
  });
}

describe('timesheet hours schema', () => {
  it('allows zero hours', () => {
    expect(build(0).validateSync()).toBeUndefined();
  });

  it('rejects a negative hour', () => {
    const error = build(-0.25).validateSync();
    expect(error.errors.hoursWorked).toBeDefined();
  });

  it('rejects more than 24 hours', () => {
    const error = build(24.25).validateSync();
    expect(error.errors.hoursWorked).toBeDefined();
  });
});
