import type {
  CategoryDefinition,
  DetectorCategory,
  DetectorToggleMap,
  ResolvedScrubOptions,
  ScrubOptions,
} from './types.js';

export const CATEGORY_ORDER: readonly DetectorCategory[] = [
  'private_key_block',
  'db_uri',
  'auth_header',
  'jwt',
  'api_key',
  'url_param',
  'kv_secret',
  'email',
  'ip',
  'high_entropy',
] as const;

export const CATEGORY_DEFINITIONS: Record<DetectorCategory, CategoryDefinition> = {
  private_key_block: {
    category: 'private_key_block',
    label: 'Private Keys',
    placeholderPrefix: 'PRIVATE_KEY',
    priority: 1,
    defaultEnabled: true,
    tone: 'critical',
    description: 'Multi-line PEM, RSA, EC, OpenSSH, and PGP private key blocks',
  },
  db_uri: {
    category: 'db_uri',
    label: 'DB URIs',
    placeholderPrefix: 'DB_URI',
    priority: 2,
    defaultEnabled: true,
    tone: 'critical',
    description: 'Database & broker connection strings with embedded credentials',
  },
  auth_header: {
    category: 'auth_header',
    label: 'Auth Headers',
    placeholderPrefix: 'AUTH_HEADER',
    priority: 3,
    defaultEnabled: true,
    tone: 'critical',
    description: 'Authorization Bearer/Basic, X-API-Key, and Cookie headers',
  },
  jwt: {
    category: 'jwt',
    label: 'JWTs',
    placeholderPrefix: 'JWT',
    priority: 4,
    defaultEnabled: true,
    tone: 'high',
    description: 'Signed JSON Web Tokens (header.payload.signature)',
  },
  api_key: {
    category: 'api_key',
    label: 'API Keys',
    placeholderPrefix: 'API_KEY',
    priority: 5,
    defaultEnabled: true,
    tone: 'critical',
    description: 'Provider-prefixed keys (AWS, GitHub, Stripe, OpenAI, Slack, Google)',
  },
  url_param: {
    category: 'url_param',
    label: 'URL Secrets',
    placeholderPrefix: 'URL_PARAM',
    priority: 6,
    defaultEnabled: true,
    tone: 'high',
    description: 'Sensitive URL query parameter values (?token=, ?sig=, ?code=)',
  },
  kv_secret: {
    category: 'kv_secret',
    label: 'KV Secrets',
    placeholderPrefix: 'SECRET',
    priority: 7,
    defaultEnabled: true,
    tone: 'high',
    description: 'Key-value secret assignments in logs, JSON, YAML, and .env dumps',
  },
  email: {
    category: 'email',
    label: 'Emails',
    placeholderPrefix: 'EMAIL',
    priority: 8,
    defaultEnabled: true,
    tone: 'medium',
    description: 'User and service email addresses',
  },
  ip: {
    category: 'ip',
    label: 'IP Addresses',
    placeholderPrefix: 'IP',
    priority: 9,
    defaultEnabled: true,
    tone: 'info',
    description: 'IPv4 and IPv6 addresses',
  },
  high_entropy: {
    category: 'high_entropy',
    label: 'High Entropy',
    placeholderPrefix: 'HIGH_ENTROPY',
    priority: 10,
    defaultEnabled: true,
    tone: 'medium',
    description: 'Unnamed high-randomness tokens detected via Shannon entropy',
  },
};

export const DEFAULT_THRESHOLDS = {
  entropyThreshold: 4.3,
  strictEntropyThreshold: 3.8,
  minEntropyLength: 20,
} as const;

export const DEFAULT_SECRET_KEY_NAMES: readonly string[] = [
  'password',
  'passwd',
  'pwd',
  'secret',
  'token',
  'api_key',
  'apikey',
  'private_key',
  'privatekey',
  'access_token',
  'accesstoken',
  'refresh_token',
  'refreshtoken',
  'id_token',
  'idtoken',
  'client_secret',
  'clientsecret',
  'auth_token',
  'authtoken',
  'signing_secret',
  'signingsecret',
  'encryption_key',
  'encryptionkey',
  'jwt_secret',
  'jwtsecret',
  'db_password',
  'dbpassword',
  'session_secret',
  'sessionsecret',
  'aws_secret_access_key',
  'webhook_secret',
  'master_key',
];

export const DEFAULT_URL_PARAM_NAMES: readonly string[] = [
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'api_key',
  'apikey',
  'secret',
  'client_secret',
  'password',
  'passwd',
  'code',
  'auth',
  'sig',
  'signature',
  'X-Amz-Signature',
  'X-Amz-Security-Token',
  'X-Amz-Credential',
];

export const DB_URI_SCHEMES: readonly string[] = [
  'postgres',
  'postgresql',
  'mysql',
  'mongodb',
  'mongodb+srv',
  'redis',
  'rediss',
  'amqp',
  'amqps',
  'mssql',
  'cockroachdb',
  'mariadb',
];

export const API_KEY_PATTERN_SPECS: ReadonlyArray<{
  provider: string;
  bodyPattern: string;
}> = [
  { provider: 'AWS Access Key', bodyPattern: 'AKIA[0-9A-Z]{16}' },
  { provider: 'AWS Temporary Key', bodyPattern: 'ASIA[0-9A-Z]{16}' },
  { provider: 'GitHub Token', bodyPattern: 'gh[pousr]_[A-Za-z0-9_]{20,}' },
  { provider: 'GitHub Fine-Grained PAT', bodyPattern: 'github_pat_[A-Za-z0-9_]{20,}' },
  { provider: 'GitLab PAT', bodyPattern: 'glpat-[A-Za-z0-9_-]{20,}' },
  { provider: 'Stripe Secret Key', bodyPattern: '(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}' },
  { provider: 'Stripe Webhook Secret', bodyPattern: 'whsec_[A-Za-z0-9]{20,}' },
  { provider: 'OpenAI / Anthropic Key', bodyPattern: 'sk-(?:proj-|svcacct-|ant-api\\d+-)?(?=[A-Za-z0-9_-]*[0-9A-Z])[A-Za-z0-9_-]{20,}' },
  { provider: 'Slack Token', bodyPattern: 'xox[baprs]-[A-Za-z0-9-]{10,}' },
  { provider: 'Google API Key', bodyPattern: 'AIza[0-9A-Za-z_-]{35}' },
  { provider: 'Hugging Face Token', bodyPattern: 'hf_[A-Za-z0-9]{20,}' },
  { provider: 'npm Token', bodyPattern: 'npm_[A-Za-z0-9]{20,}' },
  { provider: 'PyPI Token', bodyPattern: 'pypi-[A-Za-z0-9_-]{20,}' },
  { provider: 'SendGrid Key', bodyPattern: 'SG\\.[A-Za-z0-9_-]{16,}\\.[A-Za-z0-9_-]{16,}' },
];

export const LOCALHOST_LITERALS = new Set<string>(['127.0.0.1', '::1']);

export const NON_SECRET_VALUE_LITERALS = new Set<string>([
  'null',
  'undefined',
  'none',
  'nil',
  'true',
  'false',
  'redacted',
  '<redacted>',
  '[redacted]',
  '***',
  '****',
]);

export function createDefaultDetectorMap(): DetectorToggleMap {
  return {
    private_key_block: CATEGORY_DEFINITIONS.private_key_block.defaultEnabled,
    db_uri: CATEGORY_DEFINITIONS.db_uri.defaultEnabled,
    auth_header: CATEGORY_DEFINITIONS.auth_header.defaultEnabled,
    jwt: CATEGORY_DEFINITIONS.jwt.defaultEnabled,
    api_key: CATEGORY_DEFINITIONS.api_key.defaultEnabled,
    url_param: CATEGORY_DEFINITIONS.url_param.defaultEnabled,
    kv_secret: CATEGORY_DEFINITIONS.kv_secret.defaultEnabled,
    email: CATEGORY_DEFINITIONS.email.defaultEnabled,
    ip: CATEGORY_DEFINITIONS.ip.defaultEnabled,
    high_entropy: CATEGORY_DEFINITIONS.high_entropy.defaultEnabled,
  };
}

export function createEmptyCategoryCounts(): Record<DetectorCategory, number> {
  return {
    private_key_block: 0,
    db_uri: 0,
    auth_header: 0,
    jwt: 0,
    api_key: 0,
    url_param: 0,
    kv_secret: 0,
    email: 0,
    ip: 0,
    high_entropy: 0,
  };
}

export function resolveScrubOptions(options: ScrubOptions = {}): ResolvedScrubOptions {
  const detectors: DetectorToggleMap = {
    ...createDefaultDetectorMap(),
    ...options.detectors,
  };

  const keepIps = options.keepIps ?? false;
  const keepEmails = options.keepEmails ?? false;
  const keepLocalhost = options.keepLocalhost ?? false;

  if (keepIps) {
    detectors.ip = false;
  }
  if (keepEmails) {
    detectors.email = false;
  }

  const strict = options.strict ?? false;
  const strictThreshold =
    options.strictEntropyThreshold ?? DEFAULT_THRESHOLDS.strictEntropyThreshold;
  const normalThreshold =
    options.entropyThreshold ?? DEFAULT_THRESHOLDS.entropyThreshold;

  const entropyThreshold = strict
    ? options.entropyThreshold ?? strictThreshold
    : normalThreshold;

  const ignoreValues = new Set<string>(
    (options.ignoreValues ?? [])
      .map((item) => item.trim())
      .filter((item) => item.length > 0),
  );

  const secretKeySet = new Set<string>(DEFAULT_SECRET_KEY_NAMES);
  for (const key of options.customSecretKeys ?? []) {
    const trimmed = key.trim();
    if (trimmed.length > 0) {
      secretKeySet.add(trimmed);
    }
  }

  return {
    detectors,
    strict,
    entropyThreshold,
    minEntropyLength: options.minEntropyLength ?? DEFAULT_THRESHOLDS.minEntropyLength,
    keepIps,
    keepLocalhost,
    keepEmails,
    ignoreValues,
    secretKeyNames: [...secretKeySet],
    customPatterns: options.customPatterns ?? [],
  };
}
