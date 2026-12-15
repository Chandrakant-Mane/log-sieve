#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scrubLog } from '../core/index.js';
import { parseCliArgs } from './args.js';
import { formatAuditReportText, formatHelpText } from './formatter.js';

export interface CliIo {
  readStdin: () => Promise<string>;
  isStdinTty: boolean;
  isStderrTty: boolean;
  stdoutWrite: (chunk: string) => void;
  stderrWrite: (chunk: string) => void;
  noColor?: boolean;
}

function getPackageVersion(): string {
  const require = createRequire(import.meta.url);
  const pkg = require('../../package.json') as { version?: string };
  return pkg.version ?? '0.0.0';
}

async function readAllStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function createDefaultIo(): CliIo {
  return {
    readStdin: readAllStdin,
    isStdinTty: Boolean(process.stdin.isTTY),
    isStderrTty: Boolean(process.stderr.isTTY),
    stdoutWrite: (chunk: string) => {
      process.stdout.write(chunk);
    },
    stderrWrite: (chunk: string) => {
      process.stderr.write(chunk);
    },
    noColor: Boolean(process.env.NO_COLOR),
  };
}

export async function runCli(
  argv: readonly string[],
  ioOverrides?: Partial<CliIo>,
): Promise<number> {
  const io: CliIo = { ...createDefaultIo(), ...ioOverrides };
  const useColor = io.isStderrTty && !io.noColor;
  const parsed = parseCliArgs(argv);

  if (parsed.kind === 'help') {
    io.stdoutWrite(`${formatHelpText(getPackageVersion())}\n`);
    return 0;
  }

  if (parsed.kind === 'version') {
    io.stdoutWrite(`${getPackageVersion()}\n`);
    return 0;
  }

  if (parsed.kind === 'error') {
    io.stderrWrite(`log-sieve error: ${parsed.message}\n`);
    return 1;
  }

  const { options } = parsed;
  let inputText: string;

  try {
    if (options.inputFile !== null && options.inputFile !== '-') {
      inputText = await readFile(options.inputFile, 'utf8');
    } else {
      if (options.inputFile === null && io.isStdinTty) {
        io.stderrWrite(
          'log-sieve error: No input file specified and stdin is a TTY. Pipe input or pass a file path.\nRun `log-sieve --help` for usage.\n',
        );
        return 1;
      }
      inputText = await io.readStdin();
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    io.stderrWrite(`log-sieve error: Failed to read input: ${message}\n`);
    return 1;
  }

  const result = scrubLog(inputText, options.scrubOptions);
  const outputPayload = options.jsonOutput
    ? `${JSON.stringify({ scrubbedText: result.scrubbedText, report: result.report }, null, 2)}\n`
    : result.scrubbedText;

  if (options.outFile !== null) {
    try {
      await writeFile(options.outFile, outputPayload, 'utf8');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      io.stderrWrite(`log-sieve error: Failed to write "${options.outFile}": ${message}\n`);
      return 1;
    }
  } else {
    io.stdoutWrite(outputPayload);
  }

  if (options.printJsonReport) {
    io.stderrWrite(`${JSON.stringify(result.report, null, 2)}\n`);
  } else if (options.printReport) {
    io.stderrWrite(`${formatAuditReportText(result.report, useColor)}\n`);
  }

  if (options.checkMode && result.report.totalRedactions > 0) {
    return 2;
  }

  return 0;
}

function isExecutedDirectly(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return resolve(entry) === resolve(fileURLToPath(import.meta.url));
  }
}

if (isExecutedDirectly()) {
  runCli(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      process.stderr.write(`log-sieve fatal error: ${message}\n`);
      process.exitCode = 1;
    },
  );
}
