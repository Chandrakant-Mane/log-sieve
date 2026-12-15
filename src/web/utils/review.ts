import type { DetectorCategory, ScrubResult } from '../../core/index.js';

export interface ReviewItem {
  key: string;
  category: DetectorCategory;
  baselinePlaceholder: string;
  rawValue: string;
  maskedPreview: string;
  occurrences: number;
  lines: number[];
  firstSourcePos: string;
  sourcePositions: string[];
}

function buildLineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

function extractRawSlice(
  text: string,
  lineStarts: readonly number[],
  line: number,
  column: number,
  length: number,
): string {
  const lineStart = lineStarts[line - 1] ?? 0;
  const startOffset = lineStart + (column - 1);
  return text.slice(startOffset, startOffset + length);
}

export function maskSecretPreview(rawValue: string): string {
  const singleLine = rawValue.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= 6) {
    return `${singleLine.slice(0, 1)}••••`;
  }
  if (singleLine.length <= 14) {
    return `${singleLine.slice(0, 3)}••••${singleLine.slice(-2)}`;
  }
  return `${singleLine.slice(0, 5)}••••••${singleLine.slice(-4)}`;
}

export function buildReviewItems(
  rawInput: string,
  baselineResult: ScrubResult,
): ReviewItem[] {
  if (baselineResult.report.findings.length === 0) {
    return [];
  }

  const lineStarts = buildLineStarts(rawInput);
  const grouped = new Map<string, ReviewItem>();

  for (const finding of baselineResult.report.findings) {
    const rawValue = extractRawSlice(
      rawInput,
      lineStarts,
      finding.line,
      finding.column,
      finding.length,
    );
    const posKey = `${finding.line}:${finding.column}`;
    const existing = grouped.get(finding.placeholder);

    if (existing) {
      existing.occurrences += 1;
      if (!existing.lines.includes(finding.line)) {
        existing.lines.push(finding.line);
      }
      existing.sourcePositions.push(posKey);
    } else {
      grouped.set(finding.placeholder, {
        key: `${finding.category}\u0000${rawValue}`,
        category: finding.category,
        baselinePlaceholder: finding.placeholder,
        rawValue,
        maskedPreview: maskSecretPreview(rawValue),
        occurrences: 1,
        lines: [finding.line],
        firstSourcePos: posKey,
        sourcePositions: [posKey],
      });
    }
  }

  return [...grouped.values()];
}
