import type { DetectorCategory, SeverityTone } from '../../core/index.js';

export interface FriendlyCategoryMeta {
  label: string;
  hint: string;
  visualGroup: 'credential' | 'context';
}

export const FRIENDLY_CATEGORY_META: Record<DetectorCategory, FriendlyCategoryMeta> = {
  private_key_block: {
    label: 'Private key',
    hint: 'PEM, RSA, and SSH key blocks',
    visualGroup: 'credential',
  },
  db_uri: {
    label: 'Database link',
    hint: 'Connection strings with passwords',
    visualGroup: 'credential',
  },
  auth_header: {
    label: 'Login header',
    hint: 'Authorization, Cookie, and API key headers',
    visualGroup: 'credential',
  },
  jwt: {
    label: 'Session token',
    hint: 'Signed JWT tokens',
    visualGroup: 'credential',
  },
  api_key: {
    label: 'API key',
    hint: 'Provider keys (AWS, GitHub, Stripe, Slack)',
    visualGroup: 'credential',
  },
  url_param: {
    label: 'Link secret',
    hint: 'Tokens and signatures in URLs',
    visualGroup: 'credential',
  },
  kv_secret: {
    label: 'Password or key',
    hint: 'Passwords and secrets in logs, JSON, or .env',
    visualGroup: 'credential',
  },
  email: {
    label: 'Email address',
    hint: 'Personal or team email addresses',
    visualGroup: 'context',
  },
  ip: {
    label: 'IP address',
    hint: 'IPv4 and IPv6 network addresses',
    visualGroup: 'context',
  },
  high_entropy: {
    label: 'Possible secret',
    hint: 'Unusual random-looking strings',
    visualGroup: 'context',
  },
};

export function getPillToneClass(tone: SeverityTone): 'pill-credential' | 'pill-context' {
  return tone === 'critical' || tone === 'high' ? 'pill-credential' : 'pill-context';
}
