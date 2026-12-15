import { CATEGORY_ORDER } from '../core/index.js';
import type { DetectorCategory, ScrubOptions } from '../core/index.js';

export interface ParsedCliOptions {
  inputFile: string | null;
  outFile: string | null;
  printReport: boolean;
  printJsonReport: boolean;
  jsonOutput: boolean;
  checkMode: boolean;
  scrubOptions: ScrubOptions;
}

export type CliParseResult =
  | { kind: 'help' }
  | { kind: 'version' }
  | { kind: 'error'; message: string }
  | { kind: 'run'; options: ParsedCliOptions };

const VALID_CATEGORIES = new Set<string>(CATEGORY_ORDER);

function takeFlagValue(
  argv: readonly string[],
  index: number,
  flag: string,
): { value: string; nextIndex: number } | { error: string } {
  const inlineEq = flag.indexOf('=');
  if (inlineEq !== -1) {
    const val = flag.slice(inlineEq + 1);
    if (val.length === 0) {
      return { error: `Flag ${flag.slice(0, inlineEq)} requires a non-empty value.` };
    }
    return { value: val, nextIndex: index };
  }

  const next = argv[index + 1];
  if (next === undefined || next.startsWith('-')) {
    return { error: `Flag ${flag} requires a value.` };
  }
  return { value: next, nextIndex: index + 1 };
}

function splitCsvValues(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function parseCliArgs(argv: readonly string[]): CliParseResult {
  let inputFile: string | null = null;
  let outFile: string | null = null;
  let printReport = false;
  let printJsonReport = false;
  let jsonOutput = false;
  let checkMode = false;
  let strict = false;
  let keepIps = false;
  let keepLocalhost = false;
  let keepEmails = false;
  let entropyThreshold: number | undefined;
  const ignoreValues: string[] = [];
  const disabledCategories = new Set<DetectorCategory>();
  let onlyCategories: Set<DetectorCategory> | null = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === undefined) continue;

    if (arg === '-h' || arg === '--help') {
      return { kind: 'help' };
    }
    if (arg === '-v' || arg === '--version') {
      return { kind: 'version' };
    }

    if (arg === '-r' || arg === '--report') {
      printReport = true;
      continue;
    }
    if (arg === '--json-report') {
      printJsonReport = true;
      continue;
    }
    if (arg === '--json') {
      jsonOutput = true;
      continue;
    }
    if (arg === '--check') {
      checkMode = true;
      continue;
    }
    if (arg === '--strict') {
      strict = true;
      continue;
    }
    if (arg === '--keep-ips') {
      keepIps = true;
      continue;
    }
    if (arg === '--keep-localhost') {
      keepLocalhost = true;
      continue;
    }
    if (arg === '--keep-emails') {
      keepEmails = true;
      continue;
    }

    if (arg === '-o' || arg === '--out' || arg.startsWith('--out=')) {
      const taken = takeFlagValue(argv, i, arg);
      if ('error' in taken) return { kind: 'error', message: taken.error };
      outFile = taken.value;
      i = taken.nextIndex;
      continue;
    }

    if (arg === '--threshold' || arg.startsWith('--threshold=')) {
      const taken = takeFlagValue(argv, i, arg);
      if ('error' in taken) return { kind: 'error', message: taken.error };
      const parsed = Number(taken.value);
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 8) {
        return {
          kind: 'error',
          message: `Invalid --threshold "${taken.value}". Expected a number between 0 and 8.`,
        };
      }
      entropyThreshold = parsed;
      i = taken.nextIndex;
      continue;
    }

    if (arg === '--ignore' || arg.startsWith('--ignore=')) {
      const taken = takeFlagValue(argv, i, arg);
      if ('error' in taken) return { kind: 'error', message: taken.error };
      ignoreValues.push(...splitCsvValues(taken.value));
      i = taken.nextIndex;
      continue;
    }

    if (arg === '--disable' || arg.startsWith('--disable=')) {
      const taken = takeFlagValue(argv, i, arg);
      if ('error' in taken) return { kind: 'error', message: taken.error };
      for (const cat of splitCsvValues(taken.value)) {
        if (!VALID_CATEGORIES.has(cat)) {
          return {
            kind: 'error',
            message: `Unknown detector category "${cat}". Valid categories: ${CATEGORY_ORDER.join(', ')}`,
          };
        }
        disabledCategories.add(cat as DetectorCategory);
      }
      i = taken.nextIndex;
      continue;
    }

    if (arg === '--only' || arg.startsWith('--only=')) {
      const taken = takeFlagValue(argv, i, arg);
      if ('error' in taken) return { kind: 'error', message: taken.error };
      onlyCategories = onlyCategories ?? new Set<DetectorCategory>();
      for (const cat of splitCsvValues(taken.value)) {
        if (!VALID_CATEGORIES.has(cat)) {
          return {
            kind: 'error',
            message: `Unknown detector category "${cat}". Valid categories: ${CATEGORY_ORDER.join(', ')}`,
          };
        }
        onlyCategories.add(cat as DetectorCategory);
      }
      i = taken.nextIndex;
      continue;
    }

    if (arg === '-') {
      if (inputFile !== null) {
        return { kind: 'error', message: `Unexpected extra argument "${arg}".` };
      }
      inputFile = '-';
      continue;
    }

    if (arg.startsWith('-')) {
      return { kind: 'error', message: `Unknown option "${arg}". Use --help to see valid flags.` };
    }

    if (inputFile !== null) {
      return {
        kind: 'error',
        message: `Unexpected extra positional argument "${arg}". Only one input file is supported.`,
      };
    }
    inputFile = arg;
  }

  const detectors: Partial<Record<DetectorCategory, boolean>> = {};
  if (onlyCategories !== null) {
    for (const cat of CATEGORY_ORDER) {
      detectors[cat] = onlyCategories.has(cat) && !disabledCategories.has(cat);
    }
  } else {
    for (const cat of disabledCategories) {
      detectors[cat] = false;
    }
  }

  const scrubOptions: ScrubOptions = {
    detectors,
    strict,
    keepIps,
    keepLocalhost,
    keepEmails,
    ignoreValues,
    ...(entropyThreshold !== undefined ? { entropyThreshold } : {}),
  };

  return {
    kind: 'run',
    options: {
      inputFile,
      outFile,
      printReport,
      printJsonReport,
      jsonOutput,
      checkMode,
      scrubOptions,
    },
  };
}
