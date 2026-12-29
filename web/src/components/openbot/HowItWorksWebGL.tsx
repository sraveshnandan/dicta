'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Sparkles,
  CornerDownLeft,
  Keyboard,
  Cpu,
  Wand2,
  ClipboardCheck,
  Database,
} from 'lucide-react';
import { ScrollRevealSkel } from './Canvases';

interface StepSpec {
  id: string;
  num: string;
  title: string;
  badge: string;
  description: string;
  telemetry: string;
  pillText: string;
  accentHex: string;
  accentRgb: [number, number, number];
}

const STEPS: StepSpec[] = [
  {
    id: 'capture',
    num: '01',
    title: 'Press & Capture',
    badge: 'Ctrl + Space · 0ms start',
    description:
      'Always-Warm Mic primes a 16kHz mono PCM ring buffer in memory so recording starts the instant you press your hotkey, with optional 1.2s VAD silence auto-stop.',
    telemetry: 'AudioWorklet -> 16kHz WAV',
    pillText: 'Listening... hey so um refactor the retry logic',
    accentHex: '#ff5a3d',
    accentRgb: [1.0, 0.353, 0.239],
  },
  {
    id: 'polish',
    num: '02',
    title: 'Transcribe & Polish',
    badge: '~340ms · Groq or Local',
    description:
      'Groq Whisper v3 Turbo or local whisper.cpp streams words into the Apple Glass Pill, sweeping out spoken fillers ("um", "uh") and applying your Style & Dictionary rules.',
    telemetry: 'Whisper v3 -> AI Polish',
    pillText: 'Refactor the retry logic in groq.js to handle 429s.',
    accentHex: '#a46cf5',
    accentRgb: [0.643, 0.424, 0.961],
  },
  {
    id: 'paste',
    num: '03',
    title: 'Paste at Cursor',
    badge: '0-click · Clipboard Safe',
    description:
      'Formatted text lands directly in T3 Code, Slack, Gmail, or your terminal via native paste simulation, then Dicta restores your previous clipboard automatically.',
    telemetry: 'Native Paste -> MCP & History',
    pillText: 'Pasted at cursor · Clipboard restored',
    accentHex: '#5fd384',
    accentRgb: [0.373, 0.827, 0.518],
  },
];

const VERTEX_SRC = `#version 300 es
precision highp float;
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAGMENT_SRC = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform float u_time;
uniform vec2 u_res;
uniform vec2 u_pointer;
uniform vec3 u_accent;

void main() {
  vec2 uv = (v_uv * u_res - 0.5 * u_res) / min(u_res.x, u_res.y);
  vec2 p = v_uv * 10.0;
  vec2 g = abs(fract(p - 0.5) - 0.5) / fwidth(p);
  float grid = 1.0 - min(min(g.x, g.y), 1.0);

  float dist = length(v_uv - u_pointer);
  float spot = exp(-dist * 3.4);
  float pulse = 0.5 + 0.5 * sin(u_time * 1.8 - length(uv) * 3.0);

  vec3 col = vec3(0.045, 0.045, 0.052);
  col += u_accent * grid * (0.04 + 0.07 * spot);
  col += u_accent * spot * (0.08 + 0.04 * pulse);

  float vig = 1.0 - smoothstep(0.45, 1.35, length(uv));
  col *= mix(0.7, 1.0, vig);
  outColor = vec4(col, 1.0);
}`;

function compileShader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function OpenBotHowItWorksSection() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [webglReady, setWebglReady] = useState(true);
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
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
    if (!gl) {
      setWebglReady(false);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SRC);
    if (!vs || !fs) {
      setWebglReady(false);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setWebglReady(false);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setWebglReady(false);
      return;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(program, 'a_pos');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uRes = gl.getUniformLocation(program, 'u_res');
    const uPointer = gl.getUniformLocation(program, 'u_pointer');
    const uAccent = gl.getUniformLocation(program, 'u_accent');

    const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let rgb = [...STEPS[0].accentRgb];
    const start = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const render = (now: number) => {
      resize();
      const targetRgb = STEPS[activeStepRef.current].accentRgb;
      rgb[0] += (targetRgb[0] - rgb[0]) * 0.08;
      rgb[1] += (targetRgb[1] - rgb[1]) * 0.08;
      rgb[2] += (targetRgb[2] - rgb[2]) * 0.08;

      pointerRef.current.x += (pointerRef.current.tx - pointerRef.current.x) * 0.08;
      pointerRef.current.y += (pointerRef.current.ty - pointerRef.current.y) * 0.08;

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      const elapsed = reducedMotion ? 0 : (now - start) * 0.001;
      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform2f(uPointer, pointerRef.current.x, 1.0 - pointerRef.current.y);
      gl.uniform3f(uAccent, rgb[0], rgb[1], rgb[2]);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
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

  const step = STEPS[activeIdx];

  return (
    <section id="how-it-works" className="landing-section ob-hiw-section" aria-labelledby="hiw-title">
      <ScrollRevealSkel>
        <div className="ob-hiw-grid">
          <div className="ob-hiw-copy">
            <div className="ob-eyebrow">HOW IT WORKS</div>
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
            className="ob-hiw-stage"
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            style={{ '--hiw-accent': step.accentHex } as React.CSSProperties}
          >
            {webglReady ? (
              <canvas ref={canvasRef} className="ob-hiw-canvas" aria-hidden="true" />
            ) : (
              <div className="ob-hiw-fallback" aria-hidden="true" />
            )}

            <div
              className="ob-hiw-arch"
              style={{
                transform: `perspective(1000px) rotateX(${tilt.x.toFixed(2)}deg) rotateY(${tilt.y.toFixed(2)}deg)`,
              }}
            >
              <div className="ob-hiw-arch-header">
                <span className="ob-hiw-hud-dot" />
                <span className="ob-hiw-hud-label">DICTA RUNTIME ARCHITECTURE</span>
                <span className="ob-hiw-hud-telemetry">{step.telemetry}</span>
              </div>

              {/* Layer 1: Capture */}
              <div className={`ob-arch-layer${activeIdx === 0 ? ' is-active' : ''}`}>
                <div className="ob-arch-layer-tag">01 CAPTURE</div>
                <div className="ob-arch-nodes">
                  <div className="ob-arch-node">
                    <Keyboard size={14} />
                    <div>
                      <strong>Global Hotkey</strong>
                      <span>Ctrl+Space · Hyprland / Win / Mac</span>
                    </div>
                  </div>
                  <div className="ob-arch-connector" aria-hidden="true">
                    <span className="ob-arch-pulse" />
                  </div>
                  <div className="ob-arch-node">
                    <Mic size={14} />
                    <div>
                      <strong>16kHz PCM Ring</strong>
                      <span>AudioWorklet · 1.2s VAD</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className={`ob-arch-vline${activeIdx <= 1 ? ' is-flowing' : ''}`} aria-hidden="true">
                <span className="ob-arch-vpulse" />
              </div>

              {/* Layer 2: Transcribe & Polish */}
              <div className={`ob-arch-layer${activeIdx === 1 ? ' is-active' : ''}`}>
                <div className="ob-arch-layer-tag">02 INFERENCE &amp; POLISH</div>
                <div className="ob-arch-nodes">
                  <div className="ob-arch-node">
                    <Cpu size={14} />
                    <div>
                      <strong>Whisper Engine</strong>
                      <span>Groq v3 Turbo or whisper.cpp</span>
                    </div>
                  </div>
                  <div className="ob-arch-connector" aria-hidden="true">
                    <span className="ob-arch-pulse" />
                  </div>
                  <div className="ob-arch-node">
                    <Wand2 size={14} />
                    <div>
                      <strong>AI Polish + Style</strong>
                      <span>Filler sweep · Dictionary · Architect</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className={`ob-arch-vline${activeIdx >= 1 ? ' is-flowing' : ''}`} aria-hidden="true">
                <span className="ob-arch-vpulse" />
              </div>

              {/* Layer 3: Output & Context */}
              <div className={`ob-arch-layer${activeIdx === 2 ? ' is-active' : ''}`}>
                <div className="ob-arch-layer-tag">03 OUTPUT &amp; CONTEXT</div>
                <div className="ob-arch-nodes">
                  <div className="ob-arch-node">
                    <ClipboardCheck size={14} />
                    <div>
                      <strong>Paste at Cursor</strong>
                      <span>App-aware · Clipboard restored</span>
                    </div>
                  </div>
                  <div className="ob-arch-connector" aria-hidden="true">
                    <span className="ob-arch-pulse" />
                  </div>
                  <div className="ob-arch-node">
                    <Database size={14} />
                    <div>
                      <strong>Local Store &amp; MCP</strong>
                      <span>History · Notes · dicta mcp</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="ob-hiw-hud-pill">
                <span className="ob-hiw-hud-mic">
                  {activeIdx === 2 ? <CornerDownLeft size={13} /> : <Mic size={13} />}
                </span>
                <span className="ob-hiw-hud-text">{step.pillText}</span>
              </div>
            </div>
          </div>
        </div>
      </ScrollRevealSkel>
    </section>
  );
}
