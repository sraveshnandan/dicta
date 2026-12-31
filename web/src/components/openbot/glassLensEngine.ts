export type GlassShape = 'lens' | 'blob' | 'pill' | 'torus' | 'prism' | 'diamond';
export type GlassInteraction = 'follow' | 'drag';

const SHAPE_IDS: Record<GlassShape, number> = {
  lens: 0,
  blob: 1,
  pill: 2,
  torus: 3,
  prism: 4,
  diamond: 5,
};

const SHAPE_MOTION: Record<GlassShape, { tumble: number; sway: number }> = {
  lens: { tumble: 0, sway: 0 },
  blob: { tumble: 1, sway: 0 },
  pill: { tumble: 0, sway: 0 },
  torus: { tumble: 0, sway: 1 },
  prism: { tumble: 1, sway: 0 },
  diamond: { tumble: 1, sway: 0 },
};

const SHAPE_TILT: Record<GlassShape, [number, number, number]> = {
  lens: [0, 0, 0],
  blob: [0.2, 0, 0],
  pill: [0, 0, 0],
  torus: [-0.5, 0.18, 0],
  prism: [-0.3, 0.45, 0],
  diamond: [-0.35, 0.5, 0],
};

const SHAPE_SCALE: Record<GlassShape, number> = {
  lens: 1.03,
  blob: 1.08,
  pill: 1.02,
  torus: 1,
  prism: 1.18,
  diamond: 1.05,
};

const SHAPE_CYCLE: GlassShape[] = ['lens', 'diamond', 'prism', 'torus', 'blob', 'pill'];

const SPIN_RATE = 0.3;
const SPRING_FREQ = Math.sqrt(0.18);
const SPRING_DAMP = 0.86;
const VEL_TILT = 0.00045;
const MAX_TILT = 0.7;
const TAU = Math.PI * 2;
const MAX_TEX_PIXELS = 5e6;
const MAX_DPR = 2;
const MAX_ANISO = 16;
const SUBSTEP = 1 / 240;
const BOUNCE_AREA_PAD = 1.1;
const BOUNCE_SPRING = 0.35;
const FLING_BOUNCE = 0.62;
const TAP_MAX_DIST = 6;
const DOUBLE_TAP_MS = 400;
const FLING_MIN_SPEED = 60;
const FLING_STOP_SPEED = 30;
const MORPH_DURATION = 0.85;
const PRESENCE_DURATION = 0.5;
const FLOOR_Z = 0.75;
const CAMERA_MULT = 1.6;
const CHROMATIC_BASE = 0.014;
const INTERACTIVE_SEL = "a, button, input, select, textarea, [role='button']";

const UNIFORM_NAMES = [
  'uScene',
  'uSceneOn',
  'uView',
  'uRatio',
  'uCamera',
  'uCenter',
  'uUnit',
  'uReach',
  'uLod',
  'uShapes',
  'uMorph',
  'uAxis',
  'uStretch',
  'uTurn',
  'uTime',
  'uRipple',
  'uPresence',
  'uIor',
  'uSpread',
  'uColor',
  'uTint',
] as const;

const VERT_SRC = `#version 300 es
void main() {
  vec2 corner = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform float uSceneOn;
uniform vec2 uView;
uniform float uRatio;
uniform vec3 uCamera;
uniform vec3 uCenter;
uniform float uUnit;
uniform float uReach;
uniform float uLod;
uniform ivec2 uShapes;
uniform float uMorph;
uniform vec2 uAxis;
uniform float uStretch;
uniform mat3 uTurn;
uniform float uTime;
uniform float uRipple;
uniform float uPresence;
uniform float uIor;
uniform float uSpread;
uniform vec3 uColor;
uniform float uTint;
out vec4 outColor;

const float FLOOR = ${FLOOR_Z.toFixed(2)};
const float MAX_FOOTPRINT = 4.0;
const vec2 GLINT = vec2(-0.6, 0.8);
const vec2 JITTER[3] = vec2[3](vec2(0.3, 0.2), vec2(-0.2, 0.3), vec2(0.1, -0.35));

struct Hit {
  float kind;
  float cover;
  vec3 p;
  vec3 n;
  vec3 q;
  vec3 dir;
  vec3 entered;
  vec3 inner;
  vec3 exitNormal;
  float travel;
  float clarity;
};

vec4 sceneGrad(vec2 point, vec2 gx, vec2 gy) {
  vec2 uv = point / uView;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
  return textureGrad(uScene, uv, gx / uView, gy / uView) * uSceneOn;
}

vec3 toLocal(vec3 world) {
  vec3 d = (world - uCenter) / uUnit;
  return vec3(d.x, -d.y, d.z);
}

vec2 toWorld(vec2 local) {
  return uCenter.xy + vec2(local.x, -local.y) * uUnit;
}

vec2 landing(vec3 origin, vec3 dir, vec2 fallback) {
  if (dir.z > -0.0005) return fallback;
  return toWorld(origin.xy + dir.xy * ((-FLOOR - origin.z) / dir.z));
}

float smax(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(b, a, h) + k * h * (1.0 - h);
}

float lensBody(vec3 p) {
  return smax(length(p - vec3(0.0, 0.0, -1.87)) - 2.15, length(p - vec3(0.0, 0.0, 1.87)) - 2.15, 0.18);
}

float blobBody(vec3 p) {
  float t = uTime;
  float wave = sin(1.6 * p.x + t * 1.1) * sin(1.8 * p.y - t * 0.9) * sin(1.5 * p.z + t * 0.8);
  float ripple = sin(2.6 * p.x - t * 0.6 + p.z) * sin(3.0 * p.y + t * 1.2 + 0.8 * p.x);
  return (length(p) - 0.92 - 0.085 * wave - 0.04 * ripple) * 0.78;
}

float pillBody(vec3 p) {
  float outline = length(vec2(max(abs(p.x) - 0.56, 0.0), p.y)) - 0.44;
  vec2 w = vec2(outline + 0.17, abs(p.z) - 0.15);
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 0.17;
}

float torusBody(vec3 p) {
  return length(vec2(length(p.xy) - 0.68, p.z)) - 0.3;
}

float prismBody(vec3 p) {
  vec3 q = abs(p);
  float side = max(q.x * 0.866025 + p.y * 0.5, -p.y) - 0.52;
  return max(q.z - 0.34, side) - 0.07;
}

float diamondBody(vec3 p) {
  vec3 q = abs(p);
  return (q.x + q.y * 0.9 + q.z * 1.22 - 0.98) * 0.5;
}

float body(int id, vec3 p) {
  if (id == 1) return blobBody(p);
  if (id == 2) return pillBody(p);
  if (id == 3) return torusBody(p);
  if (id == 4) return prismBody(p);
  if (id == 5) return diamondBody(p);
  return lensBody(p);
}

float map(vec3 p) {
  float along = dot(p.xy, uAxis);
  vec2 across = p.xy - uAxis * along;
  p.xy = uAxis * (along / uStretch) + across * sqrt(uStretch);
  p.z *= sqrt(uStretch);
  vec3 o = uTurn * p;
  float d = body(uShapes.x, o);
  if (uMorph > 0.0) d = mix(d, body(uShapes.y, o), uMorph);
  if (uRipple > 0.0) {
    d += uRipple * sin(o.x * 3.2 + uTime * 2.2) * sin(o.y * 3.3 - uTime * 2.0) * sin(o.z * 3.0 + uTime * 1.7);
  }
  return d / max(1.0 / uStretch, sqrt(uStretch));
}

vec3 normalAt(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float h = 0.0025;
  return normalize(
    k.xyy * map(p + k.xyy * h) + k.yyx * map(p + k.yyx * h) + k.yxy * map(p + k.yxy * h) + k.xxx * map(p + k.xxx * h)
  );
}

float softbox(vec2 at, vec2 size, float corner, float blur) {
  vec2 q = abs(at) - size + corner;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner;
  return 1.0 - smoothstep(-blur, blur, d);
}

vec4 studio(vec3 d, float gain) {
  float yaw = atan(d.x, d.z);
  float key = softbox(vec2(yaw + 0.62, d.y - 0.5), vec2(0.24, 0.14), 0.12, 0.16);
  float strip = softbox(vec2(yaw - 0.95, d.y - 0.05), vec2(0.05, 0.5), 0.05, 0.06);
  float level = (key * 4.0 + strip * 3.0 + smoothstep(0.0, 1.0, d.z) * 0.04) * gain;
  float cover = clamp(level, 0.0, 1.0);
  return vec4(vec3(cover), cover);
}

Hit trace(vec3 ro, vec3 rd, float eps) {
  Hit hit = Hit(0.0, 0.0, vec3(0.0), vec3(0.0, 0.0, 1.0), vec3(0.0), vec3(0.0, 0.0, -1.0), vec3(0.0), vec3(0.0), vec3(0.0), 0.0, 1.0);
  float b = dot(ro, rd);
  float c = dot(ro, ro) - uReach * uReach;
  float disc = b * b - c;
  if (disc <= 0.0) return hit;
  float root = sqrt(disc);
  float t = max(-b - root, 0.0);
  float end = -b + root;
  float best = 1e5;
  float bestT = t;
  bool found = false;
  for (int i = 0; i < 88; i++) {
    float d = map(ro + rd * t);
    if (d < best) {
      best = d;
      bestT = t;
    }
    if (d < eps) {
      found = true;
      break;
    }
    t += d * 0.9;
    if (t > end) break;
  }
  if (!found && best < eps * 1.4) {
    found = true;
    t = bestT;
  }
  if (!found) {
    hit.cover = clamp(1.0 - best / (eps * 4.8), 0.0, 1.0);
    if (hit.cover > 0.0) {
      hit.kind = 1.0;
      hit.p = ro + rd * bestT;
      hit.n = normalAt(hit.p);
    }
    return hit;
  }
  hit.kind = 2.0;
  hit.p = ro + rd * t;
  hit.n = normalAt(hit.p);
  hit.q = hit.p;
  return hit;
}

vec3 downward(vec3 dir) {
  if (dir.z > -0.2) return normalize(vec3(dir.xy, -0.2 - abs(dir.z)));
  return dir;
}

void crossGlass(inout Hit hit, vec3 rd, float eps) {
  vec3 dir = refract(rd, hit.n, 1.0 / uIor);
  hit.entered = dir;
  vec3 q = hit.p + dir * eps * 4.0;
  bool escaped = false;
  vec3 leaving = dir;
  for (int turn = 0; turn < 3; turn++) {
    for (int i = 0; i < 56; i++) {
      float d = map(q);
      if (d > -eps) break;
      float stride = max(-d * 0.9, eps);
      q += dir * stride;
      hit.travel += stride;
    }
    vec3 n = normalAt(q);
    vec3 outward = refract(dir, -n, uIor);
    if (dot(outward, outward) > 0.0) {
      hit.clarity = dot(outward, n);
      hit.inner = dir;
      hit.exitNormal = n;
      leaving = outward;
      escaped = true;
      break;
    }
    dir = reflect(dir, -n);
    q += dir * eps * 4.0;
  }
  if (!escaped) leaving = dir;
  hit.q = q;
  hit.dir = downward(leaving);
}

float entryBand(float cosi) {
  return smoothstep(0.42, 0.12, cosi);
}

vec2 channelLanding(Hit hit, vec3 rd, float ior, vec2 point) {
  vec3 entered = refract(rd, hit.n, 1.0 / ior);
  vec3 bent = entered - hit.entered;
  vec3 inside = normalize(hit.inner + bent);
  vec3 leaving = refract(inside, -hit.exitNormal, ior);
  if (dot(leaving, leaving) == 0.0) leaving = hit.dir;
  return landing(hit.q + bent * hit.travel, downward(leaving), point);
}

vec4 seenThrough(Hit hit, vec3 rd, vec2 point, vec2 tx, vec2 ty) {
  vec4 green = sceneGrad(landing(hit.q, hit.dir, point), tx, ty);
  if (uSpread <= 0.0 || dot(hit.exitNormal, hit.exitNormal) < 0.5) return green;
  vec4 red = sceneGrad(channelLanding(hit, rd, uIor - uSpread, point), tx, ty);
  vec4 blue = sceneGrad(channelLanding(hit, rd, uIor + uSpread, point), tx, ty);
  return vec4(red.r, green.g, blue.b, max(max(red.a, green.a), blue.a));
}

vec4 mirrorOf(vec3 p, vec3 dir, vec2 point, vec2 rx, vec2 ry, float gain) {
  vec4 sky = studio(dir, gain);
  float onPage = smoothstep(0.0, 0.12, -dir.z);
  if (onPage <= 0.0) return sky;
  return mix(sky, sceneGrad(landing(p, dir, point), rx, ry) * gain, onPage);
}

vec4 shade(Hit hit, vec3 rd, vec4 back, vec4 tone, vec2 point, vec2 tx, vec2 ty, vec2 rx, vec2 ry) {
  if (hit.kind < 0.5) return back;
  vec3 mirrorDir = reflect(rd, hit.n);
  if (hit.kind < 1.5) {
    vec4 edge = tone * 0.8 + studio(mirrorDir, 1.0) * 0.5;
    return mix(back, edge + back * (1.0 - edge.a), hit.cover * 0.7);
  }
  float cosi = clamp(-dot(rd, hit.n), 0.0, 1.0);
  float f0 = pow((uIor - 1.0) / (uIor + 1.0), 2.0);
  float fresnel = f0 + (1.0 - f0) * pow(1.0 - cosi, 5.0);
  float band = max(entryBand(cosi), smoothstep(0.4, 0.05, hit.clarity));
  vec4 mirror = tone;
  vec4 through = tone;
  if (band < 1.0) {
    mirror = mirrorOf(hit.p, mirrorDir, point, rx, ry, 1.0);
    through = mix(seenThrough(hit, rd, point, tx, ty), tone, band);
    mirror = mix(mirror, tone, band);
  }
  vec3 absorb = pow(max(uColor, vec3(0.001)), vec3(uTint * 1.6 * hit.travel));
  through.rgb *= absorb;
  float cloud = (1.0 - dot(absorb, vec3(0.3333))) * 0.7;
  through += vec4(uColor * cloud, cloud) * (1.0 - through.a);
  vec4 reflected = mix(studio(mirrorDir, fresnel), mirror * fresnel, smoothstep(0.0, 0.12, -mirrorDir.z));
  vec4 glass = reflected + through * (1.0 - reflected.a);
  float grazing = 1.0 - smoothstep(0.04, 0.3, cosi);
  glass = mix(glass, mirror + back * (1.0 - mirror.a), grazing);
  float rim = pow(1.0 - cosi, 3.0) * (0.25 + 0.75 * abs(dot(normalize(hit.n.xy + 1e-5), GLINT))) * 0.55;
  rim *= smoothstep(0.0, 0.08, cosi);
  return vec4(rim) + glass * (1.0 - rim);
}

vec2 footprint(vec2 delta) {
  return delta * min(1.0, MAX_FOOTPRINT / max(length(delta), 1e-4));
}

void main() {
  vec2 frag = gl_FragCoord.xy / uRatio;
  vec2 point = vec2(frag.x, uView.y - frag.y);
  vec4 back = sceneGrad(point, vec2(0.0), vec2(0.0));
  if (uUnit < 0.5) {
    outColor = back;
    return;
  }
  vec3 ro = toLocal(uCamera);
  vec3 rd = normalize(toLocal(vec3(point, 0.0)) - ro);
  float eps = 0.25 / (uRatio * uUnit);
  Hit hit = trace(ro, rd, eps);
  if (hit.kind > 1.5) crossGlass(hit, rd, eps);
  vec2 hitT = hit.kind > 1.5 ? landing(hit.q, hit.dir, point) : point;
  vec2 hitR = hit.kind > 0.5 ? landing(hit.p, reflect(rd, hit.n), point) : point;
  vec2 tx = footprint(dFdx(hitT));
  vec2 ty = footprint(dFdy(hitT));
  vec2 rx = footprint(dFdx(hitR));
  vec2 ry = footprint(dFdy(hitR));
  vec4 tone = hit.kind > 0.5 ? textureLod(uScene, uCenter.xy / uView, uLod) * uSceneOn : vec4(0.0);
  vec4 color = shade(hit, rd, back, tone, point, tx, ty, rx, ry);
  float edgy = hit.kind > 1.5 ? 1.0 - smoothstep(0.3, 0.55, clamp(-dot(rd, hit.n), 0.0, 1.0)) : hit.kind;
  if (edgy > 0.0) {
    for (int k = 0; k < 3; k++) {
      vec2 sub = point + JITTER[k] / uRatio;
      vec3 subDir = normalize(toLocal(vec3(sub, 0.0)) - ro);
      Hit extra = trace(ro, subDir, eps);
      bool clear = entryBand(clamp(-dot(subDir, extra.n), 0.0, 1.0)) < 1.0;
      if (extra.kind > 1.5 && (uTint > 0.0 || clear)) crossGlass(extra, subDir, eps);
      color += shade(extra, subDir, back, tone, sub, tx, ty, rx, ry);
    }
    color *= 0.25;
  }
  outColor = mix(back, color, uPresence);
}`;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

type Quat = [number, number, number, number];
const IDENTITY_QUAT: Quat = [0, 0, 0, 1];

const axisAngle = (ax: number, ay: number, az: number, rad: number): Quat => {
  const s = Math.sin(rad / 2);
  return [ax * s, ay * s, az * s, Math.cos(rad / 2)];
};

const mulQuat = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];

const eulerToQuat = ([rx, ry, rz]: [number, number, number]): Quat =>
  mulQuat(mulQuat(axisAngle(0, 0, 1, rz), axisAngle(0, 1, 0, ry)), axisAngle(1, 0, 0, rx));

const slerpQuat = (a: Quat, b: Quat, t: number): Quat => {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const sign = dot < 0 ? -1 : 1;
  dot = Math.abs(dot);
  let k0 = 1 - t;
  let k1 = t * sign;
  if (dot < 0.9995) {
    const theta = Math.acos(dot);
    const sinTheta = Math.sin(theta);
    k0 = Math.sin((1 - t) * theta) / sinTheta;
    k1 = (Math.sin(t * theta) / sinTheta) * sign;
  }
  const q: Quat = [
    a[0] * k0 + b[0] * k1,
    a[1] * k0 + b[1] * k1,
    a[2] * k0 + b[2] * k1,
    a[3] * k0 + b[3] * k1,
  ];
  const len = Math.hypot(...q) || 1;
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
};

const quatToMat3 = ([x, y, z, w]: Quat) =>
  new Float32Array([
    1 - 2 * (y * y + z * z),
    2 * (x * y - z * w),
    2 * (x * z + y * w),
    2 * (x * y + z * w),
    1 - 2 * (x * x + z * z),
    2 * (y * z - x * w),
    2 * (x * z - y * w),
    2 * (y * z + x * w),
    1 - 2 * (x * x + y * y),
  ]);

const smootherstep = (v: number) => {
  const t = clamp(v, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};

interface SpringVal {
  value: number;
  speed: number;
}

const stepSpring = (s: SpringVal, target: number, freq: number, damp: number, dt: number) => {
  for (let rem = dt; rem > 0; rem -= SUBSTEP) {
    const step = Math.min(SUBSTEP, rem);
    s.speed += (freq * freq * (target - s.value) - 2 * damp * freq * s.speed) * step;
    s.value += s.speed * step;
  }
  const settled = Math.abs(target - s.value) < 5e-4 && Math.abs(s.speed) < 0.002;
  if (settled) {
    s.value = target;
    s.speed = 0;
  }
  return !settled;
};

const colorCache = new Map<string, [number, number, number]>();
const parseColor = (cssColor: string): [number, number, number] => {
  const cached = colorCache.get(cssColor);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 1;
  c.height = 1;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  let rgb: [number, number, number] = [1, 1, 1];
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillStyle = cssColor;
    ctx.fillRect(0, 0, 1, 1);
    const [r = 255, g = 255, b = 255] = ctx.getImageData(0, 0, 1, 1).data;
    rgb = [r / 255, g / 255, b / 255];
  }
  colorCache.set(cssColor, rgb);
  return rgb;
};

const clampRange = (lo: number, hi: number, pad: number) => {
  const min = lo + pad;
  const max = hi - pad;
  if (max >= min) return { min, max };
  const mid = (lo + hi) / 2;
  return { min: mid, max: mid };
};

export interface LensConfig {
  scene: string;
  home: { x: number; y: number };
  area: { left: number; top: number; right: number; bottom: number };
  shape: GlassShape;
  cycle: GlassShape[];
  size: number;
  refraction: number;
  color: string;
  tint: number;
  wobble: number;
  interaction: GlassInteraction;
}

export interface LensHost {
  container: HTMLElement;
  canvas: HTMLCanvasElement;
  handle: HTMLElement | null;
  paint: (ctx: CanvasRenderingContext2D, view: { width: number; height: number }) => void;
  onLive: (live: boolean) => void;
}

function createWebGLLens(
  host: LensHost,
  getConfig: () => LensConfig,
  fadeIn: boolean,
  onRestore: () => void,
) {
  const { container, canvas, handle, paint } = host;
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;

  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
  const prog = gl.createProgram();
  if (!vs || !fs || !prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  const parallelExt = gl.getExtension('KHR_parallel_shader_compile');
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  let linked = false;
  const uLoc = (name: string) => uniforms.get(name) ?? null;

  const vao = gl.createVertexArray();
  const sceneTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, sceneTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const anisoExt = gl.getExtension('EXT_texture_filter_anisotropic');
  if (anisoExt) {
    const maxA = gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(MAX_ANISO, maxA));
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sceneCanvas = document.createElement('canvas');
  const view = { width: 1, height: 1, ratio: 1 };
  const initCfg = getConfig();
  const pos = {
    x: initCfg.home.x,
    y: initCfg.home.y,
    vx: 0,
    vy: 0,
    restX: initCfg.home.x,
    restY: initCfg.home.y,
  };
  const axis = { x: 1, y: 0 };
  const pointer = {
    x: 0,
    y: 0,
    inside: false,
    down: false,
    grabbed: false,
    grabX: 0,
    grabY: 0,
    startX: 0,
    startY: 0,
  };

  const shouldFade = fadeIn && !reducedMotion;
  const stretchSpring: SpringVal = { value: 1, speed: 0 };
  const tiltX: SpringVal = { value: 0, speed: 0 };
  const tiltY: SpringVal = { value: 0, speed: 0 };
  const scaleSpring: SpringVal = { value: Number(!shouldFade), speed: 0 };
  const morph = {
    from: initCfg.shape,
    to: initCfg.shape,
    t: 1,
    next: null as GlassShape | null,
    asked: initCfg.shape,
  };

  let presence = Number(!shouldFade);
  let ripple = 0;
  let spinAngle = 0;
  let floatTime = 0;
  let lastSceneKey = '';
  let sceneReady = false;
  let positioned = false;
  let flinging = false;
  let tapTimer: number | undefined;
  let simTime = Math.random() * 30;
  let rafId = 0;
  let lastFrame = 0;
  let disposed = false;
  let sized = false;
  let visible = true;
  let tabActive = document.visibilityState !== 'hidden';

  const getRadius = () => Math.min(getConfig().size / 2, Math.min(view.width, view.height) * 0.36);
  const getBounds = (area: LensConfig['area']) => {
    const pad = getRadius() * BOUNCE_AREA_PAD;
    const xr = clampRange(Math.max(0, area.left), Math.min(view.width, area.right), pad);
    const yr = clampRange(Math.max(0, area.top), Math.min(view.height, area.bottom), pad);
    return { left: xr.min, right: xr.max, top: yr.min, bottom: yr.max };
  };

  const floatOffset = (amp: number) =>
    reducedMotion
      ? { x: 0, y: 0 }
      : {
          x: (Math.sin(floatTime * 0.37) * 0.35 + Math.sin(floatTime * 0.71 + 1.3) * 0.12) * amp,
          y: (Math.sin(floatTime * 0.29 + 0.8) * 0.2 + Math.cos(floatTime * 0.53) * 0.08) * amp,
        };

  const kickWobble = (impulse: number) => {
    if (!reducedMotion) {
      stretchSpring.speed -= impulse * clamp(getConfig().wobble, 0, 1);
    }
  };

  const refreshSceneTexture = () => {
    const key = [getConfig().scene, canvas.width, canvas.height].join('|');
    if (key === lastSceneKey) return;
    lastSceneKey = key;
    sceneCanvas.width = canvas.width;
    sceneCanvas.height = canvas.height;
    const ctx = sceneCanvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(view.ratio, 0, 0, view.ratio, 0, 0);
      ctx.clearRect(0, 0, view.width, view.height);
      paint(ctx, { width: view.width, height: view.height });
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneTex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sceneCanvas);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.generateMipmap(gl.TEXTURE_2D);
      sceneReady = true;
    }
  };

  const syncSize = () => {
    sized = true;
    const r = container.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    const maxDpr = window.innerWidth < 768 ? Math.min(MAX_DPR, 1.5) : MAX_DPR;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr, Math.sqrt(MAX_TEX_PIXELS / (w * h)));
    const cw = Math.max(1, Math.round(w * dpr));
    const ch = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    view.width = w;
    view.height = h;
    view.ratio = cw / w;
    refreshSceneTexture();
    const cfg = getConfig();
    if (!positioned) {
      positioned = true;
      pos.x = cfg.home.x;
      pos.y = cfg.home.y;
      pos.restX = cfg.home.x;
      pos.restY = cfg.home.y;
      return;
    }
    const b = getBounds(cfg.area);
    pos.restX = clamp(pos.restX, b.left, b.right);
    pos.restY = clamp(pos.restY, b.top, b.bottom);
  };

  const snapRest = () => {
    const b = getBounds(getConfig().area);
    const fo = floatOffset(getRadius());
    pos.restX = clamp(pos.x, b.left, b.right) - fo.x;
    pos.restY = clamp(pos.y, b.top, b.bottom) - fo.y;
  };

  const stepMorph = (cfg: LensConfig, dt: number) => {
    if (cfg.shape !== morph.asked) {
      morph.asked = cfg.shape;
      morph.next = cfg.shape;
    }
    if (morph.next && morph.t >= 1) {
      if (morph.next !== morph.to) {
        morph.from = morph.to;
        morph.to = morph.next;
        morph.t = 0;
        kickWobble(2.5);
      }
      morph.next = null;
    }
    if (morph.t >= 1) return false;
    morph.t = Math.min(1, morph.t + dt / (reducedMotion ? MORPH_DURATION / 2 : MORPH_DURATION));
    return true;
  };

  const bounceBounds = (b: ReturnType<typeof getBounds>, bounce: number) => {
    if (pos.x < b.left || pos.x > b.right) {
      pos.x = clamp(pos.x, b.left, b.right);
      kickWobble(Math.min(4, Math.abs(pos.vx) * 0.0016));
      pos.vx *= -bounce;
    }
    if (pos.y < b.top || pos.y > b.bottom) {
      pos.y = clamp(pos.y, b.top, b.bottom);
      kickWobble(Math.min(4, Math.abs(pos.vy) * 0.0016));
      pos.vy *= -bounce;
    }
  };

  const stepPosition = (cfg: LensConfig, dt: number) => {
    const b = getBounds(cfg.area);
    if (flinging) {
      for (let rem = dt; rem > 0; rem -= SUBSTEP) {
        const step = Math.min(SUBSTEP, rem);
        pos.x += pos.vx * step;
        pos.y += pos.vy * step;
        const drag = Math.exp(-1.4 * step);
        pos.vx *= drag;
        pos.vy *= drag;
        bounceBounds(b, FLING_BOUNCE);
      }
      if (Math.hypot(pos.vx, pos.vy) < FLING_STOP_SPEED) {
        flinging = false;
        snapRest();
      }
      return true;
    }
    if (cfg.interaction === 'follow' && !pointer.grabbed) {
      pos.restX = cfg.home.x;
      pos.restY = cfg.home.y;
    }
    const fo = floatOffset(getRadius());
    let tx = pos.restX + fo.x;
    let ty = pos.restY + fo.y;
    if (cfg.interaction === 'follow' && pointer.inside) {
      tx = pointer.x;
      ty = pointer.y;
    }
    if (pointer.grabbed) {
      tx = pointer.x - pointer.grabX;
      ty = pointer.y - pointer.grabY;
    }
    tx = clamp(tx, b.left, b.right);
    ty = clamp(ty, b.top, b.bottom);
    const freq = (pointer.grabbed ? 34 : 24) * SPRING_FREQ * (reducedMotion ? 1.6 : 1);
    for (let rem = dt; rem > 0; rem -= SUBSTEP) {
      const step = Math.min(SUBSTEP, rem);
      pos.vx += (freq * freq * (tx - pos.x) - 2 * SPRING_DAMP * freq * pos.vx) * step;
      pos.vy += (freq * freq * (ty - pos.y) - 2 * SPRING_DAMP * freq * pos.vy) * step;
      pos.x += pos.vx * step;
      pos.y += pos.vy * step;
      bounceBounds(b, BOUNCE_SPRING);
    }
    return Math.abs(tx - pos.x) + Math.abs(ty - pos.y) > 0.05 || Math.hypot(pos.vx, pos.vy) > 0.5;
  };

  const stepSecondary = (cfg: LensConfig, dt: number) => {
    const speed = Math.hypot(pos.vx, pos.vy);
    if (speed > 1) {
      axis.x = pos.vx / speed;
      axis.y = pos.vy / speed;
    }
    const wobble = reducedMotion ? 0 : clamp(cfg.wobble, 0, 1);
    const vt = reducedMotion ? 0 : VEL_TILT;
    const sActive = stepSpring(stretchSpring, 1 + clamp(speed / 1800, 0, 0.55) * wobble, 13, 0.32, dt);
    const txActive = stepSpring(tiltX, clamp(pos.vy * vt, -MAX_TILT, MAX_TILT), 9, 0.5, dt);
    const tyActive = stepSpring(tiltY, clamp(pos.vx * vt, -MAX_TILT, MAX_TILT), 9, 0.5, dt);
    const scActive = stepSpring(scaleSpring, 1, 11, 0.52, dt);
    presence = Math.min(1, presence + dt / PRESENCE_DURATION);
    const targetRipple = morph.t < 1 ? 0.05 * wobble * Math.sin(Math.PI * morph.t) : 0;
    ripple += (targetRipple - ripple) * (1 - Math.exp(-dt / 0.08));
    return sActive || txActive || tyActive || scActive || presence < 1 || ripple > 1e-4;
  };

  const syncHandle = (radius: number) => {
    if (!handle) return;
    const d = radius * 2.2;
    handle.style.width = `${d.toFixed(1)}px`;
    handle.style.height = `${d.toFixed(1)}px`;
    handle.style.transform = `translate3d(${(pos.x - d / 2).toFixed(1)}px, ${(pos.y - d / 2).toFixed(1)}px, 0)`;
  };

  const computeTurnMatrix = () => {
    const t = smootherstep(morph.t);
    const mFrom = SHAPE_MOTION[morph.from];
    const mTo = SHAPE_MOTION[morph.to];
    const tumble = mFrom.tumble + (mTo.tumble - mFrom.tumble) * t;
    const sway = mFrom.sway + (mTo.sway - mFrom.sway) * t;
    const yaw = spinAngle % TAU;
    const baseTilt = slerpQuat(eulerToQuat(SHAPE_TILT[morph.from]), eulerToQuat(SHAPE_TILT[morph.to]), t);
    const tumbled = mulQuat(
      mulQuat(axisAngle(1, 0, 0, Math.sin(spinAngle * 0.6) * 0.18 * tumble), slerpQuat(IDENTITY_QUAT, axisAngle(0, 1, 0, yaw), tumble)),
      baseTilt,
    );
    const swayed = mulQuat(slerpQuat(IDENTITY_QUAT, axisAngle(0, 0, 1, yaw), sway), tumbled);
    return quatToMat3(mulQuat(eulerToQuat([tiltX.value, tiltY.value, 0]), swayed));
  };

  const drawFrame = (cfg: LensConfig, radius: number) => {
    const t = smootherstep(morph.t);
    const [cr, cg, cb] = parseColor(cfg.color);
    const normScale = SHAPE_SCALE[morph.from] + (SHAPE_SCALE[morph.to] - SHAPE_SCALE[morph.from]) * t;
    const unit = (radius * Math.max(0, scaleSpring.value)) / normScale;
    const stretch = Math.max(0.2, stretchSpring.value);
    const reach = 1.3 * Math.max(stretch, 1 / Math.sqrt(stretch));
    const camZ = Math.max(view.width, view.height) * CAMERA_MULT;
    const centerZ = unit * FLOOR_Z;
    const parallax = (camZ - centerZ) / camZ;
    const cx = view.width / 2 + (pos.x - view.width / 2) * parallax;
    const cy = view.height / 2 + (pos.y - view.height / 2) * parallax;

    gl.useProgram(prog);
    gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.uniform1i(uLoc('uScene'), 0);
    gl.uniform1f(uLoc('uSceneOn'), Number(sceneReady));
    gl.uniform2f(uLoc('uView'), view.width, view.height);
    gl.uniform1f(uLoc('uRatio'), view.ratio);
    gl.uniform3f(uLoc('uCamera'), view.width / 2, view.height / 2, camZ);
    gl.uniform3f(uLoc('uCenter'), cx, cy, centerZ);
    gl.uniform1f(uLoc('uUnit'), unit);
    gl.uniform1f(uLoc('uReach'), reach);
    gl.uniform1f(uLoc('uLod'), Math.log2(Math.max(1, unit * reach * 0.7 * view.ratio)));
    gl.uniform2i(uLoc('uShapes'), SHAPE_IDS[morph.from], SHAPE_IDS[morph.to]);
    gl.uniform1f(uLoc('uMorph'), t);
    gl.uniform2f(uLoc('uAxis'), axis.x, -axis.y);
    gl.uniform1f(uLoc('uStretch'), stretch);
    gl.uniformMatrix3fv(uLoc('uTurn'), false, computeTurnMatrix());
    gl.uniform1f(uLoc('uTime'), reducedMotion ? 0 : simTime);
    gl.uniform1f(uLoc('uRipple'), ripple);
    gl.uniform1f(uLoc('uPresence'), presence);
    const refr = clamp(cfg.refraction, 0, 2);
    gl.uniform1f(uLoc('uIor'), 1 + 0.5 * refr);
    gl.uniform1f(uLoc('uSpread'), CHROMATIC_BASE * (0.5 + 0.5 * refr));
    gl.uniform3f(uLoc('uColor'), cr, cg, cb);
    gl.uniform1f(uLoc('uTint'), clamp(cfg.tint, 0, 1));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const ensureLinked = () => {
    if (linked) return true;
    if (parallelExt && !gl.getProgramParameter(prog, parallelExt.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      stopFatal();
      return false;
    }
    linked = true;
    for (const name of UNIFORM_NAMES) {
      uniforms.set(name, gl.getUniformLocation(prog, name));
    }
    host.onLive(true);
    return true;
  };

  const scheduleFrame = () => {
    if (!rafId && !disposed && visible && tabActive) {
      rafId = requestAnimationFrame(renderTick);
    }
  };

  const wake = () => {
    if (!rafId && !disposed) {
      lastFrame = performance.now();
      scheduleFrame();
    }
  };

  const stopFatal = () => {
    disposed = true;
    cancelAnimationFrame(rafId);
    rafId = 0;
    host.onLive(false);
  };

  function renderTick(now: number) {
    rafId = 0;
    if (disposed) return;
    if (!ensureLinked()) {
      lastFrame = now;
      scheduleFrame();
      return;
    }
    if (!sized) syncSize();
    const cfg = getConfig();
    const dt = clamp((now - lastFrame) / 1000 || 0, 0, 0.05);
    lastFrame = now;
    simTime += dt;

    const a = stepMorph(cfg, dt);
    const b = stepPosition(cfg, dt);
    const c = stepSecondary(cfg, dt);
    if (!reducedMotion) {
      if (!pointer.grabbed) floatTime += dt;
      spinAngle += dt * SPIN_RATE;
    }
    const radius = getRadius();
    drawFrame(cfg, radius);
    syncHandle(radius);
    if (a || b || c || !reducedMotion) {
      scheduleFrame();
    }
  }

  const hitPos = (e: PointerEvent) => {
    const r = container.getBoundingClientRect();
    return {
      x: e.clientX - r.left,
      y: e.clientY - r.top,
      inside:
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom,
    };
  };

  const insideLens = (px: number, py: number) => Math.hypot(px - pos.x, py - pos.y) < getRadius() * 1.1;

  const releaseGrab = () => {
    pointer.grabbed = false;
    container.removeAttribute('data-grabbing');
  };

  const onPointerMove = (e: PointerEvent) => {
    const p = hitPos(e);
    pointer.x = p.x;
    pointer.y = p.y;
    pointer.inside = p.inside;
    wake();
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.target instanceof Element && e.target.closest(INTERACTIVE_SEL)) return;
    const p = hitPos(e);
    if (p.inside) {
      Object.assign(pointer, {
        x: p.x,
        y: p.y,
        inside: true,
        down: true,
        startX: p.x,
        startY: p.y,
      });
      if (getConfig().interaction === 'drag' && insideLens(p.x, p.y)) {
        pointer.grabbed = true;
        pointer.grabX = p.x - pos.x;
        pointer.grabY = p.y - pos.y;
        flinging = false;
        container.setAttribute('data-grabbing', '');
      }
      wake();
    }
  };

  const cycleOnTap = () => {
    if (tapTimer === undefined) {
      tapTimer = window.setTimeout(() => {
        tapTimer = undefined;
        const { cycle } = getConfig();
        if (cycle.length > 1) {
          const cur = morph.next ?? morph.to;
          morph.next = cycle[(cycle.indexOf(cur) + 1) % cycle.length] ?? null;
        }
        wake();
      }, DOUBLE_TAP_MS);
    } else {
      clearTimeout(tapTimer);
      tapTimer = undefined;
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!pointer.down) return;
    pointer.down = false;
    const p = hitPos(e);
    if (pointer.grabbed) {
      releaseGrab();
      flinging = Math.hypot(pos.vx, pos.vy) > FLING_MIN_SPEED;
      if (!flinging) snapRest();
    }
    if (Math.hypot(p.x - pointer.startX, p.y - pointer.startY) <= TAP_MAX_DIST && p.inside && insideLens(p.x, p.y)) {
      kickWobble(3);
      cycleOnTap();
    }
    if (e.pointerType !== 'mouse') pointer.inside = false;
    wake();
  };

  const onPointerCancel = () => {
    pointer.inside = false;
    pointer.down = false;
    if (pointer.grabbed) {
      releaseGrab();
      snapRest();
    }
    wake();
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    stopFatal();
  };

  const onVisChange = () => {
    tabActive = document.visibilityState !== 'hidden';
    wake();
  };

  const refresh = () => {
    sized = false;
    wake();
  };

  const ro = new ResizeObserver(refresh);
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    wake();
  });

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerCancel, { passive: true });
  document.documentElement.addEventListener('pointerleave', onPointerCancel);
  document.addEventListener('visibilitychange', onVisChange);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onRestore);
  ro.observe(container);
  io.observe(container);
  document.fonts?.ready.then(() => {
    lastSceneKey = '';
    refresh();
  });

  syncSize();
  wake();

  return {
    refresh,
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(tapTimer);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      document.documentElement.removeEventListener('pointerleave', onPointerCancel);
      document.removeEventListener('visibilitychange', onVisChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onRestore);
      container.removeAttribute('data-grabbing');
      if (!gl.isContextLost()) {
        gl.deleteProgram(prog);
        gl.deleteTexture(sceneTex);
        gl.deleteVertexArray(vao);
      }
    },
  };
}

// ── DOM-to-Canvas Scene Painter ────────────────────────────────────────────────
const WORD_RE = /\S+/g;
const SVG_NS = 'http://www.w3.org/2000/svg';

function paintTextNode(
  ctx: CanvasRenderingContext2D,
  node: Text,
  rootBox: DOMRect,
  colorOverride: string | undefined,
  range: Range,
) {
  const el = node.parentElement;
  const txt = node.data;
  if (!el || !txt.trim()) return;
  const cs = getComputedStyle(el);
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing =
    cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
  ctx.fillStyle = colorOverride ?? cs.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const metrics = ctx.measureText('Hg');
  const asc = metrics.fontBoundingBoxAscent;
  const total = asc + metrics.fontBoundingBoxDescent;
  for (const m of txt.matchAll(WORD_RE)) {
    const start = m.index ?? 0;
    range.setStart(node, start);
    range.setEnd(node, start + m[0].length);
    const r = range.getBoundingClientRect();
    if (!r.width) continue;
    const baseline = r.top - rootBox.top + (r.height - total) / 2 + asc;
    ctx.fillText(m[0], r.left - rootBox.left, baseline);
  }
}

function paintSvgElement(ctx: CanvasRenderingContext2D, svg: SVGSVGElement, rootBox: DOMRect) {
  const r = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  if (!r.width || !vb.width) return;
  const cs = getComputedStyle(svg);
  const resolve = (c: string) => (c === 'currentcolor' || c === 'currentColor' ? cs.color : c);
  const stroke = resolve(cs.stroke);
  const fill = resolve(cs.fill);
  ctx.save();
  ctx.translate(r.left - rootBox.left, r.top - rootBox.top);
  ctx.scale(r.width / vb.width, r.height / vb.height);
  ctx.translate(-vb.x, -vb.y);
  ctx.lineWidth = Number.parseFloat(cs.strokeWidth) || 1;
  ctx.lineCap = cs.strokeLinecap === 'round' ? 'round' : cs.strokeLinecap === 'square' ? 'square' : 'butt';
  ctx.lineJoin = cs.strokeLinejoin === 'round' ? 'round' : cs.strokeLinejoin === 'bevel' ? 'bevel' : 'miter';
  ctx.strokeStyle = stroke;
  ctx.fillStyle = fill;
  for (const path of svg.querySelectorAll('path')) {
    if (path.namespaceURI !== SVG_NS) continue;
    const p2d = new Path2D(path.getAttribute('d') ?? '');
    if (fill !== 'none') ctx.fill(p2d);
    if (stroke !== 'none') ctx.stroke(p2d);
  }
  ctx.restore();
}

function paintDomSubtree(
  ctx: CanvasRenderingContext2D,
  el: HTMLElement,
  rootBox: DOMRect,
  colorOverride?: string,
) {
  const range = document.createRange();
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n instanceof Text) paintTextNode(ctx, n, rootBox, colorOverride, range);
  }
  for (const svg of el.querySelectorAll('svg')) {
    paintSvgElement(ctx, svg, rootBox);
  }
}

function paintDictaMark(ctx: CanvasRenderingContext2D, center: { x: number; y: number }, size: number, color: string) {
  const scale = ctx.getTransform().a || 1;
  const off = document.createElement('canvas');
  const px = Math.ceil(size * scale);
  off.width = px;
  off.height = px;
  const octx = off.getContext('2d');
  if (!octx) return;
  octx.fillStyle = color;
  octx.strokeStyle = color;
  octx.lineCap = 'round';
  octx.lineWidth = px * 0.095;
  const bars: Array<[number, number, number]> = [
    [0.24, 0.38, 0.62],
    [0.41, 0.22, 0.78],
    [0.59, 0.32, 0.68],
    [0.76, 0.45, 0.64],
  ];
  for (const [bx, y1, y2] of bars) {
    octx.beginPath();
    octx.moveTo(bx * px, y1 * px);
    octx.lineTo(bx * px, y2 * px);
    octx.stroke();
  }
  octx.beginPath();
  octx.arc(0.76 * px, 0.26 * px, px * 0.06, 0, TAU);
  octx.fill();
  ctx.drawImage(off, center.x - size / 2, center.y - size * 0.52, size, size);
}

function paintEggText(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  center: { x: number; y: number },
  size: number,
  font: { family: string; weight: string; letterSpacing: number },
  color: string,
) {
  ctx.font = `${font.weight} ${size}px ${font.family}`;
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${font.letterSpacing * size}px`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(lines.join(' '));
  const asc = m.actualBoundingBoxAscent || size * 0.72;
  const desc = m.actualBoundingBoxDescent || size * 0.2;
  const lh = size * 1.02;
  const totalH = lh * (lines.length - 1) + asc + desc;
  let y = center.y - totalH / 2 + asc;
  for (const line of lines) {
    ctx.fillText(line, center.x, y);
    y += lh;
  }
}

function fitEggSize(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  font: { family: string; weight: string; letterSpacing: number },
  maxW: number,
  maxH: number,
) {
  ctx.font = `${font.weight} 100px ${font.family}`;
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${font.letterSpacing * 100}px`;
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width), 1);
  return Math.min((maxW * 100) / w, maxH / (lines.length * 1.02));
}

export interface PricingGlassMount {
  section: HTMLElement;
  copy: HTMLElement[];
  amount: HTMLElement;
  actions: HTMLElement;
  layer: HTMLElement;
  canvas: HTMLCanvasElement;
  handle: HTMLElement | null;
}

const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];

export function mountPricingGlass(els: PricingGlassMount): () => void {
  const { section, copy, amount, actions, layer } = els;
  const accentColor = getComputedStyle(section).getPropertyValue('--ob-accent').trim() || '#a78bfa';

  const eggs = {
    party: false,
    smallPrint: false,
    mark: false,
    forever: false,
    interaction: 'follow' as GlassInteraction,
  };

  const timers = new Set<number>();
  let dwellTimer: number | undefined;
  const shake = { lastX: NaN, dir: 0, travel: 0, flips: [] as number[] };
  let keySeq: string[] = [];
  let typedWord = '';
  let inView = false;
  let baseFontSize = Number.parseFloat(getComputedStyle(amount).fontSize) || 230;
  let center = { x: 0, y: 0 };
  let bounds = { left: 0, top: 0, right: Infinity, bottom: Infinity };
  let layoutGen = 0;

  const modeKey = () =>
    eggs.forever ? 'forever' : eggs.mark ? 'mark' : eggs.smallPrint ? 'print' : 'amount';

  const host: LensHost = {
    container: layer,
    canvas: els.canvas,
    handle: els.handle,
    paint: (ctx, view) => {
      const sBox = section.getBoundingClientRect();
      for (const el of copy) paintDomSubtree(ctx, el, sBox);
      const aBox = amount.getBoundingClientRect();
      const aCs = getComputedStyle(amount);
      const ink = getComputedStyle(layer).color;
      baseFontSize = Number.parseFloat(aCs.fontSize) || baseFontSize;
      center = {
        x: aBox.left - sBox.left + aBox.width / 2,
        y: aBox.top - sBox.top + aBox.height / 2,
      };
      bounds = {
        left: 0,
        top: 0,
        right: Infinity,
        bottom: actions.getBoundingClientRect().top - sBox.top - 8,
      };
      const mode = modeKey();
      if (mode === 'amount') {
        paintDomSubtree(ctx, amount, sBox, ink);
        return;
      }
      if (mode === 'mark') {
        paintDictaMark(ctx, center, baseFontSize * 1.05, ink);
        return;
      }
      const fontSpec = { family: aCs.fontFamily, weight: aCs.fontWeight, letterSpacing: -0.055 };
      const lines = mode === 'print' ? ['Free for personal use. Your own Groq key or local whisper.cpp.'] : ['$0', 'FOREVER'];
      const sz =
        mode === 'print'
          ? 13
          : fitEggSize(ctx, lines, fontSpec, view.width * 0.84, baseFontSize * 0.96);
      paintEggText(ctx, lines, center, sz, fontSpec, ink);
    },
    onLive: (live) => {
      if (live) section.dataset.glass = 'on';
      else delete section.dataset.glass;
    },
  };

  const getConfig = (): LensConfig => ({
    scene: [modeKey(), layoutGen].join('|'),
    home: center,
    area: bounds,
    shape: eggs.forever ? 'diamond' : 'lens',
    cycle: SHAPE_CYCLE,
    size: baseFontSize * (eggs.forever ? 1.56 : 1),
    refraction: eggs.forever ? 2 : 1,
    color: eggs.party ? accentColor : '#ffffff',
    tint: eggs.party ? 0.7 : 0,
    wobble: eggs.party ? 1 : 0.5,
    interaction: eggs.interaction,
  });

  let controller: ReturnType<typeof createWebGLLens> | null = null;
  const restore = () => {
    controller?.dispose();
    controller = createWebGLLens(host, getConfig, false, restore);
    if (!controller) host.onLive(false);
  };
  controller = createWebGLLens(host, getConfig, true, restore);
  if (!controller) return () => {};

  const later = (ms: number, fn: () => void) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  };

  const patchEggs = (next: Partial<typeof eggs>) => {
    Object.assign(eggs, next);
    controller?.refresh();
  };

  const onPointerMove = (e: PointerEvent) => {
    if (dwellTimer !== undefined) {
      clearTimeout(dwellTimer);
      timers.delete(dwellTimer);
    }
    dwellTimer = later(2600, () => {
      patchEggs({ smallPrint: true });
      later(7000, () => patchEggs({ smallPrint: false }));
    });

    if (Number.isNaN(shake.lastX)) {
      shake.lastX = e.clientX;
      return;
    }
    const dx = e.clientX - shake.lastX;
    shake.lastX = e.clientX;
    const dir = Math.sign(dx);
    if (!dir) return;
    if (dir === shake.dir) {
      shake.travel += Math.abs(dx);
    } else {
      if (shake.travel > 30) {
        const now = performance.now();
        shake.flips = [...shake.flips.filter((t) => now - t < 1500), now];
        if (shake.flips.length >= 4) {
          shake.flips = [];
          if (!eggs.party) {
            patchEggs({ party: true });
            later(3600, () => patchEggs({ party: false }));
          }
        }
      }
      shake.dir = dir;
      shake.travel = Math.abs(dx);
    }
  };

  const onPointerLeave = () => {
    if (dwellTimer !== undefined) {
      clearTimeout(dwellTimer);
      timers.delete(dwellTimer);
      dwellTimer = undefined;
    }
    shake.lastX = NaN;
    shake.dir = 0;
    shake.travel = 0;
    shake.flips = [];
  };

  const onDblClick = (e: MouseEvent) => {
    if (e.target instanceof Element && e.target.closest(INTERACTIVE_SEL)) return;
    const next: GlassInteraction = eggs.interaction === 'drag' ? 'follow' : 'drag';
    layer.dataset.interaction = next;
    patchEggs({ interaction: next });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!inView || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target instanceof HTMLElement && (e.target.isContentEditable || /^(input|textarea|select)$/i.test(e.target.tagName))) {
      return;
    }
    const k = e.key.toLowerCase();
    keySeq = [...keySeq, k].slice(-KONAMI.length);
    if (!eggs.forever && KONAMI.every((val, i) => keySeq[i] === val)) {
      patchEggs({ forever: true });
    }
    if (k.length === 1) {
      typedWord = (typedWord + k).slice(-5);
      if (typedWord === 'dicta' && !eggs.mark) {
        patchEggs({ mark: true });
        later(4500, () => patchEggs({ mark: false }));
      }
    }
  };

  const bumpLayout = () => {
    layoutGen += 1;
    controller?.refresh();
  };

  const ro = new ResizeObserver(bumpLayout);
  const mo = new MutationObserver(bumpLayout);
  const io = new IntersectionObserver((entries) => {
    inView = entries.some((entry) => entry.isIntersecting);
  });

  ro.observe(section);
  ro.observe(amount);
  for (const el of copy) mo.observe(el, { childList: true, characterData: true, subtree: true });
  io.observe(section);

  section.addEventListener('pointermove', onPointerMove, { passive: true });
  section.addEventListener('pointerleave', onPointerLeave);
  section.addEventListener('dblclick', onDblClick);
  section.addEventListener('animationend', bumpLayout);
  document.addEventListener('keydown', onKeyDown);
  document.fonts?.ready.then(bumpLayout);
  layer.dataset.interaction = eggs.interaction;

  return () => {
    for (const id of timers) clearTimeout(id);
    timers.clear();
    ro.disconnect();
    mo.disconnect();
    io.disconnect();
    section.removeEventListener('pointermove', onPointerMove);
    section.removeEventListener('pointerleave', onPointerLeave);
    section.removeEventListener('dblclick', onDblClick);
    section.removeEventListener('animationend', bumpLayout);
    document.removeEventListener('keydown', onKeyDown);
    delete section.dataset.glass;
    delete layer.dataset.interaction;
    controller?.dispose();
  };
}
