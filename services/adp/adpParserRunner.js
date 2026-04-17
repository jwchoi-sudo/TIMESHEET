const { spawn } = require('child_process');

const DEFAULT_TIMEOUT_MS = 5 * 60 * 1000;

function buildParserArgs({ parserScriptPath, inputPaths, outputPath, extraArgs }) {
  if (!parserScriptPath || typeof parserScriptPath !== 'string') {
    throw new Error('parserScriptPath is required');
  }
  if (!Array.isArray(inputPaths) || inputPaths.length === 0) {
    throw new Error('inputPaths must contain at least one path');
  }
  if (!outputPath || typeof outputPath !== 'string') {
    throw new Error('outputPath is required');
  }

  const args = [parserScriptPath];
  inputPaths.forEach((inputPath) => {
    args.push('--input', String(inputPath));
  });
  args.push('--output', outputPath);

  if (Array.isArray(extraArgs) && extraArgs.length > 0) {
    args.push(...extraArgs.map((arg) => String(arg)));
  }

  return args;
}

async function runAdpParser(options) {
  const {
    pythonPath = 'python',
    parserScriptPath,
    inputPaths = [],
    outputPath,
    extraArgs = [],
    timeoutMs = DEFAULT_TIMEOUT_MS,
    cwd,
    env,
  } = options || {};

  const args = buildParserArgs({
    parserScriptPath,
    inputPaths,
    outputPath,
    extraArgs,
  });

  const startedAtMs = Date.now();
  let timedOut = false;

  return new Promise((resolve, reject) => {
    let settled = false;
    const child = spawn(pythonPath, args, {
      cwd,
      env,
      shell: false,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';

    const timeoutHandle = setTimeout(() => {
      timedOut = true;
      child.kill('SIGTERM');
    }, timeoutMs);

    const finish = (payload) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeoutHandle);
      resolve(payload);
    };

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeoutHandle);
      reject(error);
    });

    child.on('close', (exitCode, signal) => {
      const durationMs = Date.now() - startedAtMs;
      const status = timedOut
        ? 'timed_out'
        : exitCode === 0
          ? 'succeeded'
          : 'failed';

      finish({
        ok: status === 'succeeded',
        status,
        exitCode,
        stdout,
        stderr,
        timedOut,
        signal,
        durationMs,
      });
    });
  });
}

module.exports = {
  runAdpParser,
  buildParserArgs,
};
