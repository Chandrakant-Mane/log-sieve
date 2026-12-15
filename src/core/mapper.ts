import { CATEGORY_DEFINITIONS } from './config.js';
import type { DetectorCategory } from './types.js';

export class DeterministicPlaceholderMapper {
  private readonly counters = new Map<DetectorCategory, number>();
  private readonly mappings = new Map<string, string>();

  public getPlaceholder(category: DetectorCategory, rawValue: string): {
    placeholder: string;
    isNew: boolean;
  } {
    const key = `${category}\u0000${rawValue}`;
    const existing = this.mappings.get(key);
    if (existing !== undefined) {
      return { placeholder: existing, isNew: false };
    }

    const nextIndex = (this.counters.get(category) ?? 0) + 1;
    this.counters.set(category, nextIndex);

    const prefix = CATEGORY_DEFINITIONS[category].placeholderPrefix;
    const placeholder = `[${prefix}_${nextIndex}]`;
    this.mappings.set(key, placeholder);
    return { placeholder, isNew: true };
  }

  public get uniqueCount(): number {
    return this.mappings.size;
  }
}
