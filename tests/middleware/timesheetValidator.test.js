const {
  validateTimesheetCreate,
  validateTimesheetUpdate,
} = require('../../middleware/validators/timesheetValidator');

function run(chain, body, acceptsJson) {
  const req = {
    body: { ...body },
    accepts: (type) => type === 'json' && acceptsJson,
    flash: jest.fn(),
  };
  const res = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      this.done = 'json';
    },
    redirect(url) {
      this.redirectUrl = url;
      this.done = 'redirect';
    },
  };

  return new Promise((resolve, reject) => {
    let index = 0;
    const next = (err) => {
      if (err) return reject(err);
      const fn = chain[index];
      index += 1;
      if (!fn) return resolve({ req, res, done: 'next' });
      try {
        const result = fn(req, res, next);
        if (result && typeof result.catch === 'function') result.catch(reject);
      } catch (error) {
        reject(error);
      }
    };
    res.json = (payload) => {
      res.body = payload;
      resolve({ req, res, done: 'json' });
    };
    res.redirect = (url) => {
      res.redirectUrl = url;
      resolve({ req, res, done: 'redirect' });
    };
    next();
  });
}

const base = {
  employeeCode: 'AA',
  clientCode: 'ACME',
  timesheetDate: '2026-10-23',
  projectCode: '100',
  activityCode: '010',
  notes: '',
};

describe('timesheet hour validators', () => {
  it('rejects 0 on create', async () => {
    const result = await run(validateTimesheetCreate, { ...base, hoursWorked: '0' }, true);
    expect(result.done).toBe('json');
    expect(result.res.body.errors[0].msg).toBe('Hours worked must be between 0.01 and 24');
    expect(result.res.body.errors[0].path).toBe('hoursWorked');
  });

  it('rejects a negative hour on create', async () => {
    const result = await run(validateTimesheetCreate, { ...base, hoursWorked: '-1' }, true);
    expect(result.res.body.errors[0].msg).toBe('Hours worked must be between 0.01 and 24');
  });

  it('accepts 0 on update', async () => {
    const result = await run(validateTimesheetUpdate, { ...base, hoursWorked: '0' }, true);
    expect(result.done).toBe('next');
  });

  it('rejects 25 on update', async () => {
    const result = await run(validateTimesheetUpdate, { ...base, hoursWorked: '25' }, false);
    expect(result.done).toBe('redirect');
    expect(result.req.flash).toHaveBeenCalledWith(
      'error',
      'Hours worked must be between 0 and 24',
    );
  });
});
