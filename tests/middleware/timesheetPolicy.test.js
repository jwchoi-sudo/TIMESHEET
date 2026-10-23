jest.mock('../../model/timesheet', () => ({
  findById: jest.fn(),
}));

const Timesheet = require('../../model/timesheet');
const { enforceTimesheetPolicy } = require('../../middleware/timesheetPolicy');

function run(body) {
  const req = {
    params: { id: 'abc' },
    body,
    accepts: () => 'json',
    flash: jest.fn(),
  };
  const res = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json: jest.fn(),
  };
  const next = jest.fn();
  return enforceTimesheetPolicy(req, res, next).then(() => ({ req, res, next }));
}

describe('enforceTimesheetPolicy', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns the validator error shape and does not continue', async () => {
    Timesheet.findById.mockResolvedValue({
      clientCode: 'ACME',
      projectCode: '100',
      activityCode: '010',
    });

    const { res, next } = await run({
      clientCode: 'ACME',
      projectCode: '100',
      activityCode: '010',
      hoursWorked: 8,
      timesheetDate: new Date('2099-01-01T00:00:00.000Z'),
    });

    expect(res.statusCode).toBe(400);
    expect(res.json).toHaveBeenCalledWith({
      ok: false,
      errors: [{
        type: 'field',
        msg: 'Only vacation (CKP / 000 / 605) can be dated after today',
        path: 'timesheetDate',
        location: 'body',
      }],
    });
    expect(next).not.toHaveBeenCalled();
  });

  it('continues when the row can be saved', async () => {
    Timesheet.findById.mockResolvedValue({
      clientCode: 'CKP',
      projectCode: '000',
      activityCode: '605',
    });

    const { next } = await run({
      clientCode: 'CKP',
      projectCode: '000',
      activityCode: '605',
      hoursWorked: 8,
      timesheetDate: new Date('2099-01-01T00:00:00.000Z'),
    });

    expect(next).toHaveBeenCalledWith();
  });

  it('flashes and redirects when the client does not accept JSON', async () => {
    Timesheet.findById.mockResolvedValue({
      clientCode: 'CKP',
      projectCode: '000',
      activityCode: '605',
    });
    const req = {
      params: { id: 'abc' },
      body: {
        clientCode: 'ACME',
        projectCode: '100',
        activityCode: '010',
        hoursWorked: 8,
        timesheetDate: '2020-01-01',
      },
      accepts: () => 'html',
      flash: jest.fn(),
    };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      redirect: jest.fn(),
    };
    const next = jest.fn();

    await enforceTimesheetPolicy(req, res, next);

    expect(req.flash).toHaveBeenCalledWith('error', 'Vacation entries must stay CKP / 000 / 605');
    expect(res.redirect).toHaveBeenCalledWith('back');
    expect(next).not.toHaveBeenCalled();
  });
});
