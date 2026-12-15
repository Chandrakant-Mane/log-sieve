import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';

interface CliModeSpec {
  id: 'pipe' | 'check' | 'json';
  label: string;
  command: string;
  preview: string;
}

const CLI_MODES: readonly CliModeSpec[] = [
  {
    id: 'pipe',
    label: 'Pipe logs',
    command: 'cat app.log | log-sieve --report',
    preview: [
      '2026-12-14T21:14:09Z DEBUG datasource url=[DB_URI_1]',
      'Authorization: [AUTH_HEADER_1]',
      '  at com.example.OrderController.dispatchWebhook(OrderController.java:142)',
      '[log-sieve] Audit Summary: 11 redaction(s), 10 unique secret(s)',
    ].join('\n'),
  },
  {
    id: 'check',
    label: 'CI guard',
    command: 'log-sieve build.log --check --keep-localhost',
    preview: [
      '$ log-sieve build.log --check --keep-localhost',
      '→ Exits 0 when clean, exits 2 if secrets are detected.',
      '→ Ideal for pre-commit checks or artifact sanitization.',
    ].join('\n'),
  },
  {
    id: 'json',
    label: 'JSON report',
    command: 'log-sieve trace.har --strict --json',
    preview: [
      '{',
      '  "scrubbedText": "...",',
      '  "report": { "totalRedactions": 7, "uniqueSecrets": 7 }',
      '}',
    ].join('\n'),
  },
];

const PIPELINE_STEPS = [
  {
    step: '01',
    eyebrow: 'DETECT',
    title: 'Ten ordered layers, zero broken stack traces.',
    body: 'Scans private keys, database links, login headers, JWTs, API keys, URL query secrets, and high-randomness tokens while protecting class names, UUIDs, and timestamps.',
  },
  {
    step: '02',
    eyebrow: 'CORRELATE',
    title: 'Consistent tokens keep bugs readable.',
    body: 'Repeated IPs or credentials receive the same numbered tag ([IP_1], [JWT_1]) across hundreds of lines so anyone helping you can still trace what happened.',
  },
  {
    step: '03',
    eyebrow: 'VERIFY',
    title: 'Review locally, untick false positives.',
    body: 'Everything runs offline inside your browser tab or terminal. Untick any entry in the Review panel to restore it instantly before copying.',
  },
] as const;

export function PipelineShowcase() {
  const [cliTab, setCliTab] = useState<CliModeSpec['id']>('pipe');
  const [copiedCli, setCopiedCli] = useState(false);
  const [visibleCards, setVisibleCards] = useState(false);
  const [railProgress, setRailProgress] = useState(0);
  const [cliGlider, setCliGlider] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  });

  const sectionRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const cliTabsRef = useRef<HTMLDivElement | null>(null);
  const cliBtnRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  useLayoutEffect(() => {
    const active = cliBtnRefs.current.get(cliTab);
    if (!active) return;
    setCliGlider({ left: active.offsetLeft, width: active.offsetWidth });
  }, [cliTab]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisibleCards(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCards(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let rafId = 0;

    const updateRail = () => {
      const container = timelineRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const viewportH = window.innerHeight || 800;
      const raw = (viewportH * 0.78 - rect.top) / Math.max(rect.height, 1);
      const clamped = Math.max(0, Math.min(1, raw));
      setRailProgress(clamped);
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        updateRail();
      });
    };

    updateRail();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const activeSpec = CLI_MODES.find((m) => m.id === cliTab) ?? CLI_MODES[0]!;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeSpec.command);
    setCopiedCli(true);
    window.setTimeout(() => setCopiedCli(false), 1600);
  };

  return (
    <div ref={sectionRef} className="editorial-lower">
      <section id="pipeline" className="pipeline-section" aria-label="How log-sieve works">
        <div className="section-rule">
          <span className="rule-notch" aria-hidden="true" />
        </div>

        <div className="section-head">
          <span className="micro-eyebrow">
            <span className="eyebrow-tick" aria-hidden="true" />
            ARCHITECTURE
          </span>
          <h2>Engineered for real crash logs, not toys.</h2>
        </div>

        <div ref={timelineRef} className="timeline-track-wrap">
          <div className="timeline-rail" aria-hidden="true">
            <div
              className="timeline-rail-fill"
              style={{ transform: `scaleX(${railProgress})` }}
            />
          </div>

          <div className="bento-grid">
            {PIPELINE_STEPS.map((item, idx) => {
              const lit = railProgress >= idx * 0.3 || visibleCards;
              return (
                <article
                  key={item.step}
                  className={`bento-card ${visibleCards ? 'is-visible' : ''} ${lit ? 'is-lit' : ''}`}
                  style={{ transitionDelay: `${idx * 85}ms` }}
                >
                  <span className="corner-tick tl" aria-hidden="true" />
                  <span className="corner-tick tr" aria-hidden="true" />

                  <div className="bento-top">
                    <span className="step-num">{item.step}</span>
                    <span className="micro-eyebrow">{item.eyebrow}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section id="terminal" className="terminal-section" aria-label="Terminal CLI">
        <div className={`terminal-split ${visibleCards ? 'is-visible' : ''}`}>
          <span className="corner-tick tl" aria-hidden="true" />
          <span className="corner-tick br" aria-hidden="true" />

          <div className="terminal-info">
            <span className="micro-eyebrow">
              <span className="eyebrow-tick" aria-hidden="true" />
              CLI &amp; BROWSER PARITY
            </span>
            <h2>Identical engine in your terminal.</h2>
            <p>
              Pipe logs directly from <code>stdin</code>, sanitize files in CI, or
              export structured JSON audits — powered by the exact same zero-dependency
              TypeScript core running above.
            </p>

            <div
              ref={cliTabsRef}
              className="cli-tabs"
              role="tablist"
              aria-label="CLI workflow modes"
            >
              {cliGlider.width > 0 && (
                <span
                  className="cli-tab-glider"
                  aria-hidden="true"
                  style={{
                    width: `${cliGlider.width}px`,
                    transform: `translateX(${cliGlider.left - 3}px)`,
                  }}
                />
              )}

              {CLI_MODES.map((mode) => (
                <button
                  key={mode.id}
                  ref={(el) => {
                    if (el) cliBtnRefs.current.set(mode.id, el);
                    else cliBtnRefs.current.delete(mode.id);
                  }}
                  type="button"
                  role="tab"
                  aria-selected={cliTab === mode.id}
                  className={`cli-tab ${cliTab === mode.id ? 'is-active' : ''}`}
                  onClick={() => setCliTab(mode.id)}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          <div className="terminal-window">
            <div className="terminal-bar">
              <div className="terminal-cmd">
                <Terminal size={13} />
                <code>{activeSpec.command}</code>
              </div>
              <button type="button" className="btn-glass btn-xs" onClick={handleCopy}>
                {copiedCli ? <Check size={12} /> : <Copy size={12} />}
                <span>{copiedCli ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre key={activeSpec.id} className="terminal-body">
              {activeSpec.preview}
            </pre>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <span>log-sieve · Local-first secret &amp; PII scrubber</span>
        <span>Runs offline in browser &amp; Node.js · MIT License</span>
      </footer>
    </div>
  );
}
