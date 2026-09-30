const { main } = require('../../scripts/timesheetReminder');

describe('timesheetReminder script', () => {
  it('returns 1 when MongoDB URI is missing', async () => {
    const log = { error: jest.fn(), info: jest.fn() };
    const connect = jest.fn();
    const code = await main({
      argv: ['node', 'script'],
      env: {},
      connect,
      disconnect: jest.fn(),
      run: jest.fn(),
      createBot: jest.fn(),
      logger: log,
    });
    expect(code).toBe(1);
    expect(connect).not.toHaveBeenCalled();
  });

  it('returns 1 when MongoDB connection fails', async () => {
    const code = await main({
      argv: ['node', 'script'],
      env: { MONGODB_URI: 'mongodb://example/timesheet' },
      connect: jest.fn().mockRejectedValue(new Error('down')),
      disconnect: jest.fn(),
      run: jest.fn(),
      createBot: jest.fn(),
      logger: { error: jest.fn(), info: jest.fn() },
    });
    expect(code).toBe(1);
  });

  it('dry-run does not create a bot and returns the run exit code', async () => {
    const disconnect = jest.fn().mockResolvedValue(undefined);
    const run = jest.fn().mockResolvedValue({ exitCode: 0, reason: 'dry-run' });
    const createBot = jest.fn();
    const code = await main({
      argv: ['node', 'script', '--dry-run'],
      env: { MONGODB_URI: 'mongodb://example/timesheet' },
      connect: jest.fn().mockResolvedValue(undefined),
      disconnect,
      run,
      createBot,
      logger: { error: jest.fn(), info: jest.fn() },
    });
    expect(code).toBe(0);
    expect(createBot).not.toHaveBeenCalled();
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ dryRun: true, bot: null }));
    expect(disconnect).toHaveBeenCalled();
  });

  it('creates a bot for a real run', async () => {
    const bot = { sendDirect: jest.fn() };
    const createBot = jest.fn().mockReturnValue(bot);
    const run = jest.fn().mockResolvedValue({ exitCode: 0, reason: 'dm-complete' });
    const code = await main({
      argv: ['node', 'script'],
      env: { MONGODB_URI: 'mongodb://example/timesheet', CLIENT_ID: 'client' },
      connect: jest.fn().mockResolvedValue(undefined),
      disconnect: jest.fn().mockResolvedValue(undefined),
      run,
      createBot,
      logger: { error: jest.fn(), info: jest.fn() },
    });
    expect(code).toBe(0);
    expect(run).toHaveBeenCalledWith(expect.objectContaining({ dryRun: false, bot }));
  });
});
