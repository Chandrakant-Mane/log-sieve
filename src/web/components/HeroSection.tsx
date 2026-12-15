interface HeroSectionProps {
  activeDetectorCount: number;
  totalHidden: number;
  uniqueCount: number;
}

export function HeroSection({
  activeDetectorCount,
  totalHidden,
  uniqueCount,
}: HeroSectionProps) {
  return (
    <section className="hero-band" aria-labelledby="hero-title">
      <div className="hero-orb" aria-hidden="true" />

      <div className="hero-left">
        <span className="micro-eyebrow">
          <span className="eyebrow-tick" aria-hidden="true" />
          LOCAL-FIRST PRIVACY ENGINE
        </span>
        <h1 id="hero-title" className="hero-title">
          Scrub secrets <span className="hero-gradient-span">before you share.</span>
        </h1>
      </div>

      <div className="hero-right">
        <p className="hero-copy">
          <span className="hero-copy-lead">Zero uploads, full context.</span>{' '}
          Replace API keys, database links, and personal info with consistent
          tokens right in your browser — ready for GitHub, Discord, or AI chat.
        </p>

        <div className="telemetry-row" aria-label="Live session status">
          <span className="telemetry-chip">0 B SENT</span>
          <span className="telemetry-dot" aria-hidden="true" />
          <span className="telemetry-chip">{activeDetectorCount} RULES ACTIVE</span>
          <span className="telemetry-dot" aria-hidden="true" />
          <span key={totalHidden} className="telemetry-chip telemetry-highlight">
            {totalHidden} HIDDEN ({uniqueCount} UNIQUE)
          </span>
        </div>
      </div>
    </section>
  );
}
