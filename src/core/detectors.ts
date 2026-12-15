import {
  API_KEY_PATTERN_SPECS,
  CATEGORY_DEFINITIONS,
  DB_URI_SCHEMES,
  DEFAULT_URL_PARAM_NAMES,
  LOCALHOST_LITERALS,
  NON_SECRET_VALUE_LITERALS,
} from './config.js';
import {
  calculateShannonEntropy,
  hasSecretCharacterDiversity,
  isFalsePositiveToken,
} from './entropy.js';
import type {
  CandidateSpan,
  DetectorCategory,
  ResolvedScrubOptions,
} from './types.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function makeSpan(
  category: DetectorCategory,
  start: number,
  end: number,
  rawValue: string,
): CandidateSpan {
  return {
    category,
    start,
    end,
    rawValue,
    priority: CATEGORY_DEFINITIONS[category].priority,
  };
}

function collectWholeMatchSpans(
  input: string,
  regex: RegExp,
  category: DetectorCategory,
): CandidateSpan[] {
  const spans: CandidateSpan[] = [];
  regex.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(input)) !== null) {
    const value = match[0];
    if (value.length === 0) {
      regex.lastIndex += 1;
      continue;
    }
    spans.push(makeSpan(category, match.index, match.index + value.length, value));
  }

  return spans;
}

function collectPrefixedValueSpans(
  input: string,
  regex: RegExp,
  category: DetectorCategory,
  prefixGroupIndex: number,
  valueGroupIndex: number,
  shouldSkip?: (value: string) => boolean,
): CandidateSpan[] {
  const spans: CandidateSpan[] = [];
  regex.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(input)) !== null) {
    if (match[0].length === 0) {
      regex.lastIndex += 1;
      continue;
    }

    const prefix = match[prefixGroupIndex] ?? '';
    const value = match[valueGroupIndex];
    if (!value || value.length === 0) continue;
    if (shouldSkip?.(value)) continue;

    const start = match.index + prefix.length;
    spans.push(makeSpan(category, start, start + value.length, value));
  }

  return spans;
}

function shouldIgnoreSecretLiteral(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.length === 0) return true;
  if (NON_SECRET_VALUE_LITERALS.has(trimmed.toLowerCase())) return true;
  if (/^\[[A-Z][A-Z0-9_]*_\d+\]$/.test(trimmed)) return true;
  return false;
}

function detectPrivateKeyBlocks(input: string): CandidateSpan[] {
  const regex =
    /-----BEGIN ([A-Z0-9 ]*PRIVATE KEY|PGP PRIVATE KEY BLOCK)-----[\s\S]*?-----END \1-----/g;
  return collectWholeMatchSpans(input, regex, 'private_key_block');
}

function detectDbUris(input: string): CandidateSpan[] {
  const schemes = DB_URI_SCHEMES.map(escapeRegex).join('|');
  const regex = new RegExp(
    `(?:(?:${schemes})|jdbc:[a-z0-9+_-]+):\\/\\/[^/\\s"'<>@]*:[^/\\s"'<>@]*@[^\\s"'<>\\)\\]},;]+`,
    'gi',
  );
  return collectWholeMatchSpans(input, regex, 'db_uri');
}

function detectAuthHeaders(input: string): CandidateSpan[] {
  const spans: CandidateSpan[] = [];

  // Quoted JSON / object headers: group 1 = prefix up to opening quote, group 3 = value
  const quotedAuthHeader =
    /((?:["']?(?:Proxy-)?Authorization["']?[ \t]*:[ \t]*)(["']))((?:Bearer|Basic|Token|ApiKey|Digest|AWS4-HMAC-SHA256)[ \t]+[^"'\r\n]+)(?=\2)/gi;
  spans.push(
    ...collectPrefixedValueSpans(input, quotedAuthHeader, 'auth_header', 1, 3),
  );

  const quotedApiHeader =
    /((?:["']?(?:X-API-Key|X-Auth-Token|X-Access-Token|X-Session-Token)["']?[ \t]*:[ \t]*)(["']))([^"'\r\n]+)(?=\2)/gi;
  spans.push(
    ...collectPrefixedValueSpans(
      input,
      quotedApiHeader,
      'auth_header',
      1,
      3,
      shouldIgnoreSecretLiteral,
    ),
  );

  const quotedCookieHeader =
    /((?:["']?(?:Set-)?Cookie["']?[ \t]*:[ \t]*)(["']))([^"'\r\n]+)(?=\2)/gi;
  spans.push(
    ...collectPrefixedValueSpans(
      input,
      quotedCookieHeader,
      'auth_header',
      1,
      3,
      shouldIgnoreSecretLiteral,
    ),
  );

  // Unquoted HTTP / debug headers: group 1 = prefix, group 2 = value
  const unquotedAuthHeader =
    /((?<![A-Za-z0-9_-])(?:Proxy-)?Authorization[ \t]*:[ \t]*)((?:Bearer|Basic|Token|ApiKey|Digest|AWS4-HMAC-SHA256)[ \t]+[^\r\n"']+)/gi;
  spans.push(
    ...collectPrefixedValueSpans(input, unquotedAuthHeader, 'auth_header', 1, 2),
  );

  const unquotedApiHeader =
    /((?<![A-Za-z0-9_-])(?:X-API-Key|X-Auth-Token|X-Access-Token|X-Session-Token)[ \t]*:[ \t]*)([^\s\r\n"',;\]}]+)/gi;
  spans.push(
    ...collectPrefixedValueSpans(
      input,
      unquotedApiHeader,
      'auth_header',
      1,
      2,
      shouldIgnoreSecretLiteral,
    ),
  );

  const unquotedCookieHeader =
    /((?<![A-Za-z0-9_-])(?:Set-)?Cookie[ \t]*:[ \t]*)([^\r\n"'}]+)/gi;
  spans.push(
    ...collectPrefixedValueSpans(
      input,
      unquotedCookieHeader,
      'auth_header',
      1,
      2,
      shouldIgnoreSecretLiteral,
    ),
  );

  // HAR / structured header objects: { "name": "Cookie", "value": "..." }
  const harHeaderPair =
    /(\{[\s]*["']name["'][ \t]*:[ \t]*["'](?:Proxy-)?(?:Authorization|X-API-Key|X-Auth-Token|X-Access-Token|X-Session-Token|Set-Cookie|Cookie)["'][ \t]*,[\s]*["']value["'][ \t]*:[ \t]*(["']))([^"'\r\n]+)(?=\2)/gi;
  spans.push(
    ...collectPrefixedValueSpans(
      input,
      harHeaderPair,
      'auth_header',
      1,
      3,
      shouldIgnoreSecretLiteral,
    ),
  );

  // Standalone Bearer / Basic credential tokens outside explicit Authorization: header
  const standaloneBearerOrBasic =
    /(?<![A-Za-z0-9_])(?:Bearer|Basic)[ \t]+[A-Za-z0-9._~+/=-]{12,}=*(?![A-Za-z0-9._~+/=-])/g;
  spans.push(...collectWholeMatchSpans(input, standaloneBearerOrBasic, 'auth_header'));

  return spans;
}

function detectJwts(input: string): CandidateSpan[] {
  const regex =
    /(?<![A-Za-z0-9_-])eyJ[A-Za-z0-9_-]{4,}\.ey[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}=*(?![A-Za-z0-9_-])/g;
  return collectWholeMatchSpans(input, regex, 'jwt');
}

function detectApiKeys(input: string): CandidateSpan[] {
  const combined = API_KEY_PATTERN_SPECS.map((spec) => `(?:${spec.bodyPattern})`).join('|');
  const regex = new RegExp(
    `(?<![A-Za-z0-9_-])(?:${combined})(?![A-Za-z0-9_-])`,
    'g',
  );
  return collectWholeMatchSpans(input, regex, 'api_key');
}

function detectUrlParams(input: string): CandidateSpan[] {
  const names = DEFAULT_URL_PARAM_NAMES.map(escapeRegex).join('|');
  const regex = new RegExp(`([?&](?:${names})=)([^&\\s"'<>#]+)`, 'gi');
  return collectPrefixedValueSpans(
    input,
    regex,
    'url_param',
    1,
    2,
    shouldIgnoreSecretLiteral,
  );
}

function detectKvSecrets(input: string, keyNames: readonly string[]): CandidateSpan[] {
  if (keyNames.length === 0) {
    return [];
  }

  const escapedKeys = keyNames.map(escapeRegex).join('|');
  const spans: CandidateSpan[] = [];

  // Escaped JSON strings (e.g. HAR postData.text or serialized logs): \"key\":\"value\"
  const escapedJsonRegex = new RegExp(
    `(\\\\"(?:${escapedKeys})\\\\"[ \\t]*:[ \\t]*\\\\")([^\\r\\n"\\\\]+)(?=\\\\")`,
    'gi',
  );
  spans.push(
    ...collectPrefixedValueSpans(
      input,
      escapedJsonRegex,
      'kv_secret',
      1,
      2,
      shouldIgnoreSecretLiteral,
    ),
  );

  // Quoted values: group 1 = full prefix up to opening quote, group 4 = secret value
  const quotedRegex = new RegExp(
    `((?:^|[\\s,{;(])(["']?)(?:${escapedKeys})\\2[ \\t]*[:=][ \\t]*(["']))([^\\r\\n"']+)(?=\\3)`,
    'gi',
  );
  spans.push(
    ...collectPrefixedValueSpans(
      input,
      quotedRegex,
      'kv_secret',
      1,
      4,
      shouldIgnoreSecretLiteral,
    ),
  );

  // Unquoted values: group 1 = full prefix up to value, group 2 = secret value
  const unquotedRegex = new RegExp(
    `((?:^|[\\s,{;(])(?:${escapedKeys})[ \\t]*[:=][ \\t]*)([^\\s"'\`,;)}\\]\\r\\n]+)`,
    'gi',
  );
  spans.push(
    ...collectPrefixedValueSpans(
      input,
      unquotedRegex,
      'kv_secret',
      1,
      2,
      shouldIgnoreSecretLiteral,
    ),
  );

  return spans;
}

function detectEmails(input: string): CandidateSpan[] {
  const regex =
    /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,63}(?![A-Za-z0-9_-])/g;
  return collectWholeMatchSpans(input, regex, 'email');
}

function isValidIpv6Address(candidate: string): boolean {
  if (!candidate.includes(':')) return false;
  if (candidate.includes(':::')) return false;

  const doubleColonParts = candidate.split('::');
  if (doubleColonParts.length > 2) return false;

  const hasCompression = doubleColonParts.length === 2;
  const leftRaw = doubleColonParts[0] ?? '';
  const rightRaw = hasCompression ? (doubleColonParts[1] ?? '') : '';

  if (
    hasCompression &&
    leftRaw === '' &&
    candidate.startsWith(':') &&
    !candidate.startsWith('::')
  ) {
    return false;
  }
  if (
    hasCompression &&
    rightRaw === '' &&
    candidate.endsWith(':') &&
    !candidate.endsWith('::')
  ) {
    return false;
  }

  const leftSegments = leftRaw.split(':').filter((s) => s.length > 0);
  const rightSegments = rightRaw.split(':').filter((s) => s.length > 0);
  const allSegments = [...leftSegments, ...rightSegments];
  if (allSegments.length === 0 && !hasCompression) {
    return false;
  }

  let embeddedIpv4Count = 0;
  for (let i = 0; i < allSegments.length; i += 1) {
    const seg = allSegments[i];
    if (!seg) return false;

    if (seg.includes('.')) {
      if (i !== allSegments.length - 1) return false;
      if (
        !/^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/.test(
          seg,
        )
      ) {
        return false;
      }
      embeddedIpv4Count = 1;
    } else if (!/^[0-9a-fA-F]{1,4}$/.test(seg)) {
      return false;
    }
  }

  const effectiveGroups = allSegments.length + embeddedIpv4Count;
  if (hasCompression) {
    return effectiveGroups < 8;
  }
  return effectiveGroups === 8;
}

function detectIps(input: string, keepLocalhost: boolean): CandidateSpan[] {
  const spans: CandidateSpan[] = [];

  const ipv4Regex =
    /(?<![\d.vV])(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}(?![\d.])/g;
  for (const span of collectWholeMatchSpans(input, ipv4Regex, 'ip')) {
    if (keepLocalhost && LOCALHOST_LITERALS.has(span.rawValue)) {
      continue;
    }
    spans.push(span);
  }

  const ipv6CandidateRegex =
    /(?<![0-9A-Za-z:])(?:[0-9A-Fa-f]{0,4}:){2,7}[0-9A-Fa-f.]{0,15}(?![0-9A-Za-z:])/g;
  ipv6CandidateRegex.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ipv6CandidateRegex.exec(input)) !== null) {
    const raw = match[0];
    if (!isValidIpv6Address(raw)) {
      continue;
    }
    if (keepLocalhost && LOCALHOST_LITERALS.has(raw.toLowerCase())) {
      continue;
    }
    spans.push(makeSpan('ip', match.index, match.index + raw.length, raw));
  }

  return spans;
}

function overlapsAny(
  start: number,
  end: number,
  accepted: readonly CandidateSpan[],
): boolean {
  for (const existing of accepted) {
    if (start < existing.end && end > existing.start) {
      return true;
    }
  }
  return false;
}

function trimEdgePunctuation(
  token: string,
  baseStart: number,
): { value: string; start: number; end: number } {
  let left = 0;
  let right = token.length;
  const trimSet = new Set(['"', "'", '`', '(', ')', '[', ']', '{', '}', '<', '>', ',', ';']);

  while (left < right && trimSet.has(token.charAt(left))) {
    left += 1;
  }
  while (
    right > left &&
    (trimSet.has(token.charAt(right - 1)) ||
      token.charAt(right - 1) === '.' ||
      token.charAt(right - 1) === ':')
  ) {
    right -= 1;
  }

  return {
    value: token.slice(left, right),
    start: baseStart + left,
    end: baseStart + right,
  };
}

function extractAssignmentCandidates(
  chunk: string,
  baseStart: number,
): Array<{ value: string; start: number; end: number }> {
  const candidates: Array<{ value: string; start: number; end: number }> = [];
  const parts: Array<{ value: string; start: number }> = [];

  // Split compact comma/semicolon lists only when not an HTTP URL
  if (!/^https?:\/\//i.test(chunk) && /[,;]/.test(chunk)) {
    let partStart = 0;
    for (let i = 0; i <= chunk.length; i += 1) {
      if (i === chunk.length || chunk.charAt(i) === ',' || chunk.charAt(i) === ';') {
        const sub = chunk.slice(partStart, i);
        if (sub.length > 0) {
          parts.push({ value: sub, start: baseStart + partStart });
        }
        partStart = i + 1;
      }
    }
  } else {
    parts.push({ value: chunk, start: baseStart });
  }

  for (const part of parts) {
    const trimmed = trimEdgePunctuation(part.value, part.start);
    if (trimmed.value.length === 0) continue;

    // Check key=value without breaking trailing base64 padding (= / ==)
    const eqIndex = trimmed.value.indexOf('=');
    if (eqIndex > 0 && eqIndex < trimmed.value.length - 1) {
      const lhs = trimmed.value.slice(0, eqIndex);
      const nextChar = trimmed.value.charAt(eqIndex + 1);
      if (nextChar !== '=' && /^["']?[A-Za-z_][A-Za-z0-9_.-]*["']?$/.test(lhs)) {
        const rhs = trimEdgePunctuation(
          trimmed.value.slice(eqIndex + 1),
          trimmed.start + eqIndex + 1,
        );
        if (rhs.value.length > 0) {
          candidates.push(rhs);
          continue;
        }
      }
    }

    // Check key:value when not an HTTP URL
    const colonIndex = trimmed.value.indexOf(':');
    if (
      colonIndex > 0 &&
      colonIndex < trimmed.value.length - 1 &&
      !/^https?:\/\//i.test(trimmed.value)
    ) {
      const lhs = trimmed.value.slice(0, colonIndex);
      if (/^["']?[A-Za-z_][A-Za-z0-9_.-]*["']?$/.test(lhs)) {
        const rhs = trimEdgePunctuation(
          trimmed.value.slice(colonIndex + 1),
          trimmed.start + colonIndex + 1,
        );
        if (rhs.value.length > 0) {
          candidates.push(rhs);
          continue;
        }
      }
    }

    candidates.push(trimmed);
  }

  return candidates;
}

function detectHighEntropyTokens(
  input: string,
  options: ResolvedScrubOptions,
  acceptedSpans: readonly CandidateSpan[],
): CandidateSpan[] {
  const spans: CandidateSpan[] = [];
  const whitespaceChunkRegex = /\S+/g;
  whitespaceChunkRegex.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = whitespaceChunkRegex.exec(input)) !== null) {
    const trimmed = trimEdgePunctuation(match[0], match.index);
    if (trimmed.value.length === 0) continue;

    if (overlapsAny(trimmed.start, trimmed.end, acceptedSpans)) {
      continue;
    }

    if (/^https?:\/\//i.test(trimmed.value) && !trimmed.value.includes('@')) {
      continue;
    }

    if (isFalsePositiveToken(trimmed.value)) {
      continue;
    }

    const candidates = extractAssignmentCandidates(trimmed.value, trimmed.start);
    for (const candidate of candidates) {
      if (candidate.value.length < options.minEntropyLength) continue;
      if (overlapsAny(candidate.start, candidate.end, acceptedSpans)) continue;
      if (options.ignoreValues.has(candidate.value)) continue;
      if (isFalsePositiveToken(candidate.value)) continue;
      if (!hasSecretCharacterDiversity(candidate.value)) continue;

      const entropy = calculateShannonEntropy(candidate.value);
      if (entropy >= options.entropyThreshold) {
        spans.push(
          makeSpan('high_entropy', candidate.start, candidate.end, candidate.value),
        );
      }
    }
  }

  return spans;
}

function detectCustomPatterns(
  input: string,
  options: ResolvedScrubOptions,
): CandidateSpan[] {
  const spans: CandidateSpan[] = [];
  for (const rule of options.customPatterns) {
    if (!rule.pattern) continue;
    try {
      const flags = rule.flags?.includes('g') ? rule.flags : `${rule.flags ?? ''}g`;
      const regex = new RegExp(rule.pattern, flags);
      const category = rule.category ?? 'api_key';
      spans.push(...collectWholeMatchSpans(input, regex, category));
    } catch {
      // Ignore invalid user-supplied custom regexes instead of crashing scrubbing
    }
  }
  return spans;
}

export function collectOrderedSpans(
  input: string,
  options: ResolvedScrubOptions,
): CandidateSpan[] {
  const candidates: CandidateSpan[] = [];

  if (options.detectors.private_key_block) {
    candidates.push(...detectPrivateKeyBlocks(input));
  }
  if (options.detectors.db_uri) {
    candidates.push(...detectDbUris(input));
  }
  if (options.detectors.auth_header) {
    candidates.push(...detectAuthHeaders(input));
  }
  if (options.detectors.jwt) {
    candidates.push(...detectJwts(input));
  }
  if (options.detectors.api_key) {
    candidates.push(...detectApiKeys(input));
  }
  if (options.detectors.url_param) {
    candidates.push(...detectUrlParams(input));
  }
  if (options.detectors.kv_secret) {
    candidates.push(...detectKvSecrets(input, options.secretKeyNames));
  }
  if (options.detectors.email) {
    candidates.push(...detectEmails(input));
  }
  if (options.detectors.ip) {
    candidates.push(...detectIps(input, options.keepLocalhost));
  }
  if (options.customPatterns.length > 0) {
    candidates.push(...detectCustomPatterns(input, options));
  }

  const filteredCandidates = candidates.filter(
    (span) => !options.ignoreValues.has(span.rawValue),
  );

  filteredCandidates.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.start !== b.start) return a.start - b.start;
    return b.end - b.start - (a.end - a.start);
  });

  const accepted: CandidateSpan[] = [];
  for (const span of filteredCandidates) {
    if (!overlapsAny(span.start, span.end, accepted)) {
      accepted.push(span);
    }
  }

  if (options.detectors.high_entropy) {
    const entropySpans = detectHighEntropyTokens(input, options, accepted);
    for (const span of entropySpans) {
      if (!overlapsAny(span.start, span.end, accepted)) {
        accepted.push(span);
      }
    }
  }

  accepted.sort((a, b) => a.start - b.start);
  return accepted;
}
