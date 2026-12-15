import { useEffect, useRef, useState } from 'react';
import { Lock, ShieldCheck, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import {
  CATEGORY_ORDER,
  DEFAULT_THRESHOLDS,
  type DetectorCategory,
  type DetectorToggleMap,
} from '../../core/index.js';
import { FRIENDLY_CATEGORY_META } from '../utils/labels.js';
import type { VisualTheme } from './HeroCanvas.js';

interface HeaderBarProps {
  theme: VisualTheme;
  onChangeTheme: (theme: VisualTheme) => void;
  detectors: DetectorToggleMap;
  strict: boolean;
  keepLocalhost: boolean;
  ignoreValues: readonly string[];
  onToggleDetector: (category: DetectorCategory) => void;
  onToggleStrict: () => void;
  onToggleKeepLocalhost: () => void;
  onAddIgnoreValue: (value: string) => void;
  onRemoveIgnoreValue: (value: string) => void;
}

const THEME_OPTIONS: ReadonlyArray<{ id: VisualTheme; label: string; dotClass: string }> = [
  { id: 'prism', label: 'Prism', dotClass: 'swatch-prism' },
  { id: 'cobalt', label: 'Cobalt', dotClass: 'swatch-cobalt' },
  { id: 'daylight', label: 'Daylight', dotClass: 'swatch-daylight' },
];

export function HeaderBar({
  theme,
  onChangeTheme,
  detectors,
  strict,
  keepLocalhost,
  ignoreValues,
  onToggleDetector,
  onToggleStrict,
  onToggleKeepLocalhost,
  onAddIgnoreValue,
  onRemoveIgnoreValue,
}: HeaderBarProps) {
  const [rulesOpen, setRulesOpen] = useState(false);
  const [draftException, setDraftException] = useState('');
  const popoverAreaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!rulesOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        popoverAreaRef.current &&
        !popoverAreaRef.current.contains(event.target as Node)
      ) {
        setRulesOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRulesOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [rulesOpen]);

  const disabledCount = CATEGORY_ORDER.filter((cat) => !detectors[cat]).length;
  const settingsBadgeCount =
    disabledCount + (strict ? 1 : 0) + (keepLocalhost ? 1 : 0) + ignoreValues.length;

  return (
    <header className="glass-nav">
      <div className="nav-inner">
        <a href="#studio" className="nav-brand">
          <span className="brand-icon" aria-hidden="true">
            <ShieldCheck size={16} />
          </span>
          <span className="brand-wordmark">log-sieve</span>
          <span className="brand-tag">LOCAL</span>
        </a>

        <nav className="nav-links" aria-label="Primary navigation">
          <a href="#studio" className="nav-link">
            Studio
          </a>
          <a href="#pipeline" className="nav-link">
            How it works
          </a>
          <a href="#terminal" className="nav-link">
            Terminal
          </a>
        </nav>

        <div className="nav-actions" ref={popoverAreaRef}>
          <div className="theme-switcher" role="group" aria-label="Color theme">
            <Sparkles size={12} className="theme-icon" aria-hidden="true" />
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`theme-pill-btn ${theme === opt.id ? 'is-active' : ''}`}
                onClick={() => onChangeTheme(opt.id)}
                title={`Switch to ${opt.label} theme`}
                aria-pressed={theme === opt.id}
              >
                <span className={`theme-swatch ${opt.dotClass}`} aria-hidden="true" />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>

          <div
            className="trust-pill"
            role="status"
            aria-label="Runs offline in your browser with zero uploads"
          >
            <span className="pulse-dot" aria-hidden="true" />
            <Lock size={11} />
            <span>Offline · 0 uploads</span>
          </div>

          <button
            type="button"
            className={`btn-nav-rules ${rulesOpen ? 'is-open' : ''}`}
            onClick={() => setRulesOpen((cur) => !cur)}
            aria-expanded={rulesOpen}
          >
            <SlidersHorizontal size={13} />
            <span>Rules</span>
            {settingsBadgeCount > 0 && (
              <span className="nav-badge">{settingsBadgeCount}</span>
            )}
          </button>

          {rulesOpen && (
            <div
              className="glass-popover"
              role="dialog"
              aria-label="Scrubbing rules and exceptions"
            >
              <div className="popover-top">
                <strong>Scrubbing rules</strong>
                <button
                  type="button"
                  className="popover-close"
                  onClick={() => setRulesOpen(false)}
                  aria-label="Close rules panel"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="popover-group">
                <div className="popover-label">What to hide</div>
                <div className="rules-grid">
                  {CATEGORY_ORDER.map((category) => {
                    const meta = FRIENDLY_CATEGORY_META[category];
                    return (
                      <label key={category} className="clean-check" title={meta.hint}>
                        <input
                          type="checkbox"
                          checked={detectors[category]}
                          onChange={() => onToggleDetector(category)}
                        />
                        <span className="check-box" aria-hidden="true" />
                        <span>{meta.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="popover-group">
                <div className="popover-label">Scan behavior</div>
                <label
                  className="clean-check"
                  title={`Lower detection threshold from ${DEFAULT_THRESHOLDS.entropyThreshold} to ${DEFAULT_THRESHOLDS.strictEntropyThreshold} bits/char`}
                >
                  <input type="checkbox" checked={strict} onChange={onToggleStrict} />
                  <span className="check-box" aria-hidden="true" />
                  <span>Aggressive scan (catch borderline random tokens)</span>
                </label>
                <label className="clean-check">
                  <input
                    type="checkbox"
                    checked={keepLocalhost}
                    onChange={onToggleKeepLocalhost}
                  />
                  <span className="check-box" aria-hidden="true" />
                  <span>Keep local loopback addresses (127.0.0.1 / ::1)</span>
                </label>
              </div>

              <div className="popover-group">
                <div className="popover-label">Always keep (custom exceptions)</div>
                <form
                  className="exception-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = draftException.trim();
                    if (!trimmed) return;
                    onAddIgnoreValue(trimmed);
                    setDraftException('');
                  }}
                >
                  <input
                    type="text"
                    value={draftException}
                    onChange={(e) => setDraftException(e.target.value)}
                    placeholder="e.g. staging-host or 10.0.0.1"
                  />
                  <button
                    type="submit"
                    className="btn-glass btn-xs"
                    disabled={!draftException.trim()}
                  >
                    Add
                  </button>
                </form>

                {ignoreValues.length > 0 && (
                  <div className="exception-chips">
                    {ignoreValues.map((val) => (
                      <span key={val} className="exception-chip">
                        <code>{val}</code>
                        <button
                          type="button"
                          onClick={() => onRemoveIgnoreValue(val)}
                          aria-label={`Remove ${val}`}
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
