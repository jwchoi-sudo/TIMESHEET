jest.mock('../../model/employee', () => ({ find: jest.fn() }));
jest.mock('../../model/timesheet', () => ({ aggregate: jest.fn() }));
jest.mock('../../model/reminderDelivery', () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  create: jest.fn(),
}));

const Employee = require('../../model/employee');
const Timesheet = require('../../model/timesheet');
const ReminderDelivery = require('../../model/reminderDelivery');
const { runReminder, claimAction, CHANNEL_KEY } = require('../../services/timesheetReminderService');

function models() {
  return { Employee, Timesheet, ReminderDelivery };
}

function leanOf(rows) {
  return { lean: () => Promise.resolve(rows) };
}

function logger() {
  return { info: jest.fn(), error: jest.fn(), warn: jest.fn() };
}

describe('claimAction', () => {
  const now = Date.parse('2026-09-29T21:30:00Z');

  it('sends when missing, failed, or stale, and skips sent or fresh sending', () => {
    expect(claimAction(null, now)).toBe('send');
    expect(claimAction({ status: 'sent', updatedAt: new Date(now) }, now)).toBe('skip');
    expect(claimAction({ status: 'failed', updatedAt: new Date(now) }, now)).toBe('send');
    expect(claimAction({ status: 'sending', updatedAt: new Date(now - 60 * 1000) }, now)).toBe('skip');
    expect(claimAction({ status: 'sending', updatedAt: new Date(now - 5 * 60 * 1000) }, now)).toBe('send');
  });
});

describe('runReminder', () => {
  const tuesdaySlot = new Date('2026-09-29T21:30:00Z');
  const thanksgiving = new Date('2026-11-26T22:30:00Z');

  beforeEach(() => {
    jest.clearAllMocks();
    Employee.find.mockReturnValue(leanOf([
      { employeeCode: 'ANN', employeeName: 'Ann', teamsUpn: 'ann@firm.com', status: 'active' },
      { employeeCode: 'BOB', employeeName: 'Bob', teamsUpn: null, status: 'active' },
    ]));
    Timesheet.aggregate.mockResolvedValue([{ _id: 'ANN', hours: 6 }]);
    ReminderDelivery.find.mockReturnValue(leanOf([]));
    ReminderDelivery.findOneAndUpdate.mockResolvedValue(null);
    ReminderDelivery.create.mockImplementation(async (doc) => ({ ...doc, save: jest.fn() }));
  });

  it('does nothing outside a slot', async () => {
    const bot = { sendDirect: jest.fn(), sendChannel: jest.fn() };
    const result = await runReminder({
      now: new Date('2026-09-29T21:29:00Z'),
      dryRun: false,
      env: {},
      models: models(),
      bot,
      output: jest.fn(),
      logger: logger(),
    });
    expect(result).toMatchObject({ exitCode: 0, reason: 'no-slot' });
    expect(bot.sendDirect).not.toHaveBeenCalled();
    expect(ReminderDelivery.create).not.toHaveBeenCalled();
  });

  it('skips a federal holiday without writing', async () => {
    const result = await runReminder({
      now: thanksgiving,
      dryRun: false,
      env: {},
      models: models(),
      bot: { sendDirect: jest.fn(), sendChannel: jest.fn() },
      output: jest.fn(),
      logger: logger(),
    });
    expect(result).toMatchObject({ exitCode: 0, reason: 'not-business-day' });
    expect(Employee.find).not.toHaveBeenCalled();
  });

  it('prints the personal roster on dry-run and does not send', async () => {
    const output = jest.fn();
    const bot = { sendDirect: jest.fn(), sendChannel: jest.fn() };
    const result = await runReminder({
      now: tuesdaySlot,
      dryRun: true,
      env: {},
      models: models(),
      bot,
      output,
      logger: logger(),
    });
    expect(result.exitCode).toBe(0);
    expect(result.reason).toBe('dry-run');
    expect(output).toHaveBeenCalledWith(expect.stringContaining('오늘(2026-09-29)'));
    expect(output).toHaveBeenCalledWith(expect.stringContaining('현재 6시간'));
    expect(bot.sendDirect).not.toHaveBeenCalled();
    expect(ReminderDelivery.create).not.toHaveBeenCalled();
  });

  it('exits 1 when send env is missing and writes no delivery', async () => {
    const log = logger();
    const result = await runReminder({
      now: tuesdaySlot,
      dryRun: false,
      env: {},
      models: models(),
      bot: { sendDirect: jest.fn(), sendChannel: jest.fn() },
      output: jest.fn(),
      logger: log,
    });
    expect(result).toMatchObject({ exitCode: 1, reason: 'missing-env' });
    expect(ReminderDelivery.create).not.toHaveBeenCalled();
    expect(log.error).toHaveBeenCalled();
  });

  it('sends only the under-8 employee who has an email, and continues after a failure', async () => {
    Employee.find.mockReturnValue(leanOf([
      { employeeCode: 'ANN', employeeName: 'Ann', teamsUpn: 'ann@firm.com' },
      { employeeCode: 'BOB', employeeName: 'Bob', teamsUpn: 'bob@firm.com' },
      { employeeCode: 'CY', employeeName: 'Cy', teamsUpn: null },
    ]));
    Timesheet.aggregate.mockResolvedValue([
      { _id: 'ANN', hours: 6 },
      { _id: 'BOB', hours: 1 },
    ]);
    const saved = [];
    ReminderDelivery.create.mockImplementation(async (doc) => {
      const row = {
        ...doc,
        save: jest.fn().mockImplementation(async function save() {
          saved.push({ ...this });
        }),
      };
      return row;
    });
    const bot = {
      sendDirect: jest.fn()
        .mockRejectedValueOnce(new Error('install failed'))
        .mockResolvedValueOnce(undefined),
      sendChannel: jest.fn(),
    };
    const log = logger();
    const env = {
      TENANT_ID: 'tenant',
      CLIENT_ID: 'client',
      CLIENT_SECRET: 'secret',
      TEAMS_APP_ID: 'app',
    };

    const result = await runReminder({
      now: tuesdaySlot,
      dryRun: false,
      env,
      models: models(),
      bot,
      output: jest.fn(),
      logger: log,
    });

    expect(result.exitCode).toBe(0);
    expect(bot.sendDirect).toHaveBeenCalledTimes(2);
    expect(bot.sendChannel).not.toHaveBeenCalled();
    expect(saved.map((row) => [row.employeeCode, row.status])).toEqual([
      ['ANN', 'failed'],
      ['BOB', 'sent'],
    ]);
    expect(log.info).toHaveBeenCalledWith('Skipping employee without Teams email', { employeeCode: 'CY' });
  });

  it('does not send again when that employee is already sent', async () => {
    ReminderDelivery.findOneAndUpdate.mockResolvedValue(null);
    ReminderDelivery.create.mockRejectedValue({ code: 11000 });
    const bot = { sendDirect: jest.fn(), sendChannel: jest.fn() };
    await runReminder({
      now: tuesdaySlot,
      dryRun: false,
      env: {
        TENANT_ID: 'tenant', CLIENT_ID: 'client', CLIENT_SECRET: 'secret', TEAMS_APP_ID: 'app',
      },
      models: models(),
      bot,
      output: jest.fn(),
      logger: logger(),
    });
    expect(ReminderDelivery.findOneAndUpdate).toHaveBeenCalledTimes(2);
    expect(bot.sendDirect).not.toHaveBeenCalled();
  });

  it('takes over a failed or stale row without creating', async () => {
    const row = { employeeCode: 'ANN', status: 'sending', save: jest.fn() };
    ReminderDelivery.findOneAndUpdate.mockResolvedValue(row);
    const bot = { sendDirect: jest.fn().mockResolvedValue(undefined), sendChannel: jest.fn() };
    await runReminder({
      now: tuesdaySlot,
      dryRun: false,
      env: {
        TENANT_ID: 'tenant', CLIENT_ID: 'client', CLIENT_SECRET: 'secret', TEAMS_APP_ID: 'app',
      },
      models: models(),
      bot,
      output: jest.fn(),
      logger: logger(),
    });
    expect(ReminderDelivery.create).not.toHaveBeenCalled();
    expect(bot.sendDirect).toHaveBeenCalledTimes(1);
    expect(ReminderDelivery.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        $or: [
          { status: 'failed' },
          { status: 'sending', updatedAt: { $lte: new Date(tuesdaySlot.getTime() - 5 * 60 * 1000) } },
        ],
      }),
      expect.objectContaining({
        $unset: expect.objectContaining({ error: expect.anything() }),
      }),
      { new: true },
    );
  });

  it('posts only the channel at 17:00', async () => {
    const bot = { sendDirect: jest.fn(), sendChannel: jest.fn().mockResolvedValue(undefined) };
    ReminderDelivery.create.mockImplementation(async (doc) => ({
      ...doc,
      save: jest.fn().mockResolvedValue(undefined),
    }));
    await runReminder({
      now: new Date('2026-09-29T22:00:00Z'),
      dryRun: false,
      env: {
        TENANT_ID: 'tenant',
        CLIENT_ID: 'client',
        CLIENT_SECRET: 'secret',
        TEAMS_APP_ID: 'app',
        TEAMS_TEAM_ID: 'team',
        TEAMS_CHANNEL_ID: 'channel',
      },
      models: models(),
      bot,
      output: jest.fn(),
      logger: logger(),
    });
    expect(bot.sendDirect).not.toHaveBeenCalled();
    expect(bot.sendChannel).toHaveBeenCalledWith({
      text: expect.stringContaining('2026-09-29 타임시트'),
    });
    expect(ReminderDelivery.create).toHaveBeenCalledWith(expect.objectContaining({
      employeeCode: CHANNEL_KEY,
      slot: '1700',
      status: 'sending',
    }));
  });
});
