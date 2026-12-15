import { useEffect, useRef } from 'react';

export type VisualTheme = 'prism' | 'cobalt' | 'daylight';

interface HeroCanvasProps {
  theme: VisualTheme;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hueSlot: 0 | 1 | 2;
  alpha: number;
  phase: number;
}

const THEME_PALETTES: Record<
  VisualTheme,
  { colors: [string, string, string]; lineAlpha: number; waveAlpha: number }
> = {
  prism: {
    colors: ['56, 189, 248', '139, 92, 246', '244, 114, 182'],
    lineAlpha: 0.14,
    waveAlpha: 0.22,
  },
  cobalt: {
    colors: ['59, 130, 246', '96, 165, 250', '255, 59, 48'],
    lineAlpha: 0.16,
    waveAlpha: 0.24,
  },
  daylight: {
    colors: ['0, 113, 227', '99, 102, 241', '14, 165, 233'],
    lineAlpha: 0.12,
    waveAlpha: 0.16,
  },
};

export function HeroCanvas({ theme }: HeroCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let time = 0;

    const particles: Particle[] = [];
    const PARTICLE_COUNT = 54;

    const initParticles = () => {
      particles.length = 0;
      for (let i = 0; i < PARTICLE_COUNT; i += 1) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.35 + 0.18,
          vy: (Math.random() - 0.5) * 0.22,
          radius: Math.random() * 1.6 + 0.8,
          hueSlot: (i % 3) as 0 | 1 | 2,
          alpha: Math.random() * 0.45 + 0.25,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (particles.length === 0) {
        initParticles();
      }
    };

    const drawFrame = () => {
      const palette = THEME_PALETTES[theme];
      ctx.clearRect(0, 0, width, height);

      // Draw subtle flowing particle wave strands (inspired by spacexsi & akai orbital flow)
      for (let strand = 0; strand < 3; strand += 1) {
        const rgb = palette.colors[strand as 0 | 1 | 2];
        ctx.beginPath();
        const baseY = height * (0.28 + strand * 0.16);
        const amp = 18 + strand * 8;
        const freq = 0.0032 + strand * 0.0008;

        for (let x = 0; x <= width; x += 24) {
          const y =
            baseY +
            Math.sin(x * freq + time * (0.012 + strand * 0.004) + strand) * amp +
            Math.cos(x * 0.0018 - time * 0.008) * 10;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${rgb}, ${palette.waveAlpha})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Draw drifting orbital particles + subtle proximity links
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i]!;
        if (!prefersReducedMotion) {
          p.x += p.vx;
          p.y += p.vy + Math.sin(time * 0.015 + p.phase) * 0.12;
          if (p.x > width + 10) p.x = -10;
          if (p.x < -10) p.x = width + 10;
          if (p.y > height + 10) p.y = -10;
          if (p.y < -10) p.y = height + 10;
        }

        const rgb = palette.colors[p.hueSlot];
        const pulse = 0.75 + 0.25 * Math.sin(time * 0.03 + p.phase);

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${p.alpha * pulse})`;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j += 1) {
          const q = particles[j]!;
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 12000) {
            const fade = 1 - distSq / 12000;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(${rgb}, ${palette.lineAlpha * fade})`;
            ctx.lineWidth = 0.75;
            ctx.stroke();
          }
        }
      }
    };

    const tick = () => {
      if (!document.hidden && window.scrollY < height + 240) {
        time += 1;
        drawFrame();
      }
      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    resize();
    drawFrame();
    if (!prefersReducedMotion) {
      rafId = window.requestAnimationFrame(tick);
    }

    window.addEventListener('resize', resize);
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [theme]);

  return <canvas ref={canvasRef} className="hero-canvas" aria-hidden="true" />;
}
