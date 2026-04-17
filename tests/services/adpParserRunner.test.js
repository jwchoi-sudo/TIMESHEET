const EventEmitter = require('events');

jest.mock('child_process', () => ({
  spawn: jest.fn(),
}));

const { spawn } = require('child_process');
const { runAdpParser } = require('../../services/adp/adpParserRunner');

function createMockChildProcess() {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.kill = jest.fn();
  return child;
}

describe('runAdpParser', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it('returns parser output on successful process exit', async () => {
    const child = createMockChildProcess();
    spawn.mockReturnValue(child);

    const promise = runAdpParser({
      pythonPath: 'python3',
      parserScriptPath: '/parser/cli.py',
      inputPaths: ['a.pdf', 'b.pdf'],
      outputPath: '/tmp/out.json',
      timeoutMs: 5000,
      cwd: '/repo/parser',
      env: { FOO: 'bar' },
    });

    child.stdout.emit('data', Buffer.from('ok'));
    child.stderr.emit('data', Buffer.from('warn'));
    child.emit('close', 0, null);

    const result = await promise;

    expect(result).toMatchObject({
      ok: true,
      status: 'succeeded',
      exitCode: 0,
      stdout: 'ok',
      stderr: 'warn',
      timedOut: false,
      signal: null,
    });
    expect(result.durationMs).toEqual(expect.any(Number));
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('returns failed result on non-zero exit', async () => {
    const child = createMockChildProcess();
    spawn.mockReturnValue(child);

    const promise = runAdpParser({
      parserScriptPath: '/parser/cli.py',
      inputPaths: ['a.pdf'],
      outputPath: '/tmp/out.json',
    });

    child.stderr.emit('data', Buffer.from('bad input'));
    child.emit('close', 2, null);

    await expect(promise).resolves.toMatchObject({
      ok: false,
      status: 'failed',
      exitCode: 2,
      stderr: 'bad input',
      timedOut: false,
      signal: null,
    });
  });

  it('returns timed_out result when parser exceeds timeout', async () => {
    jest.useFakeTimers();
    try {
      const child = createMockChildProcess();
      spawn.mockReturnValue(child);

      const promise = runAdpParser({
        parserScriptPath: '/parser/cli.py',
        inputPaths: ['a.pdf'],
        outputPath: '/tmp/out.json',
        timeoutMs: 25,
      });

      jest.advanceTimersByTime(30);
      child.emit('close', null, 'SIGTERM');

      const result = await promise;

      expect(child.kill).toHaveBeenCalledWith('SIGTERM');
      expect(result).toMatchObject({
        ok: false,
        status: 'timed_out',
        exitCode: null,
        timedOut: true,
        signal: 'SIGTERM',
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('constructs spawn argv safely without shell concatenation', async () => {
    const child = createMockChildProcess();
    spawn.mockReturnValue(child);
    const riskyPath = 'evil.pdf; rm -rf /';

    const promise = runAdpParser({
      pythonPath: 'python3',
      parserScriptPath: '/parser/cli.py',
      inputPaths: [riskyPath],
      outputPath: '/tmp/out.json',
      extraArgs: ['--format', 'json'],
      env: { SAFE: '1' },
      cwd: '/repo',
      timeoutMs: 5000,
    });

    child.emit('close', 0, null);
    await promise;

    expect(spawn).toHaveBeenCalledTimes(1);
    const [command, args, options] = spawn.mock.calls[0];

    expect(command).toBe('python3');
    expect(Array.isArray(args)).toBe(true);
    expect(args).toEqual([
      '/parser/cli.py',
      '--input',
      riskyPath,
      '--output',
      '/tmp/out.json',
      '--format',
      'json',
    ]);
    expect(options).toMatchObject({
      shell: false,
      cwd: '/repo',
      env: { SAFE: '1' },
      windowsHide: true,
    });
  });

  it('rejects when child process emits spawn error', async () => {
    const child = createMockChildProcess();
    spawn.mockReturnValue(child);
    const spawnError = new Error('spawn failed');

    const promise = runAdpParser({
      parserScriptPath: '/parser/cli.py',
      inputPaths: ['a.pdf'],
      outputPath: '/tmp/out.json',
    });

    child.emit('error', spawnError);

    await expect(promise).rejects.toThrow('spawn failed');
  });

  it('rejects for missing parserScriptPath', async () => {
    await expect(
      runAdpParser({
        inputPaths: ['a.pdf'],
        outputPath: '/tmp/out.json',
      })
    ).rejects.toThrow('parserScriptPath is required');
  });

  it('rejects for invalid parserScriptPath type', async () => {
    await expect(
      runAdpParser({
        parserScriptPath: 100,
        inputPaths: ['a.pdf'],
        outputPath: '/tmp/out.json',
      })
    ).rejects.toThrow('parserScriptPath is required');
  });

  it('rejects for empty inputPaths', async () => {
    await expect(
      runAdpParser({
        parserScriptPath: '/parser/cli.py',
        inputPaths: [],
        outputPath: '/tmp/out.json',
      })
    ).rejects.toThrow('inputPaths must contain at least one path');
  });

  it('rejects for missing outputPath', async () => {
    await expect(
      runAdpParser({
        parserScriptPath: '/parser/cli.py',
        inputPaths: ['a.pdf'],
      })
    ).rejects.toThrow('outputPath is required');
  });
});
