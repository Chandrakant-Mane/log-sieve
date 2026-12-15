export {
  API_KEY_PATTERN_SPECS,
  CATEGORY_DEFINITIONS,
  CATEGORY_ORDER,
  DB_URI_SCHEMES,
  DEFAULT_SECRET_KEY_NAMES,
  DEFAULT_THRESHOLDS,
  DEFAULT_URL_PARAM_NAMES,
  LOCALHOST_LITERALS,
  createDefaultDetectorMap,
  createEmptyCategoryCounts,
  resolveScrubOptions,
} from './config.js';
export {
  calculateShannonEntropy,
  hasSecretCharacterDiversity,
  isFalsePositiveToken,
} from './entropy.js';
export { DeterministicPlaceholderMapper } from './mapper.js';
export { scrubLog } from './scrubber.js';
export type {
  AuditReport,
  CandidateSpan,
  CategoryDefinition,
  CustomPatternRule,
  DetectorCategory,
  DetectorToggleMap,
  Finding,
  ResolvedScrubOptions,
  ScrubOptions,
  ScrubResult,
  ScrubSegment,
  SeverityTone,
} from './types.js';
