import {
  CATEGORY_DEFINITIONS,
  CATEGORY_ORDER,
  DEFAULT_THRESHOLDS,
} from '../core/index.js';
import type { AuditReport, DetectorCategory } from '../core/index.js';

function style(text: string, code: string, useColor: boolean): string {
  return useColor ? `\u001b[${code}m${text}\u001b[0m` : text;
}

export function formatHelpText(version: string): string {
  const categories = CATEGORY_ORDER.join(', ');
  return [
    `log-sieve v${version} — Local-first secret & PII scrubber for logs and stack traces`,
    '',
    'USAGE:',
    '  log-sieve <file> [options]',
    '  cat app.log | log-sieve [options]',
    '',
    'OPTIONS:',
    '  -o, --out <file>         Write scrubbed output to <file> instead of stdout',
    '  -r, --report             Print redaction audit summary to stderr (pipe-safe)',
    '      --json               Output full { scrubbedText, report } JSON to stdout/--out',
    '      --json-report        Print audit report JSON to stderr',
    '      --strict             Lower Shannon entropy threshold to ' +
      `${DEFAULT_THRESHOLDS.strictEntropyThreshold} (default ${DEFAULT_THRESHOLDS.entropyThreshold})`,
    '      --threshold <num>    Explicit Shannon entropy threshold (0 < num <= 8)',
    '      --keep-ips           Do not redact IPv4 or IPv6 addresses',
    '      --keep-localhost     Keep 127.0.0.1 and ::1 while redacting other IPs',
    '      --keep-emails        Do not redact email addresses',
    '      --ignore <val,...>   Comma-separated or repeated exact values to ignore',
    '      --disable <cat,...>  Disable specific detector categories',
    '      --only <cat,...>     Run only the specified detector categories',
    '      --check              Exit with code 2 if any secrets are redacted (CI mode)',
    '  -h, --help               Show this help message',
    '  -v, --version            Show version',
    '',
    'CATEGORIES:',
    `  ${categories}`,
  ].join('\n');
}

export function formatAuditReportText(
  report: AuditReport,
  useColor: boolean,
): string {
  const linesByCategory = new Map<DetectorCategory, number[]>();
  for (const finding of report.findings) {
    const existing = linesByCategory.get(finding.category) ?? [];
    if (!existing.includes(finding.line)) {
      existing.push(finding.line);
    }
    linesByCategory.set(finding.category, existing);
  }

  const header = style(
    `[log-sieve] Audit Summary: ${report.totalRedactions} redaction(s), ${report.uniqueSecrets} unique secret(s)`,
    '1;36',
    useColor,
  );

  if (report.totalRedactions === 0) {
    return `${header}\n  ${style('No secrets or PII detected.', '32', useColor)}`;
  }

  const rows: string[] = [header];
  for (const category of CATEGORY_ORDER) {
    const count = report.byCategory[category];
    if (count === 0) continue;
    const def = CATEGORY_DEFINITIONS[category];
    const lineList = linesByCategory.get(category) ?? [];
    const lineSuffix =
      lineList.length > 0
        ? ` (line${lineList.length === 1 ? '' : 's'} ${lineList.join(', ')})`
        : '';
    rows.push(
      `  • ${style(def.label.padEnd(14), '33', useColor)} ${String(count).padStart(3)}${lineSuffix}`,
    );
  }

  return rows.join('\n');
}
