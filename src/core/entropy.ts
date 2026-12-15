const PLACEHOLDER_REGEX = /^\[[A-Z][A-Z0-9_]*_\d+\]$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_TIMESTAMP_REGEX =
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i;
const CREDENTIAL_FREE_URL_REGEX = /^https?:\/\/[^@\s]+$/i;
const DOTTED_QUALIFIED_NAME_REGEX =
  /^[a-zA-Z_$][\w$]*(?:\.[a-zA-Z_$][\w$]*){2,}(?:\([A-Za-z0-9_.$]+(?::\d+)?\)?)?(?::\d+)?(?:#[a-zA-Z_$][\w$]*)?$/;
const FILE_PATH_REGEX =
  /^(?:(?:[A-Za-z]:[\\/]|\/|\.\.?\/)[A-Za-z0-9_.-]+(?:[\\/][A-Za-z0-9_.-]+)*(?::\d+(?::\d+)?)?|[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)+\.[A-Za-z0-9]{1,8}(?::\d+(?::\d+)?)?)$/;
const LOWER_MULTIWORD_IDENTIFIER_REGEX = /^[a-z]+(?:[_-][a-z]+)+$/;
const HEX_DIGEST_REGEX = /^(?:sha(?:1|256|384|512):)?[0-9a-f]{32,128}$/;
const CODE_SYMBOL_SUFFIX_REGEX =
  /^[A-Z][A-Za-z0-9]*(?:Exception|Error|Throwable|Controller|Service|Repository|Factory|Configuration|Interceptor|Middleware|Dispatcher|Servlet|Template|Builder|Adapter|Listener|Handler|Validator|Serializer|Manager|Provider)$/;

export function calculateShannonEntropy(value: string): number {
  if (value.length === 0) {
    return 0;
  }

  const counts = new Map<string, number>();
  for (let i = 0; i < value.length; i += 1) {
    const ch = value.charAt(i);
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }

  let entropy = 0;
  const len = value.length;
  for (const count of counts.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }

  return entropy;
}

export function isFalsePositiveToken(token: string): boolean {
  if (PLACEHOLDER_REGEX.test(token)) {
    return true;
  }
  if (UUID_REGEX.test(token)) {
    return true;
  }
  if (ISO_TIMESTAMP_REGEX.test(token)) {
    return true;
  }
  if (CREDENTIAL_FREE_URL_REGEX.test(token)) {
    return true;
  }
  if (DOTTED_QUALIFIED_NAME_REGEX.test(token)) {
    return true;
  }
  if (FILE_PATH_REGEX.test(token)) {
    return true;
  }
  if (LOWER_MULTIWORD_IDENTIFIER_REGEX.test(token)) {
    return true;
  }
  if (HEX_DIGEST_REGEX.test(token)) {
    return true;
  }
  if (CODE_SYMBOL_SUFFIX_REGEX.test(token)) {
    return true;
  }
  return false;
}

export function hasSecretCharacterDiversity(token: string): boolean {
  let classes = 0;
  if (/[a-z]/.test(token)) classes += 1;
  if (/[A-Z]/.test(token)) classes += 1;
  if (/[0-9]/.test(token)) classes += 1;
  if (/[^A-Za-z0-9]/.test(token)) classes += 1;
  return classes >= 2;
}
