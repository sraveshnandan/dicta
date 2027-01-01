'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, Sparkles, CornerDownLeft } from 'lucide-react';
import { DictaMark } from '../Navbar';
import BorderGlow from '../reactbits/BorderGlow';
import { ScrollRevealSkel } from './Canvases';

interface StepSpec {
  id: string;
  num: string;
  title: string;
  badge: string;
  description: string;
  accentHex: string;
}

const STEPS: StepSpec[] = [
  {
    id: 'capture',
    num: '01',
    title: 'Press & Capture',
    badge: 'Ctrl + Space · 0ms start',
    description:
      'Always-Warm Mic primes a 16kHz mono PCM ring buffer in memory so recording starts the instant you press your hotkey, with optional 1.2s VAD silence auto-stop.',
    accentHex: '#ff551f',
  },
  {
    id: 'polish',
    num: '02',
    title: 'Transcribe & Polish',
    badge: '~340ms · Groq or TinyASR',
    description:
      'Groq Whisper v3 Turbo or 100% on-device TinyASR Wasm (75+ languages) & whisper.cpp streams words into the Apple Glass Pill, sweeping out spoken fillers ("um", "uh").',
    accentHex: '#b793f7',
  },
  {
    id: 'paste',
    num: '03',
    title: 'Paste at Cursor',
    badge: '0-click · Clipboard Safe',
    description:
      'Formatted text lands directly in T3 Code, Slack, Gmail, or your terminal via native paste simulation, then Dicta restores your previous clipboard automatically.',
    accentHex: '#5fd384',
  },
];

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawScrew(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.fillStyle = '#2b2b31';
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.strokeStyle = '#141418';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x - 2, y - 2);
  ctx.lineTo(x + 2, y + 2);
  ctx.stroke();
  ctx.restore();
}

function drawJack(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, glow: number) {
  ctx.save();
  ctx.fillStyle = '#26262c';
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#0e0e11';
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fill();

  if (glow > 0.05) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.75 * glow;
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPatchCable(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  t: number,
  active: number
) {
  const cx1 = x1 + (x2 - x1) * 0.25;
  const cy1 = y1 + 36;
  const cx2 = x2 - (x2 - x1) * 0.25;
  const cy2 = y2 - 36;

  // Shadow
  ctx.save();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1 + 3);
  ctx.bezierCurveTo(cx1, cy1 + 3, cx2, cy2 + 3, x2, y2 + 3);
  ctx.stroke();

  // Cable body
  ctx.strokeStyle = '#2a2a32';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x2, y2);
  ctx.stroke();

  // Colored braid highlight
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.28 + 0.55 * active;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x2, y2);
  ctx.stroke();

  // Traveling signal bead along cubic bezier
  const u = (t * (0.55 + 0.35 * active)) % 1;
  const iu = 1 - u;
  const bx = iu * iu * iu * x1 + 3 * iu * iu * u * cx1 + 3 * iu * u * u * cx2 + u * u * u * x2;
  const by = iu * iu * iu * y1 + 3 * iu * iu * u * cy1 + 3 * iu * u * u * cy2 + u * u * u * y2;

  ctx.globalAlpha = 0.45 + 0.55 * active;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12 * active + 4;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHardwareArchitecture(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  stepSmooth: number,
  pointerX: number,
  pointerY: number
) {
  ctx.clearRect(0, 0, w, h);

  // Outer anodized aluminum chassis
  const pad = 12;
  const cw = w - pad * 2;
  const ch = h - pad * 2;
  const chassisGrad = ctx.createLinearGradient(0, 0, 0, h);
  chassisGrad.addColorStop(0, '#1e1e23');
  chassisGrad.addColorStop(1, '#131317');
  rrect(ctx, pad, pad, cw, ch, 20);
  ctx.fillStyle = chassisGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.11)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Corner hex screws
  drawScrew(ctx, pad + 14, pad + 14);
  drawScrew(ctx, pad + cw - 14, pad + 14);
  drawScrew(ctx, pad + 14, pad + ch - 14);
  drawScrew(ctx, pad + cw - 14, pad + ch - 14);

  // Header label engraved in chassis
  ctx.fillStyle = '#7c7c88';
  ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('DICTA HARDWARE PIPELINE // REV 1.4', pad + 28, pad + 18);

  const act0 = Math.max(0, 1 - Math.abs(stepSmooth - 0));
  const act1 = Math.max(0, 1 - Math.abs(stepSmooth - 1));
  const act2 = Math.max(0, 1 - Math.abs(stepSmooth - 2));

  const innerX = pad + 16;
  const innerW = cw - 32;

  // ── MODULE 01: TACTILE HOTKEY & 16kHz PCM CAPTURE (Top Row) ────────────────
  const m1Y = pad + 32;
  const m1H = 114;
  const keyW = Math.min(138, innerW * 0.36);
  const waveX = innerX + keyW + 12;
  const waveW = innerW - keyW - 12;

  // Left well: Tactile Keycap (Ctrl + Space)
  rrect(ctx, innerX, m1Y, keyW, m1H, 14);
  ctx.fillStyle = '#e8e4da';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Recessed keycap inside
  const pressOffset = act0 * 2.5 * (0.5 + 0.5 * Math.sin(time * 3.5));
  const capX = innerX + 8;
  const capY = m1Y + 8 + pressOffset;
  const capW = keyW - 16;
  const capH = m1H - 18;
  rrect(ctx, capX, capY, capW, capH, 10);
  const keyGrad = ctx.createLinearGradient(0, capY, 0, capY + capH);
  keyGrad.addColorStop(0, act0 > 0.3 ? '#ff6a38' : '#2a2a30');
  keyGrad.addColorStop(1, act0 > 0.3 ? '#e04416' : '#1b1b20');
  ctx.fillStyle = keyGrad;
  ctx.fill();
  ctx.strokeStyle = act0 > 0.3 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.12)';
  ctx.stroke();

  // Keycap LED
  ctx.fillStyle = act0 > 0.3 ? '#fff3d6' : '#4a4a52';
  rrect(ctx, capX + capW - 22, capY + 10, 12, 5, 2.5);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 11px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('01 CAPTURE', capX + 12, capY + 24);
  ctx.font = '700 15px Inter, system-ui, sans-serif';
  ctx.fillText('Ctrl+Space', capX + 12, capY + capH - 28);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('0ms warm mic', capX + 12, capY + capH - 12);

  // Right well: 16kHz PCM Acoustic Grill & Live Bars
  rrect(ctx, waveX, m1Y, waveW, m1H, 14);
  ctx.fillStyle = '#111115';
  ctx.fill();
  ctx.strokeStyle = act0 > 0.3 ? 'rgba(255,85,31,0.55)' : 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = act0 > 0.3 ? '#ff7a50' : '#8a8a96';
  ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('16kHz MONO PCM RING', waveX + 14, m1Y + 22);
  ctx.fillStyle = '#6d6d78';
  ctx.textAlign = 'right';
  ctx.fillText('1.2s VAD', waveX + waveW - 14, m1Y + 22);
  ctx.textAlign = 'left';

  // Live animated waveform bars
  const barCount = 18;
  const barsAreaW = waveW - 28;
  const barGap = 4;
  const barW = (barsAreaW - barGap * (barCount - 1)) / barCount;
  const baseY = m1Y + m1H - 22;
  for (let i = 0; i < barCount; i++) {
    const amp =
      (0.28 + 0.72 * (0.5 + 0.5 * Math.sin(time * 5.2 + i * 0.65) * Math.cos(time * 2.3 - i * 0.4))) *
      (0.45 + 0.55 * act0);
    const bh = Math.max(6, amp * 46);
    const bx = waveX + 14 + i * (barW + barGap);
    rrect(ctx, bx, baseY - bh, barW, bh, 3);
    ctx.fillStyle = act0 > 0.3 ? '#ff551f' : '#4a4a55';
    ctx.fill();
  }

  // ── MODULE 02: RECESSED CRT INFERENCE & AI POLISH SCREEN (Middle Row) ───────
  const m2Y = m1Y + m1H + 34;
  const m2H = 126;

  rrect(ctx, innerX, m2Y, innerW, m2H, 16);
  ctx.fillStyle = '#0a0a0d';
  ctx.fill();
  ctx.strokeStyle = act1 > 0.3 ? 'rgba(183,147,247,0.65)' : 'rgba(255,255,255,0.11)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Subtle CRT dot grid inside Module 02
  ctx.save();
  rrect(ctx, innerX + 2, m2Y + 2, innerW - 4, m2H - 4, 14);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let gx = innerX + 12; gx < innerX + innerW; gx += 12) {
    for (let gy = m2Y + 12; gy < m2Y + m2H; gy += 12) {
      ctx.fillRect(gx, gy, 1.5, 1.5);
    }
  }
  // Sweeping polish scanline
  const scanX = innerX + ((time * 120) % (innerW + 80)) - 40;
  const scanGrad = ctx.createLinearGradient(scanX - 30, 0, scanX + 30, 0);
  scanGrad.addColorStop(0, 'rgba(183,147,247,0)');
  scanGrad.addColorStop(0.5, `rgba(183,147,247,${(0.16 + 0.22 * act1).toFixed(2)})`);
  scanGrad.addColorStop(1, 'rgba(183,147,247,0)');
  ctx.fillStyle = scanGrad;
  ctx.fillRect(scanX - 30, m2Y, 60, m2H);
  ctx.restore();

  // Module 02 header
  ctx.fillStyle = act1 > 0.3 ? '#cfa7ff' : '#8a8a96';
  ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('02 WHISPER V3 TURBO  ->  AI POLISH ENGINE', innerX + 16, m2Y + 22);
  ctx.fillStyle = '#5fd384';
  ctx.textAlign = 'right';
  ctx.fillText('~340ms', innerX + innerW - 16, m2Y + 22);
  ctx.textAlign = 'left';

  // Raw -> Cleaned filler sweep inside CRT
  ctx.fillStyle = '#6e6e7a';
  ctx.font = '500 11.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('RAW:   hey so [um] refactor [uh] retry logic', innerX + 16, m2Y + 52);

  // Strikeout glow on [um] / [uh]
  ctx.strokeStyle = '#ff5a3d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(innerX + 114, m2Y + 48);
  ctx.lineTo(innerX + 142, m2Y + 48);
  ctx.moveTo(innerX + 216, m2Y + 48);
  ctx.lineTo(innerX + 244, m2Y + 48);
  ctx.stroke();

  // Cleaned output box inside CRT
  rrect(ctx, innerX + 14, m2Y + 68, innerW - 28, 42, 10);
  ctx.fillStyle = act1 > 0.3 ? 'rgba(183,147,247,0.14)' : 'rgba(255,255,255,0.04)';
  ctx.fill();
  ctx.strokeStyle = act1 > 0.3 ? 'rgba(183,147,247,0.45)' : 'rgba(255,255,255,0.08)';
  ctx.stroke();

  ctx.fillStyle = '#f4f4f6';
  ctx.font = '600 12.5px Inter, system-ui, sans-serif';
  ctx.fillText('CLEAN: Refactor the retry logic in groq.js.', innerX + 26, m2Y + 93);

  // ── MODULE 03: OUTPUT PATCH BAY & APPLE GLASS PILL (Bottom Row) ────────────
  const m3Y = m2Y + m2H + 34;
  const m3H = Math.max(82, ch - (m3Y - pad) - 16);

  rrect(ctx, innerX, m3Y, innerW, m3H, 14);
  ctx.fillStyle = '#18181d';
  ctx.fill();
  ctx.strokeStyle = act2 > 0.3 ? 'rgba(95,211,132,0.6)' : 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = act2 > 0.3 ? '#6ee694' : '#8a8a96';
  ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('03 OUTPUT PATCH BAY  //  CLIPBOARD SAFE', innerX + 16, m3Y + 22);

  // Two tactile output tiles: Paste at Cursor + Dicta MCP
  const tileW = (innerW - 40) / 2;
  const tileY = m3Y + 34;
  const tileH = m3H - 46;

  rrect(ctx, innerX + 14, tileY, tileW, tileH, 10);
  ctx.fillStyle = act2 > 0.3 ? 'rgba(95,211,132,0.13)' : '#121216';
  ctx.fill();
  ctx.strokeStyle = act2 > 0.3 ? 'rgba(95,211,132,0.45)' : 'rgba(255,255,255,0.08)';
  ctx.stroke();

  ctx.fillStyle = '#f4f4f6';
  ctx.font = '600 12.5px Inter, system-ui, sans-serif';
  ctx.fillText('Paste at Cursor', innerX + 26, tileY + 22);
  ctx.fillStyle = '#8c8c96';
  ctx.font = `500 ${tileW < 185 ? '9.5px' : '10.5px'} "JetBrains Mono", ui-monospace, monospace`;
  ctx.fillText('T3 Code / Slack / Gmail', innerX + 26, tileY + 40);

  const tile2X = innerX + 26 + tileW;
  rrect(ctx, tile2X, tileY, tileW, tileH, 10);
  ctx.fillStyle = act2 > 0.3 ? 'rgba(95,211,132,0.1)' : '#121216';
  ctx.fill();
  ctx.strokeStyle = act2 > 0.3 ? 'rgba(95,211,132,0.4)' : 'rgba(255,255,255,0.08)';
  ctx.stroke();

  ctx.fillStyle = '#f4f4f6';
  ctx.font = '600 12.5px Inter, system-ui, sans-serif';
  ctx.fillText('History & MCP', tile2X + 12, tileY + 22);
  ctx.fillStyle = '#8c8c96';
  ctx.font = '500 10.5px "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText('npx -y dicta mcp', tile2X + 12, tileY + 40);

  // ── PHYSICAL PATCH CABLES & JACKS CONNECTING MODULES 01 -> 02 -> 03 ──────────
  const j1x = waveX + waveW * 0.5;
  const j1y = m1Y + m1H;
  const j2TopX = innerX + innerW * 0.35;
  const j2TopY = m2Y;
  const j2BotX = innerX + innerW * 0.65;
  const j2BotY = m2Y + m2H;
  const j3x = innerX + innerW * 0.5;
  const j3y = m3Y;

  drawJack(ctx, j1x, j1y, '#ff551f', Math.max(act0, act1 * 0.5));
  drawJack(ctx, j2TopX, j2TopY, '#b793f7', Math.max(act0 * 0.5, act1));
  drawPatchCable(ctx, j1x, j1y, j2TopX, j2TopY, '#ff6a38', time, Math.max(act0, act1 * 0.6));

  drawJack(ctx, j2BotX, j2BotY, '#b793f7', Math.max(act1, act2 * 0.5));
  drawJack(ctx, j3x, j3y, '#5fd384', Math.max(act1 * 0.5, act2));
  drawPatchCable(ctx, j2BotX, j2BotY, j3x, j3y, '#5fd384', time + 0.35, Math.max(act1 * 0.6, act2));

  // Subtle specular reflection across CRT & chassis following pointer
  const sheen = ctx.createRadialGradient(
    pointerX * w,
    pointerY * h,
    10,
    pointerX * w,
    pointerY * h,
    w * 0.6
  );
  sheen.addColorStop(0, 'rgba(255,255,255,0.045)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  rrect(ctx, pad, pad, cw, ch, 20);
  ctx.fill();
}

export function OpenBotHowItWorksSection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const stepsWrapRef = useRef<HTMLDivElement | null>(null);
  const activeStepRef = useRef(0);
  const manualOverrideUntilRef = useRef(0);
  const pointerRef = useRef({ x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 });

  useEffect(() => {
    activeStepRef.current = activeIdx;
  }, [activeIdx]);

  useEffect(() => {
    const wrap = stepsWrapRef.current;
    if (!wrap) return;
    let raf = 0;

    const updateFromScroll = () => {
      raf = 0;
      if (Date.now() < manualOverrideUntilRef.current) return;
      const cards = Array.from(wrap.querySelectorAll<HTMLElement>('[data-hiw-step]'));
      if (cards.length === 0) return;

      const viewportFocus = window.innerHeight * 0.44;
      let bestIdx = 0;
      let bestDist = Infinity;

      cards.forEach((card, idx) => {
        const rect = card.getBoundingClientRect();
        const center = rect.top + rect.height * 0.5;
        const dist = Math.abs(center - viewportFocus);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });

      setActiveIdx(bestIdx);
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(updateFromScroll);
    };

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    updateFromScroll();

    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let stepSmooth = 0;
    let inView = true;
    let cssW = 320;
    let cssH = 430;
    const start = performance.now();

    const resize = (force = false) => {
      const nextW = Math.max(320, canvas.clientWidth);
      const nextH = Math.max(430, canvas.clientHeight);
      // Ignore small mobile URL-bar height jitter when width is unchanged
      if (!force && window.innerWidth < 768 && nextW === cssW && Math.abs(nextH - cssH) < 120) {
        return;
      }
      cssW = nextW;
      cssH = nextH;
      const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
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
      stepSmooth += (activeStepRef.current - stepSmooth) * 0.1;
      pointerRef.current.x += (pointerRef.current.tx - pointerRef.current.x) * 0.08;
      pointerRef.current.y += (pointerRef.current.ty - pointerRef.current.y) * 0.08;

      const elapsed = reducedMotion ? 0 : (now - start) * 0.001;
      drawHardwareArchitecture(ctx, cssW, cssH, elapsed, stepSmooth, pointerRef.current.x, pointerRef.current.y);

      if (!reducedMotion && inView && !document.hidden) {
        rafId = requestAnimationFrame(render);
      }
    };

    const scheduleRender = () => {
      if (!rafId && inView && !document.hidden) {
        rafId = requestAnimationFrame(render);
      }
    };

    resize(true);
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
    const onResize = () => resize(false);
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', onResize);
    scheduleRender();
    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    pointerRef.current.tx = Math.max(0, Math.min(1, nx));
    pointerRef.current.ty = Math.max(0, Math.min(1, ny));
    setTilt({
      x: (0.5 - ny) * 5,
      y: (nx - 0.5) * 6,
    });
  };

  const handlePointerLeave = () => {
    pointerRef.current.tx = 0.5;
    pointerRef.current.ty = 0.5;
    setTilt({ x: 0, y: 0 });
  };

  const handleStepSelect = (idx: number) => {
    manualOverrideUntilRef.current = Date.now() + 2500;
    setActiveIdx(idx);
  };

  return (
    <section id="how-it-works" className="landing-section ob-hiw-section" aria-labelledby="hiw-title">
      <ScrollRevealSkel>
        <div className="ob-hiw-grid">
          <div className="ob-hiw-copy">
            <div className="ob-eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <DictaMark size={18} />
              HOW IT WORKS
            </div>
            <h2 id="hiw-title" className="ob-h2">
              Hold. Speak. Done.
            </h2>
            <p className="ob-lead">
              Three stages from raw voice to polished text at your cursor in ~340ms.
            </p>

            <div ref={stepsWrapRef} className="ob-hiw-steps" role="tablist" aria-label="Dictation pipeline stages">
              {STEPS.map((s, idx) => {
                const isActive = idx === activeIdx;
                const StepIcon = idx === 0 ? Mic : idx === 1 ? Sparkles : CornerDownLeft;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    data-hiw-step={idx}
                    aria-selected={isActive}
                    className={`ob-hiw-step${isActive ? ' is-active' : ''}`}
                    style={{ '--hiw-accent': s.accentHex } as React.CSSProperties}
                    onClick={() => handleStepSelect(idx)}
                  >
                    <div className="ob-hiw-step-head">
                      <span className="ob-hiw-step-num">{s.num}</span>
                      <span className="ob-hiw-step-title">
                        <StepIcon size={15} />
                        {s.title}
                      </span>
                      <span className="ob-hiw-step-badge">{s.badge}</span>
                    </div>
                    <p className="ob-hiw-step-desc">{s.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            ref={stageRef}
            className="ob-hiw-chassis-wrap"
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            style={{
              transform: `perspective(1050px) rotateX(${tilt.x.toFixed(2)}deg) rotateY(${tilt.y.toFixed(2)}deg)`,
            }}
          >
            <BorderGlow
              edgeSensitivity={28}
              glowColor="260 75 68"
              backgroundColor="transparent"
              borderRadius={22}
              glowRadius={34}
              glowIntensity={0.75}
              coneSpread={25}
              animated
              colors={['#ff551f', '#b793f7', '#5fd384']}
              className="ob-hiw-border-glow"
            >
              <canvas
                ref={canvasRef}
                className="ob-hiw-chassis-canvas"
                aria-label="Interactive Dicta hardware pipeline diagram"
              />
            </BorderGlow>
          </div>
        </div>
      </ScrollRevealSkel>
    </section>
  );
}
