import { useEffect, useMemo, useState } from 'react';
import {
  CATEGORY_ORDER,
  createDefaultDetectorMap,
  scrubLog,
  type DetectorCategory,
  type DetectorToggleMap,
} from '../core/index.js';
import { ActionBar } from './components/ActionBar.js';
import { HeaderBar } from './components/HeaderBar.js';
import { HeroCanvas, type VisualTheme } from './components/HeroCanvas.js';
import { HeroSection } from './components/HeroSection.js';
import { PipelineShowcase } from './components/PipelineShowcase.js';
import { RawLogPane } from './components/RawLogPane.js';
import { ReviewSidebar } from './components/ReviewSidebar.js';
import { ScrubbedOutputPane } from './components/ScrubbedOutputPane.js';
import { SAMPLE_LOG_PRESETS, type SampleLogPreset } from './data/samples.js';
import { buildReviewItems, type ReviewItem } from './utils/review.js';

const THEME_STORAGE_KEY = 'log-sieve-theme';

function loadInitialTheme(): VisualTheme {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'prism' || saved === 'cobalt' || saved === 'daylight') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return 'prism';
}

export function App() {
  const [theme, setTheme] = useState<VisualTheme>(loadInitialTheme);
  const [rawInput, setRawInput] = useState<string>(
    () => SAMPLE_LOG_PRESETS[0]?.content ?? '',
  );
  const [activePresetId, setActivePresetId] = useState<SampleLogPreset['id'] | null>(
    'spring-boot',
  );
  const [detectors, setDetectors] = useState<DetectorToggleMap>(
    createDefaultDetectorMap,
  );
  const [strict, setStrict] = useState(false);
  const [keepLocalhost, setKeepLocalhost] = useState(false);
  const [ignoreValues, setIgnoreValues] = useState<string[]>([]);
  const [uncheckedKeys, setUncheckedKeys] = useState<Set<string>>(() => new Set());
  const [activeFindingId, setActiveFindingId] = useState<string | null>(null);
  const [activeItemKey, setActiveItemKey] = useState<string | null>(null);
  const [scanSerial, setScanSerial] = useState(0);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  const baselineResult = useMemo(
    () =>
      scrubLog(rawInput, {
        detectors,
        strict,
        keepLocalhost,
        ignoreValues,
      }),
    [rawInput, detectors, strict, keepLocalhost, ignoreValues],
  );

  const reviewItems = useMemo(
    () => buildReviewItems(rawInput, baselineResult),
    [rawInput, baselineResult],
  );

  const itemByKey = useMemo(() => {
    const map = new Map<string, ReviewItem>();
    for (const item of reviewItems) {
      map.set(item.key, item);
    }
    return map;
  }, [reviewItems]);

  const uncheckedRawValues = useMemo(() => {
    const values: string[] = [];
    for (const key of uncheckedKeys) {
      const item = itemByKey.get(key);
      if (item) {
        values.push(item.rawValue);
      }
    }
    return values;
  }, [uncheckedKeys, itemByKey]);

  const finalResult = useMemo(() => {
    if (uncheckedRawValues.length === 0) {
      return baselineResult;
    }
    return scrubLog(rawInput, {
      detectors,
      strict,
      keepLocalhost,
      ignoreValues: [...ignoreValues, ...uncheckedRawValues],
    });
  }, [
    baselineResult,
    rawInput,
    detectors,
    strict,
    keepLocalhost,
    ignoreValues,
    uncheckedRawValues,
  ]);

  const activeFindingByPos = useMemo(() => {
    const map = new Map<string, { id: string; placeholder: string }>();
    for (const f of finalResult.report.findings) {
      map.set(`${f.line}:${f.column}`, { id: f.id, placeholder: f.placeholder });
    }
    return map;
  }, [finalResult]);

  const placeholderByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of reviewItems) {
      const match = activeFindingByPos.get(item.firstSourcePos);
      if (match) {
        map.set(item.key, match.placeholder);
      }
    }
    return map;
  }, [reviewItems, activeFindingByPos]);

  const activeDetectorCount = CATEGORY_ORDER.filter((cat) => detectors[cat]).length;
  const scanKey = `${activePresetId ?? 'custom'}-${scanSerial}`;

  const handleInputUpdate = (nextText: string, presetId: SampleLogPreset['id'] | null) => {
    setRawInput(nextText);
    setActivePresetId(presetId);
    setUncheckedKeys(new Set());
    setActiveFindingId(null);
    setActiveItemKey(null);
    setScanSerial((n) => n + 1);
  };

  const handleToggleItem = (key: string) => {
    setUncheckedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    setActiveFindingId(null);
  };

  const handleSelectAll = () => {
    setUncheckedKeys(new Set());
  };

  const handleUncheckAll = () => {
    setUncheckedKeys(new Set(reviewItems.map((item) => item.key)));
    setActiveFindingId(null);
  };

  const handleFocusItem = (item: ReviewItem) => {
    setActiveItemKey(item.key);
    const activeMatch = activeFindingByPos.get(item.firstSourcePos);
    setActiveFindingId(activeMatch?.id ?? null);
  };

  const handleSelectOutputFinding = (id: string, line: number, column: number) => {
    setActiveFindingId(id);
    const pos = `${line}:${column}`;
    const matchingItem = reviewItems.find((item) =>
      item.sourcePositions.includes(pos),
    );
    setActiveItemKey(matchingItem?.key ?? null);
  };

  const handleToggleDetector = (category: DetectorCategory) => {
    setDetectors((prev) => ({ ...prev, [category]: !prev[category] }));
    setActiveFindingId(null);
    setActiveItemKey(null);
    setScanSerial((n) => n + 1);
  };

  return (
    <div className="page-shell" data-theme={theme}>
      <HeroCanvas theme={theme} />
      <div className="ambient-glow" aria-hidden="true" />

      <HeaderBar
        theme={theme}
        onChangeTheme={setTheme}
        detectors={detectors}
        strict={strict}
        keepLocalhost={keepLocalhost}
        ignoreValues={ignoreValues}
        onToggleDetector={handleToggleDetector}
        onToggleStrict={() => {
          setStrict((s) => !s);
          setActiveFindingId(null);
          setScanSerial((n) => n + 1);
        }}
        onToggleKeepLocalhost={() => {
          setKeepLocalhost((k) => !k);
          setActiveFindingId(null);
          setScanSerial((n) => n + 1);
        }}
        onAddIgnoreValue={(val) => {
          setIgnoreValues((prev) => (prev.includes(val) ? prev : [...prev, val]));
          setScanSerial((n) => n + 1);
        }}
        onRemoveIgnoreValue={(val) => {
          setIgnoreValues((prev) => prev.filter((item) => item !== val));
          setScanSerial((n) => n + 1);
        }}
      />

      <main className="main-container">
        <HeroSection
          activeDetectorCount={activeDetectorCount}
          totalHidden={finalResult.report.totalRedactions}
          uniqueCount={finalResult.report.uniqueSecrets}
        />

        <section id="studio" className="studio-bezel" aria-label="Interactive scrubber studio">
          <div className="bezel-sheen" aria-hidden="true" />
          <span className="corner-tick tl" aria-hidden="true" />
          <span className="corner-tick tr" aria-hidden="true" />

          <ActionBar
            hasInput={rawInput.length > 0}
            activePresetId={activePresetId}
            result={finalResult}
            onSelectPreset={(preset) => handleInputUpdate(preset.content, preset.id)}
            onUploadContent={(content) => handleInputUpdate(content, null)}
            onClear={() => handleInputUpdate('', null)}
          />

          <div className="studio-grid">
            <RawLogPane
              value={rawInput}
              onChange={(next) => handleInputUpdate(next, null)}
            />
            <ScrubbedOutputPane
              result={finalResult}
              scanKey={scanKey}
              activeFindingId={activeFindingId}
              keptCount={uncheckedRawValues.length}
              onSelectFinding={handleSelectOutputFinding}
            />
            <ReviewSidebar
              items={reviewItems}
              scanKey={scanKey}
              uncheckedKeys={uncheckedKeys}
              activeItemKey={activeItemKey}
              placeholderByKey={placeholderByKey}
              onToggleItem={handleToggleItem}
              onSelectAll={handleSelectAll}
              onUncheckAll={handleUncheckAll}
              onFocusItem={handleFocusItem}
            />
          </div>
        </section>

        <PipelineShowcase />
      </main>
    </div>
  );
}
