'use client';
import { useEffect, useRef } from 'react';

interface PixelGlowGridProps {
  variant?: 'hero' | 'cta';
}

export default function PixelGlowGrid({ variant = 'hero' }: PixelGlowGridProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let inView = true;
    let width = 0;
    let height = 0;
    const cellSize = 26;
    const hoverTrail = new Map<string, number>();

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect?.width || window.innerWidth));
      height = Math.max(240, Math.floor(rect?.height || 520));
      const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x < 0 || y < 0 || x > width || y > height) return;
      const col = Math.floor(x / cellSize);
      const row = Math.floor(y / cellSize);
      for (let dc = -1; dc <= 1; dc++) {
        for (let dr = -1; dr <= 1; dr++) {
          const dist = Math.abs(dc) + Math.abs(dr);
          const strength = dist === 0 ? 0.85 : dist === 1 ? 0.42 : 0.18;
          const key = `${col + dc},${row + dr}`;
          hoverTrail.set(key, Math.max(hoverTrail.get(key) || 0, strength));
        }
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const parseRgb = () => {
      const style = getComputedStyle(document.documentElement);
      const raw = style.getPropertyValue('--accent-rgb').trim();
      if (raw) {
        const parts = raw.split(',').map((n) => parseInt(n.trim(), 10));
        if (parts.length === 3 && parts.every((n) => !Number.isNaN(n))) return parts;
      }
      return [255, 90, 61];
    };

    const isLight = () => document.documentElement.getAttribute('data-theme') === 'light';

    let start = performance.now();
    const render = (now: number) => {
      const t = (now - start) * 0.001;
      ctx.clearRect(0, 0, width, height);

      const [r, g, b] = parseRgb();
      const light = isLight();
      const cols = Math.ceil(width / cellSize);
      const rows = Math.ceil(height / cellSize);

      // Draw subtle radial glow base
      const grad = ctx.createRadialGradient(
        width * 0.5,
        variant === 'hero' ? height * 0.55 : height * 0.85,
        20,
        width * 0.5,
        variant === 'hero' ? height * 0.55 : height * 0.85,
        Math.max(width * 0.56, 340)
      );
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${light ? 0.22 : 0.34})`);
      grad.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, ${light ? 0.08 : 0.12})`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Draw mosaic cells
      for (let c = 0; c < cols; c++) {
        for (let row = 0; row < rows; row++) {
          const cx = (c + 0.5) * cellSize;
          const cy = (row + 0.5) * cellSize;
          const nx = (cx - width * 0.5) / (width * 0.5);
          const ny =
            variant === 'hero'
              ? (cy - height * 0.52) / (height * 0.52)
              : (cy - height * 0.82) / (height * 0.72);
          const dist = Math.sqrt(nx * nx * 0.9 + ny * ny * 1.15);

          // Symmetrical mosaic falloff + subtle organic noise
          const seed = Math.sin(c * 12.9898 + row * 78.233) * 43758.5453;
          const frac = seed - Math.floor(seed);
          const pulse = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * 1.4 + frac * 6.28);

          const key = `${c},${row}`;
          const hover = hoverTrail.get(key) || 0;
          if (hover > 0) {
            const next = hover - 0.025;
            if (next <= 0.01) hoverTrail.delete(key);
            else hoverTrail.set(key, next);
          }

          let alpha = 0;
          if (dist < 1.15) {
            const ring = Math.max(0, 1 - dist / 1.15);
            // Crisp pixel-block pattern around the edges like the Arclight hero
            const threshold = 0.25 + dist * 0.55;
            if (frac > threshold || hover > 0.05) {
              alpha = ring * (0.08 + pulse * 0.14 + frac * 0.12);
            }
          }
          alpha = Math.min(0.65, alpha + hover * 0.35);

          if (alpha > 0.012) {
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha * (light ? 0.72 : 1)})`;
            ctx.fillRect(c * cellSize + 1, row * cellSize + 1, cellSize - 2, cellSize - 2);
          }
        }
      }

      if (!reducedMotion && inView && !document.hidden) {
        rafId = requestAnimationFrame(render);
      } else {
        rafId = 0;
      }
    };

    const scheduleRender = () => {
      if (!rafId && inView && !document.hidden) {
        rafId = requestAnimationFrame(render);
      }
    };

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
    scheduleRender();

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [variant]);

  return <canvas ref={canvasRef} className="pixel-glow-canvas" aria-hidden="true" />;
}
