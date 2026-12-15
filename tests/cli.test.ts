import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';
import { parseCliArgs } from '../src/cli/args.js';
import { runCli } from '../src/cli/index.js';

const execFileAsync = promisify(execFile);

describe('CLI argument parser', () => {
  it('parses flags, repeatable --ignore, --only, and positional input file', () => {
    const parsed = parseCliArgs([
      'server.log',
      '--out',
      'clean.log',
      '--report',
      '--strict',
      '--keep-ips',
      '--keep-emails',
      '--ignore',
      '10.0.0.1,foo',
      '--ignore=bar',
      '--check',
    ]);

    expect(parsed.kind).toBe('run');
    if (parsed.kind !== 'run') return;

    expect(parsed.options.inputFile).toBe('server.log');
    expect(parsed.options.outFile).toBe('clean.log');
    expect(parsed.options.printReport).toBe(true);
    expect(parsed.options.checkMode).toBe(true);
    expect(parsed.options.scrubOptions.strict).toBe(true);
    expect(parsed.options.scrubOptions.keepIps).toBe(true);
    expect(parsed.options.scrubOptions.keepEmails).toBe(true);
    expect(parsed.options.scrubOptions.ignoreValues).toEqual([
      '10.0.0.1',
      'foo',
      'bar',
    ]);
  });

  it('rejects unknown flags and invalid thresholds cleanly', () => {
    const unknown = parseCliArgs(['--bogus']);
    expect(unknown.kind).toBe('error');

    const badThreshold = parseCliArgs(['--threshold', '99']);
    expect(badThreshold.kind).toBe('error');

    const badCategory = parseCliArgs(['--disable', 'nonexistent']);
    expect(badCategory.kind).toBe('error');
  });
});

describe('CLI execution', () => {
  it('reads from stdin and writes pipe-safe report to stderr', async () => {
    let stdout = '';
    let stderr = '';

    const code = await runCli(['--report'], {
      isStdinTty: false,
      isStderrTty: false,
      readStdin: async () => 'ip=10.24.18.9 email=user@example.com',
      stdoutWrite: (chunk) => {
        stdout += chunk;
      },
      stderrWrite: (chunk) => {
        stderr += chunk;
      },
    });

    expect(code).toBe(0);
    expect(stdout).toBe('ip=[IP_1] email=[EMAIL_1]');
    expect(stderr).toContain('Audit Summary: 2 redaction(s), 2 unique secret(s)');
    expect(stderr).not.toContain('10.24.18.9');
    expect(stderr).not.toContain('user@example.com');
  });

  it('supports --json, --out, and --check exit code 2 on real files', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'log-sieve-cli-'));
    try {
      const inFile = join(dir, 'app.log');
      const outFile = join(dir, 'clean.json');
      await writeFile(inFile, 'password=my_secret_pass_99 host=10.0.0.5', 'utf8');

      let stdout = '';
      let stderr = '';
      const code = await runCli([inFile, '--out', outFile, '--json', '--check'], {
        isStdinTty: true,
        isStderrTty: false,
        stdoutWrite: (chunk) => {
          stdout += chunk;
        },
        stderrWrite: (chunk) => {
          stderr += chunk;
        },
      });

      expect(code).toBe(2);
      expect(stdout).toBe('');
      expect(stderr).toBe('');

      const written = JSON.parse(await readFile(outFile, 'utf8')) as {
        scrubbedText: string;
        report: { totalRedactions: number };
      };
      expect(written.scrubbedText).toBe('password=[SECRET_1] host=[IP_1]');
      expect(written.report.totalRedactions).toBe(2);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('fails fast with helpful error when invoked with TTY stdin and no file', async () => {
    let stderr = '';
    const code = await runCli([], {
      isStdinTty: true,
      isStderrTty: false,
      stdoutWrite: () => {},
      stderrWrite: (chunk) => {
        stderr += chunk;
      },
    });

    expect(code).toBe(1);
    expect(stderr).toContain('No input file specified');
  });

  it('runs the built CLI binary cleanly against sample log files', async () => {
    const samplePath = resolve('samples/spring-boot-crash.log');
    const cliEntry = resolve('dist/cli/cli/index.js');
    // Verify built artifact works end-to-end once tsc -p tsconfig.cli.json has compiled
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      [cliEntry, samplePath, '--report', '--keep-localhost'],
    );

    expect(stdout).toContain('[DB_URI_1]');
    expect(stdout).toContain('[AUTH_HEADER_1]');
    expect(stdout).toContain('[JWT_1]');
    expect(stdout).toContain('[API_KEY_1]');
    expect(stdout).toContain('[HIGH_ENTROPY_1]');
    expect(stdout).not.toContain('[HIGH_ENTROPY_2]');
    expect(stdout).toContain('com.example.service.OrderController.dispatchWebhook(OrderController.java:142)');
    expect(stdout).toContain('127.0.0.1');
    expect(stderr).toContain('Audit Summary:');
  });
});
