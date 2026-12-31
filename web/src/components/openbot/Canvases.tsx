'use client';
import { useEffect, useRef, useState } from 'react';

export function ScrollRevealSkel({
  children,
  className = '',
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setRevealed(true);
      return;
    }
    const checkRect = () => {
      const r = el.getBoundingClientRect();
      if (r.top <= window.innerHeight + 120 && r.bottom >= -120) {
        setRevealed(true);
        return true;
      }
      return false;
    };
    if (checkRect()) return;

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRevealed(true);
          obs.disconnect();
        }
      },
      { threshold: 0.01, rootMargin: '120px 0px 120px 0px' }
    );
    const onScroll = () => {
      if (checkRect()) {
        obs.disconnect();
        document.removeEventListener('scroll', onScroll, true);
      }
    };
    obs.observe(el);
    document.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => {
      obs.disconnect();
      document.removeEventListener('scroll', onScroll, true);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`t-skel ${revealed ? 'is-revealed' : ''} ${className}`}
      style={delay ? { transitionDelay: `${delay}ms` } : undefined}
    >
      <div className="t-skel-content">{children}</div>
    </div>
  );
}

export function LandingBeamCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true }) ||
      canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });

    let raf = 0;
    let inView = true;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
      const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize);

    if (gl) {
      const vsSrc = `
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
          vUv = aPos * 0.5 + 0.5;
          gl_Position = vec4(aPos, 0.0, 1.0);
        }
      `;
      const fsSrc = `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uScroll;
        uniform vec2 uRes;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
          vec2 uv = vUv;
          float aspect = uRes.x / max(uRes.y, 1.0);
          float y = 1.0 - uv.y; // 0 at top, 1 at bottom
          float dx = (uv.x - 0.5) * aspect;

          // Subtle organic sway + scroll parallax
          float sway = sin(y * 3.2 - uTime * 0.55 + uScroll * 1.4) * 0.018 * y;
          float d = abs(dx + sway);

          // Conic volumetric spread from top-center
          float coneWidth = mix(0.025, 0.34, pow(y, 0.85));
          float core = exp(-pow(d / max(0.008, coneWidth * 0.16), 2.0));
          float halo = exp(-pow(d / max(0.03, coneWidth), 2.0));
          float wide = exp(-pow(d / max(0.08, coneWidth * 2.1), 2.0));

          // Vertical envelope: bright near hero/preview top, fading cleanly at bottom
          float vFade = smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.55, 1.0, y));
          float pulse = 0.88 + 0.12 * sin(uTime * 0.9 - y * 4.0);

          vec3 cBlue = vec3(0.18, 0.55, 1.0);
          vec3 cPink = vec3(0.93, 0.45, 0.68);
          vec3 cCoral = vec3(0.91, 0.33, 0.21);
          vec3 cTeal = vec3(0.14, 0.74, 0.71);

          float band = fract(y * 0.85 - uTime * 0.06);
          vec3 col = mix(cBlue, cPink, smoothstep(0.1, 0.5, y));
          col = mix(col, cCoral, 0.35 * sin(uTime * 0.4 + y * 3.0) + 0.35);
          col = mix(col, cTeal, smoothstep(0.55, 0.95, y) * 0.65);

          float intensity = (core * 0.95 + halo * 0.48 + wide * 0.22) * vFade * pulse;
          // Anti-banding dither
          float dither = (hash(gl_FragCoord.xy + uTime) - 0.5) * 0.008;
          vec3 finalCol = col * intensity + vec3(1.0) * (core * 0.32 * vFade) + dither;
          float alpha = clamp(intensity * 0.92, 0.0, 0.95);
          gl_FragColor = vec4(finalCol, alpha);
        }
      `;

      const compile = (type: number, src: string) => {
        const s = gl.createShader(type);
        if (!s) return null;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      const prog = gl.createProgram();
      if (prog && vs && fs) {
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        gl.useProgram(prog);

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'aPos');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

        const uTime = gl.getUniformLocation(prog, 'uTime');
        const uScroll = gl.getUniformLocation(prog, 'uScroll');
        const uRes = gl.getUniformLocation(prog, 'uRes');

        const start = performance.now();
        const render = () => {
          raf = 0;
          const t = reduced ? 0 : (performance.now() - start) / 1000;
          const scrollNorm = Math.min(1, (window.scrollY || 0) / 900);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.uniform1f(uTime, t);
          gl.uniform1f(uScroll, scrollNorm);
          gl.uniform2f(uRes, canvas.width, canvas.height);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          if (!reduced && inView && !document.hidden) raf = requestAnimationFrame(render);
        };
        const io = new IntersectionObserver(
          ([entry]) => {
            inView = entry?.isIntersecting ?? false;
            if (inView && !raf && !document.hidden) raf = requestAnimationFrame(render);
            else if (!inView && raf) {
              cancelAnimationFrame(raf);
              raf = 0;
            }
          },
          { rootMargin: '120px 0px' }
        );
        io.observe(canvas);
        render();

        return () => {
          cancelAnimationFrame(raf);
          io.disconnect();
          window.removeEventListener('resize', resize);
        };
      }
    }

    // Fallback 2D canvas if WebGL is disabled
    const ctx = canvas.getContext('2d');
    if (ctx) {
      let t = 0;
      const draw2d = () => {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);
        const cx = w / 2;
        const rad = ctx.createRadialGradient(cx, h * 0.34, 12, cx, h * 0.34, Math.min(w * 0.45, 500));
        rad.addColorStop(0, 'rgba(66, 160, 255, 0.34)');
        rad.addColorStop(0.45, 'rgba(232, 85, 53, 0.18)');
        rad.addColorStop(1, 'rgba(26, 26, 26, 0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, w, h);
        if (!reduced) {
          t += 1;
          raf = requestAnimationFrame(draw2d);
        }
      };
      draw2d();
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="landing-beam-canvas" aria-hidden="true" />;
}

export function PricingGlassCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const gl =
      canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true }) ||
      canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });

    let raf = 0;
    let inView = false;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
      const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor((rect.width || 600) * dpr));
      canvas.height = Math.max(1, Math.floor((rect.height || 280) * dpr));
      if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener('resize', resize);

    if (gl) {
      const vsSrc = `
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
          vUv = aPos * 0.5 + 0.5;
          gl_Position = vec4(aPos, 0.0, 1.0);
        }
      `;
      const fsSrc = `
        precision highp float;
        varying vec2 vUv;
        uniform float uTime;
        void main() {
          vec2 uv = vUv;
          float wave1 = sin(uv.x * 5.0 + uv.y * 3.0 - uTime * 0.7);
          float wave2 = cos(uv.x * 3.5 - uv.y * 4.5 + uTime * 0.5);
          float caustic = smoothstep(0.2, 0.95, (wave1 + wave2) * 0.5 + 0.35);
          float corner = exp(-length(uv - vec2(0.82, 0.25)) * 2.4);
          vec3 col = mix(vec3(0.26, 0.63, 1.0), vec3(0.91, 0.33, 0.21), uv.x * 0.7 + 0.15);
          float alpha = clamp((caustic * 0.22 + corner * 0.35), 0.0, 0.65);
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `;
      const compile = (type: number, src: string) => {
        const s = gl.createShader(type);
        if (!s) return null;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return s;
      };
      const prog = gl.createProgram();
      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      if (prog && vs && fs) {
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        gl.useProgram(prog);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'aPos');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        const uTime = gl.getUniformLocation(prog, 'uTime');
        const start = performance.now();
        const render = () => {
          raf = 0;
          const t = reduced ? 0 : (performance.now() - start) / 1000;
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.uniform1f(uTime, t);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          if (!reduced && inView && !document.hidden) raf = requestAnimationFrame(render);
        };
        const io = new IntersectionObserver(
          ([entry]) => {
            inView = entry?.isIntersecting ?? false;
            if (inView && !raf && !document.hidden) raf = requestAnimationFrame(render);
            else if (!inView && raf) {
              cancelAnimationFrame(raf);
              raf = 0;
            }
          },
          { rootMargin: '120px 0px' }
        );
        io.observe(canvas);
        return () => {
          cancelAnimationFrame(raf);
          io.disconnect();
          window.removeEventListener('resize', resize);
        };
      }
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="landing-pricing-glass-canvas" aria-hidden="true" />;
}

export function DictationMachineStage() {
  const MODES = [
    {
      id: 'groq',
      label: 'Groq Whisper v3',
      badge: '340ms Cloud',
      sampleIn: 'uh refactor the auth hook actually keep the refresh token',
      sampleOut: 'Refactor the auth hook and keep the refresh token.',
      dialDeg: -35,
      color: '#42a0ff',
    },
    {
      id: 'local',
      label: 'Local whisper.cpp',
      badge: '100% Offline',
      sampleIn: 'notes for sprint review ship v1.4.0 linux deb and appimage',
      sampleOut: '- Ship v1.4.0 Linux .deb and AppImage for sprint review.',
      dialDeg: 10,
      color: '#23bcb5',
    },
    {
      id: 'architect',
      label: 'Prompt Architect',
      badge: 'Coding Agents',
      sampleIn: 'make a pr review rule for github and connect dicta mcp to t3 code',
      sampleOut: 'Goal: Add GitHub PR mode rule.\nContext: Expose context via `dicta mcp` to T3 Code.',
      dialDeg: 55,
      color: '#e85535',
    },
    {
      id: 'action',
      label: 'Voice Actions',
      badge: 'Webhook / File',
      sampleIn: 'Log task: verify windows installer and tag v1.4.0',
      sampleOut: 'Appended to ~/notes/tasks.md & posted webhook payload.',
      dialDeg: 105,
      color: '#ee78ab',
    },
  ];

  const [activeIdx, setActiveIdx] = useState(0);
  const [pulseLevel, setPulseLevel] = useState(0.45);
  const current = MODES[activeIdx];

  const cycleDial = () => {
    setActiveIdx((prev) => (prev + 1) % MODES.length);
    setPulseLevel(0.95);
    setTimeout(() => setPulseLevel(0.5), 320);
  };

  return (
    <div className="machine-shell">
      <div>
        <div className="ob-eyebrow" style={{ color: current.color }}>
          {current.badge} · CLICK A KEY OR TURN THE VOICE DIAL
        </div>
        <div className="machine-key-grid" style={{ marginTop: 12 }}>
          {MODES.map((m, i) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setActiveIdx(i);
                setPulseLevel(0.92);
                setTimeout(() => setPulseLevel(0.48), 280);
              }}
              className={`machine-key-btn ${activeIdx === i ? 'active' : ''}`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div
          style={{
            marginTop: 18,
            padding: 14,
            borderRadius: 12,
            background: '#111113',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.45)', marginBottom: 6 }}>
            SPOKEN INPUT
          </div>
          <div style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.68)', marginBottom: 12 }}>
            “{current.sampleIn}”
          </div>
          <div style={{ fontSize: 11, fontFamily: 'var(--font-mono)', color: current.color, marginBottom: 6 }}>
            OUTPUT AT CURSOR
          </div>
          <pre
            style={{
              margin: 0,
              fontFamily: 'inherit',
              whiteSpace: 'pre-wrap',
              fontSize: 13.5,
              color: '#ffffff',
              lineHeight: 1.5,
            }}
          >
            {current.sampleOut}
          </pre>
        </div>
      </div>

      {/* Hardware Voice Dial + Animated Signal Cable Routing */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, position: 'relative' }}>
        <svg
          viewBox="0 0 220 44"
          width="220"
          height="44"
          style={{ overflow: 'visible', display: 'block' }}
          aria-hidden="true"
        >
          <path
            d="M 10 22 C 60 22, 75 6, 110 22 C 145 38, 160 22, 210 22"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M 10 22 C 60 22, 75 6, 110 22 C 145 38, 160 22, 210 22"
            fill="none"
            stroke={current.color}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="18 14"
          >
            <animate attributeName="stroke-dashoffset" from="32" to="0" dur="1.1s" repeatCount="indefinite" />
          </path>
          <circle cx="10" cy="22" r="4.5" fill={current.color} />
          <circle cx="210" cy="22" r="4.5" fill={current.color} />
        </svg>

        <button
          type="button"
          onClick={cycleDial}
          aria-label="Rotate Dictation Dial"
          style={{
            width: 148,
            height: 148,
            borderRadius: '50%',
            border: `2px solid ${current.color}`,
            background: 'radial-gradient(circle at 35% 30%, #2c2c30 0%, #141416 72%)',
            boxShadow: `0 16px 40px rgba(0,0,0,0.6), 0 0 28px ${current.color}33, inset 0 1px 0 rgba(255,255,255,0.18)`,
            position: 'relative',
            cursor: 'pointer',
            transform: `rotate(${current.dialDeg}deg)`,
            transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1), border-color 240ms ease, box-shadow 240ms ease',
          }}
        >
          <span
            style={{
              position: 'absolute',
              top: 14,
              left: '50%',
              transform: 'translateX(-50%)',
              width: 6,
              height: 18,
              borderRadius: 999,
              background: current.color,
              boxShadow: `0 0 10px ${current.color}`,
            }}
          />
        </button>

        {/* Animated signal bars */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, height: 26 }}>
          {[0.4, 0.75, 1, 0.8, 0.55, 0.9, 0.65, 0.45].map((w, idx) => (
            <span
              key={idx}
              style={{
                width: 4,
                height: Math.round(6 + w * 18 * pulseLevel),
                borderRadius: 999,
                background: current.color,
                transition: 'height 220ms cubic-bezier(0.22, 1, 0.36, 1), background 220ms ease',
              }}
            />
          ))}
        </div>
        <div style={{ fontSize: 11.5, fontFamily: 'var(--font-mono)', color: 'rgba(255,255,255,0.5)' }}>
          16kHz PCM · Active context preserved
        </div>
      </div>
    </div>
  );
}
