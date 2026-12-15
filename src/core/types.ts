export type DetectorCategory =
  | 'private_key_block'
  | 'db_uri'
  | 'auth_header'
  | 'jwt'
  | 'api_key'
  | 'url_param'
  | 'kv_secret'
  | 'email'
  | 'ip'
  | 'high_entropy';

export type SeverityTone = 'critical' | 'high' | 'medium' | 'info';

export interface CategoryDefinition {
  category: DetectorCategory;
  label: string;
  placeholderPrefix: string;
  priority: number;
  defaultEnabled: boolean;
  tone: SeverityTone;
  description: string;
}

export type DetectorToggleMap = Record<DetectorCategory, boolean>;

export interface CustomPatternRule {
  name: string;
  pattern: string;
  flags?: string;
  category?: DetectorCategory;
}

export interface ScrubOptions {
  detectors?: Partial<DetectorToggleMap>;
  strict?: boolean;
  entropyThreshold?: number;
  strictEntropyThreshold?: number;
  minEntropyLength?: number;
  keepIps?: boolean;
  keepLocalhost?: boolean;
  keepEmails?: boolean;
  ignoreValues?: string[];
  customSecretKeys?: string[];
  customPatterns?: CustomPatternRule[];
}

export interface ResolvedScrubOptions {
  detectors: DetectorToggleMap;
  strict: boolean;
  entropyThreshold: number;
  minEntropyLength: number;
  keepIps: boolean;
  keepLocalhost: boolean;
  keepEmails: boolean;
  ignoreValues: Set<string>;
  secretKeyNames: string[];
  customPatterns: CustomPatternRule[];
}

export interface CandidateSpan {
  category: DetectorCategory;
  start: number;
  end: number;
  rawValue: string;
  priority: number;
}

export interface Finding {
  id: string;
  category: DetectorCategory;
  placeholder: string;
  line: number;
  column: number;
  outputLine: number;
  outputColumn: number;
  length: number;
}

export type ScrubSegment =
  | {
      type: 'text';
      text: string;
    }
  | {
      type: 'redaction';
      id: string;
      category: DetectorCategory;
      placeholder: string;
      line: number;
      column: number;
    };

export interface AuditReport {
  totalRedactions: number;
  uniqueSecrets: number;
  byCategory: Record<DetectorCategory, number>;
  findings: Finding[];
}

export interface ScrubResult {
  scrubbedText: string;
  report: AuditReport;
  segments: ScrubSegment[];
}
