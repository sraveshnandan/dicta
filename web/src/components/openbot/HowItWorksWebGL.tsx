'use client';

import { useEffect, useRef, useState } from 'react';
import { Mic, Sparkles, CornerDownLeft, Check } from 'lucide-react';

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
    telemetry: '16kHz PCM · 0ms warmup',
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
    telemetry: 'Whisper v3 Turbo · AI Polish',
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
    telemetry: 'Auto-Paste · Clipboard Restored',
    pillText: 'Pasted into active app · 2.4s saved',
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
uniform float u_step;
uniform vec3 u_accent;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

float sdOctahedron(vec3 p, float s) {
  p = abs(p);
  return (p.x + p.y + p.z - s) * 0.57735027;
}

float mapScene(vec3 p) {
  vec2 tilt = (u_pointer - 0.5) * 0.85;
  p.yz *= rot(tilt.y + sin(u_time * 0.45) * 0.14);
  p.xz *= rot(tilt.x + u_time * 0.35);

  float dCore = length(p) - (0.36 + 0.04 * sin(u_time * 2.4));
  float dOct = sdOctahedron(p, 0.62);
  float dRing1 = sdTorus(p, vec2(0.82, 0.022));

  vec3 p2 = p;
  p2.xy *= rot(1.047 + u_time * 0.2);
  float dRing2 = sdTorus(p2, vec2(0.98, 0.016));

  vec3 p3 = p;
  p3.yz *= rot(-0.95 - u_time * 0.16);
  float dRing3 = sdTorus(p3, vec2(1.14, 0.012));

  float shape = mix(dCore, dOct, clamp(u_step * 0.5, 0.0, 1.0));
  if (u_step > 1.5) {
    shape = min(dCore * 0.9, dOct * 1.08);
  }
  return min(shape, min(dRing1, min(dRing2, dRing3)));
}

void main() {
  vec2 uv = (v_uv * u_res - 0.5 * u_res) / min(u_res.x, u_res.y);

  // Subtle 3D perspective floor grid
  vec3 ro = vec3(0.0, 0.18, 2.75);
  vec3 rd = normalize(vec3(uv, -1.65));

  vec3 col = vec3(0.045, 0.045, 0.052);
  // Perspective grid plane at y = -0.85
  if (rd.y < -0.02) {
    float tFloor = (-0.85 - ro.y) / rd.y;
    if (tFloor > 0.0 && tFloor < 14.0) {
      vec3 fp = ro + rd * tFloor;
      vec2 g = abs(fract(fp.xz * 1.6 - 0.5) - 0.5) / fwidth(fp.xz * 1.6);
      float line = 1.0 - min(min(g.x, g.y), 1.0);
      float fade = exp(-tFloor * 0.22);
      col += u_accent * line * 0.16 * fade;
    }
  }

  // Raymarch 3D audio-core + orbital rings
  float t = 0.0;
  float glow = 0.0;
  bool hit = false;
  for (int i = 0; i < 48; i++) {
    vec3 p = ro + rd * t;
    float d = mapScene(p);
    glow += exp(-abs(d) * 7.5) * 0.032;
    if (d < 0.002) {
      hit = true;
      break;
    }
    if (t > 6.5) break;
    t += d * 0.78;
  }

  if (hit) {
    vec3 p = ro + rd * t;
    vec2 e = vec2(0.002, 0.0);
    vec3 n = normalize(vec3(
      mapScene(p + e.xyy) - mapScene(p - e.xyy),
      mapScene(p + e.yxy) - mapScene(p - e.yxy),
      mapScene(p + e.yyx) - mapScene(p - e.yyx)
    ));
    vec3 lightDir = normalize(vec3(0.6, 0.9, 1.0));
    float diff = max(dot(n, lightDir), 0.0);
    float fresnel = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    vec3 rimCol = mix(u_accent, vec3(0.95, 0.95, 1.0), 0.35);
    col += rimCol * (diff * 0.45 + fresnel * 1.15) + u_accent * 0.18;
  }

  col += u_accent * glow;
  float grain = (hash(v_uv * u_res + u_time) - 0.5) * 0.018;
  col += grain;

  // Radial vignette
  float vig = 1.0 - smoothstep(0.45, 1.35, length(uv));
  col *= mix(0.65, 1.0, vig);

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
  const activeStepRef = useRef(0);
  const pointerRef = useRef({ x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 });

  useEffect(() => {
    activeStepRef.current = activeIdx;
  }, [activeIdx]);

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
    const uStep = gl.getUniformLocation(program, 'u_step');
    const uAccent = gl.getUniformLocation(program, 'u_accent');

    const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let currentStep = 0;
    let rgb = [...STEPS[0].accentRgb];
    const start = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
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
      const targetStep = activeStepRef.current;
      currentStep += (targetStep - currentStep) * 0.08;
      const targetRgb = STEPS[targetStep].accentRgb;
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
      gl.uniform2f(uPointer, pointerRef.current.x, pointerRef.current.y);
      gl.uniform1f(uStep, currentStep);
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
      x: (0.5 - ny) * 9,
      y: (nx - 0.5) * 11,
    });
  };

  const handlePointerLeave = () => {
    pointerRef.current.tx = 0.5;
    pointerRef.current.ty = 0.5;
    setTilt({ x: 0, y: 0 });
  };

  const step = STEPS[activeIdx];

  return (
    <section id="how-it-works" className="landing-section ob-hiw-section" aria-labelledby="hiw-title">
      <div className="ob-hiw-grid">
        <div className="ob-hiw-copy">
          <div className="ob-eyebrow">HOW IT WORKS</div>
          <h2 id="hiw-title" className="ob-h2">
            Hold. Speak. Done.
          </h2>
          <p className="ob-lead">
            Three stages from raw voice to polished text at your cursor in ~340ms.
          </p>

          <div className="ob-hiw-steps" role="tablist" aria-label="Dictation pipeline stages">
            {STEPS.map((s, idx) => {
              const isActive = idx === activeIdx;
              const StepIcon = idx === 0 ? Mic : idx === 1 ? Sparkles : CornerDownLeft;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`ob-hiw-step${isActive ? ' is-active' : ''}`}
                  style={{ '--hiw-accent': s.accentHex } as React.CSSProperties}
                  onClick={() => setActiveIdx(idx)}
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
            className="ob-hiw-hud"
            style={{
              transform: `perspective(960px) rotateX(${tilt.x.toFixed(2)}deg) rotateY(${tilt.y.toFixed(2)}deg)`,
            }}
          >
            <div className="ob-hiw-hud-top">
              <span className="ob-hiw-hud-dot" />
              <span className="ob-hiw-hud-label">STAGE {step.num} / 03</span>
              <span className="ob-hiw-hud-telemetry">{step.telemetry}</span>
            </div>

            <div className="ob-hiw-hud-pill">
              <span className="ob-hiw-hud-mic">
                {activeIdx === 2 ? <Check size={14} /> : <Mic size={14} />}
              </span>
              <span className="ob-hiw-hud-text">{step.pillText}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
