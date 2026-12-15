import { createEmptyCategoryCounts, resolveScrubOptions } from './config.js';
import { collectOrderedSpans } from './detectors.js';
import { DeterministicPlaceholderMapper } from './mapper.js';
import type { Finding, ScrubOptions, ScrubResult, ScrubSegment } from './types.js';

function computeLineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

function getLineAndColumn(
  lineStarts: readonly number[],
  offset: number,
): { line: number; column: number } {
  let low = 0;
  let high = lineStarts.length - 1;

  while (low <= high) {
    const mid = (low + high) >> 1;
    const midStart = lineStarts[mid] ?? 0;
    if (midStart <= offset) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  const lineIndex = Math.max(0, high);
  const lineStart = lineStarts[lineIndex] ?? 0;
  return {
    line: lineIndex + 1,
    column: offset - lineStart + 1,
  };
}

export function scrubLog(input: string, options?: ScrubOptions): ScrubResult {
  const resolved = resolveScrubOptions(options);
  const spans = collectOrderedSpans(input, resolved);
  const mapper = new DeterministicPlaceholderMapper();
  const byCategory = createEmptyCategoryCounts();
  const inputLineStarts = computeLineStarts(input);

  const chunks: string[] = [];
  const segments: ScrubSegment[] = [];
  const findings: Finding[] = [];

  let cursor = 0;
  let outputLine = 1;
  let outputColumn = 1;

  const advanceOutputPosition = (chunk: string): void => {
    for (let i = 0; i < chunk.length; i += 1) {
      if (chunk.charCodeAt(i) === 10) {
        outputLine += 1;
        outputColumn = 1;
      } else {
        outputColumn += 1;
      }
    }
  };

  spans.forEach((span, index) => {
    if (span.start > cursor) {
      const plainText = input.slice(cursor, span.start);
      chunks.push(plainText);
      segments.push({ type: 'text', text: plainText });
      advanceOutputPosition(plainText);
    }

    const { placeholder } = mapper.getPlaceholder(span.category, span.rawValue);
    const { line, column } = getLineAndColumn(inputLineStarts, span.start);
    const id = `finding-${index + 1}`;

    byCategory[span.category] += 1;
    findings.push({
      id,
      category: span.category,
      placeholder,
      line,
      column,
      outputLine,
      outputColumn,
      length: span.rawValue.length,
    });

    chunks.push(placeholder);
    segments.push({
      type: 'redaction',
      id,
      category: span.category,
      placeholder,
      line,
      column,
    });
    advanceOutputPosition(placeholder);
    cursor = span.end;
  });

  if (cursor < input.length) {
    const trailing = input.slice(cursor);
    chunks.push(trailing);
    segments.push({ type: 'text', text: trailing });
  }

  return {
    scrubbedText: chunks.join(''),
    report: {
      totalRedactions: findings.length,
      uniqueSecrets: mapper.uniqueCount,
      byCategory,
      findings,
    },
    segments,
  };
}
