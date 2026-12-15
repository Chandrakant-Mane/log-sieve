import { useEffect, useRef, useState } from 'react';
import { CATEGORY_DEFINITIONS, type ScrubResult } from '../../core/index.js';
import { FRIENDLY_CATEGORY_META, getPillToneClass } from '../utils/labels.js';

interface ScrubbedOutputPaneProps {
  result: ScrubResult;
  scanKey: string;
  activeFindingId: string | null;
  keptCount: number;
  onSelectFinding: (id: string, line: number, column: number) => void;
}

export function ScrubbedOutputPane({
  result,
  scanKey,
  activeFindingId,
  keptCount,
  onSelectFinding,
}: ScrubbedOutputPaneProps) {
  const [viewMode, setViewMode] = useState<'highlighted' | 'plain'>('highlighted');
  const [sweepActive, setSweepActive] = useState(false);
  const pillRefs = useRef<Map<string, HTMLElement>>(new Map());
  const prevScanKeyRef = useRef(scanKey);

  useEffect(() => {
    if (prevScanKeyRef.current !== scanKey) {
      prevScanKeyRef.current = scanKey;
      setSweepActive(false);
      const frame = window.requestAnimationFrame(() => {
        setSweepActive(true);
      });
      const timer = window.setTimeout(() => setSweepActive(false), 620);
      return () => {
        window.cancelAnimationFrame(frame);
        window.clearTimeout(timer);
      };
    }
    return undefined;
  }, [scanKey]);

  useEffect(() => {
    if (!activeFindingId || viewMode !== 'highlighted') return;
    const node = pillRefs.current.get(activeFindingId);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeFindingId, viewMode]);

  const hasContent = result.scrubbedText.length > 0;

  return (
    <section className="studio-pane" aria-label="Cleaned output">
      <div className="pane-bar">
        <div className="pane-bar-left">
          <span className="pane-eyebrow">CLEANED</span>
          <span className="pane-telemetry">
            {result.report.totalRedactions} HIDDEN
            {keptCount > 0 ? ` · ${keptCount} KEPT` : ''}
          </span>
        </div>

        <div className="mini-toggle" role="group" aria-label="Output view mode">
          <button
            type="button"
            className={viewMode === 'highlighted' ? 'is-active' : ''}
            onClick={() => setViewMode('highlighted')}
          >
            Highlighted
          </button>
          <button
            type="button"
            className={viewMode === 'plain' ? 'is-active' : ''}
            onClick={() => setViewMode('plain')}
          >
            Plain
          </button>
        </div>
      </div>

      <div className="output-stage">
        {sweepActive && hasContent && <div className="scan-beam" aria-hidden="true" />}
        <div className="output-scroll" aria-live="polite">
          {!hasContent ? (
            <div className="empty-placeholder">
              Choose a sample above or paste text on the left to preview your cleaned log.
            </div>
          ) : viewMode === 'plain' ? (
            <pre className="studio-pre">{result.scrubbedText}</pre>
          ) : (
            <pre key={scanKey} className="studio-pre">
              {result.segments.map((seg, idx) => {
                if (seg.type === 'text') {
                  return <span key={`txt-${idx}`}>{seg.text}</span>;
                }
                const toneClass = getPillToneClass(
                  CATEGORY_DEFINITIONS[seg.category].tone,
                );
                const friendly = FRIENDLY_CATEGORY_META[seg.category];
                const isFocused = seg.id === activeFindingId;

                return (
                  <mark
                    key={seg.id}
                    ref={(el) => {
                      if (el) pillRefs.current.set(seg.id, el);
                      else pillRefs.current.delete(seg.id);
                    }}
                    className={`clean-pill ${toneClass} ${isFocused ? 'is-focused' : ''}`}
                    title={`${friendly.label} (line ${seg.line})`}
                    onClick={() => onSelectFinding(seg.id, seg.line, seg.column)}
                  >
                    {seg.placeholder}
                  </mark>
                );
              })}
            </pre>
          )}
        </div>
      </div>
    </section>
  );
}
