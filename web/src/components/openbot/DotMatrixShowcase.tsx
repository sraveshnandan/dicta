'use client';

import { useEffect, useRef, useState } from 'react';
import { ScrollRevealSkel } from './Canvases';

interface MetricItem {
  id: string;
  label: string;
  value: string;
  desc: string;
}

const METRICS: MetricItem[] = [
  {
    id: 'warmup',
    label: 'Warm mic capture',
    value: '0 ms',
    desc: 'Always-Warm 16kHz PCM ring buffer starts the instant you press Ctrl+Space.',
  },
  {
    id: 'latency',
    label: 'End-to-end transcript',
    value: '340 ms',
    desc: 'Groq Whisper v3 Turbo + AI Polish cleans fillers and pastes at your cursor.',
  },
  {
    id: 'quota',
    label: 'Free daily quota',
    value: '8 hrs',
    desc: '28,800 seconds/day free on Groq, or 100% offline with local whisper.cpp.',
  },
  {
    id: 'storage',
    label: 'Cloud audio stored',
    value: '0 bytes',
    desc: 'Audio stays in RAM, streams with your own key, and is discarded immediately.',
  },
];

export function OpenBotDotMatrixSection() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoveredRef = useRef<number | null>(null);

  useEffect(() => {
    hoveredRef.current = hoveredIdx;
  }, [hoveredIdx]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let inView = false;
    let cssW = 300;
    let cssH = 220;
    const start = performance.now();
    // Smooth interpolation state for ring morphing
    let modeMix = 0; // 0 = centered white ring, 1 = red/ember target rings
    let focusX = 0.5;

    const resize = () => {
      const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      cssW = Math.max(300, canvas.clientWidth);
      cssH = Math.max(220, canvas.clientHeight);
      const w = Math.floor(cssW * dpr);
      const h = Math.floor(cssH * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const render = (now: number) => {
      rafId = 0;
      const t = reducedMotion ? 0 : (now - start) * 0.001;

      // Auto-cycle between centered white ring (2.2s) and 4-column ember radar (3.8s) when not hovered
      const hIdx = hoveredRef.current;
      const cycle = (t % 6.0) / 6.0;
      const autoActive = cycle > 0.34;
      const targetMode = hIdx !== null || autoActive ? 1 : 0;
      modeMix += (targetMode - modeMix) * 0.07;

      const targetFocusX = hIdx !== null ? (hIdx + 0.5) / 4 : 0.5;
      focusX += (targetFocusX - focusX) * 0.09;

      ctx.clearRect(0, 0, cssW, cssH);

      // Subtle vertical column dividers matching the 4-column grid
      if (cssW >= 640) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
        ctx.lineWidth = 1;
        for (let c = 1; c <= 3; c++) {
          const x = Math.round((cssW * c) / 4) + 0.5;
          ctx.beginPath();
          ctx.moveTo(x, 12);
          ctx.lineTo(x, cssH - 12);
          ctx.stroke();
        }
      }

      // Dot-matrix grid parameters
      const step = cssW < 540 ? 11 : 12;
      const cols = Math.floor(cssW / step);
      const rows = Math.floor(cssH / step);
      const offsetX = (cssW - (cols - 1) * step) * 0.5;
      const offsetY = (cssH - (rows - 1) * step) * 0.5;
      const cy = cssH * 0.5;

      // Ring centers: centered white ring vs 4 column targets (or hovered single target)
      const isSingleFocus = hIdx !== null;
      const targets = isSingleFocus
        ? [{ x: focusX * cssW, y: cy, r: Math.min(cssW * 0.14, cssH * 0.36) }]
        : [0, 1, 2, 3].map((i) => ({
            x: ((i + 0.5) / 4) * cssW,
            y: cy,
            r: Math.min(cssW * 0.095, cssH * 0.31),
          }));

      const centerRingR = Math.min(cssW * 0.085, cssH * 0.25);

      for (let r = 0; r < rows; r++) {
        const py = offsetY + r * step;
        for (let c = 0; c < cols; c++) {
          const px = offsetX + c * step;

          // Edge fade vignette
          const nx = (px - cssW * 0.5) / (cssW * 0.5);
          const ny = (py - cy) / (cssH * 0.5);
          const edgeFade = Math.max(0, 1 - Math.pow(nx * nx * 0.75 + ny * ny * 0.9, 1.4));
          if (edgeFade <= 0.02) continue;

          // 1. Centered white ring intensity
          const dCenter = Math.hypot(px - cssW * 0.5, py - cy);
          const whiteRingBand = Math.exp(-Math.pow((dCenter - centerRingR) / 14, 2));
          const whiteIntensity = whiteRingBand * (1 - modeMix);

          // 2. Ember/red radar targets intensity
          let redIntensity = 0;
          for (let ti = 0; ti < targets.length; ti++) {
            const tg = targets[ti];
            const dist = Math.hypot(px - tg.x, py - tg.y);
            const pulse = 1 + 0.08 * Math.sin(t * 3.1 - ti * 0.9);
            const ringR = tg.r * pulse;
            const outerRing = Math.exp(-Math.pow((dist - ringR) / 13, 2));
            const innerCore = Math.exp(-Math.pow(dist / (ringR * 0.34), 2)) * 0.75;
            const radialSweep =
              0.68 + 0.32 * Math.sin(Math.atan2(py - tg.y, px - tg.x) * 2 - t * 2.8 + ti);
            const val = (outerRing * radialSweep + innerCore) * modeMix;
            if (val > redIntensity) redIntensity = val;
          }

          // Base background dot
          const baseAlpha = 0.07 * edgeFade;
          const totalGlow = Math.min(1, whiteIntensity + redIntensity);
          const radius = 1.35 + totalGlow * 1.45;

          if (redIntensity > 0.06 && redIntensity >= whiteIntensity) {
            const alpha = Math.min(0.95, baseAlpha + redIntensity * 0.92 * edgeFade);
            const g = Math.round(68 + redIntensity * 42);
            const b = Math.round(58 + redIntensity * 25);
            ctx.fillStyle = `rgba(255, ${g}, ${b}, ${alpha.toFixed(3)})`;
          } else if (whiteIntensity > 0.06) {
            const alpha = Math.min(0.92, baseAlpha + whiteIntensity * 0.85 * edgeFade);
            ctx.fillStyle = `rgba(244, 244, 248, ${alpha.toFixed(3)})`;
          } else {
            ctx.fillStyle = `rgba(255, 255, 255, ${baseAlpha.toFixed(3)})`;
          }

          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!reducedMotion && inView && !document.hidden) {
        rafId = requestAnimationFrame(render);
      }
    };

    const scheduleRender = () => {
      if (!rafId && inView && !document.hidden) {
        rafId = requestAnimationFrame(render);
      }
    };

    resize();
    const io = new IntersectionObserver(
      ([entry]) => {
        inView = entry?.isIntersecting ?? false;
        if (inView) scheduleRender();
        else if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { rootMargin: '120px 0px' }
    );
    io.observe(canvas);
    const onVis = () => {
      if (!document.hidden && inView) scheduleRender();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <section className="landing-section ob-dotm-section" aria-labelledby="dotm-title">
      <ScrollRevealSkel>
        <div className="ob-eyebrow">BUILT FOR SPEED &amp; PRIVACY</div>
        <h2 id="dotm-title" className="ob-h2">
          Every voice workflow,<br />measured in milliseconds.
        </h2>
        <p className="ob-lead">
          Zero-latency capture, live filler sweep, and local privacy built into every dictation.
        </p>

        <div className="ob-dotm-stage">
          <canvas
            ref={canvasRef}
            className="ob-dotm-canvas"
            aria-label="Interactive dot-matrix telemetry visualization"
          />
        </div>

        <div className="ob-dotm-grid">
          {METRICS.map((m, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <div
                key={m.id}
                className={`ob-dotm-col${isHovered ? ' is-active' : ''}`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <div className="ob-dotm-label">{m.label}</div>
                <div className="ob-dotm-value">{m.value}</div>
                <p className="ob-dotm-desc">{m.desc}</p>
              </div>
            );
          })}
        </div>
      </ScrollRevealSkel>
    </section>
  );
}
