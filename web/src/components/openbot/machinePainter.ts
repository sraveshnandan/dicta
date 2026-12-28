export type ProviderKey = 'Groq' | 'Local' | 'Architect';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MachineLayout {
  width: number;
  height: number;
  header: Rect | null;
  keys: Rect;
  screen: Rect;
  speaker: Rect;
  printer: Rect;
  patch: Rect;
  clock: Rect;
}

export interface Cable {
  top: number;
  bottom: number;
  path: Array<[number, number]>;
  settling: {
    start: number;
    top: [number, number];
    bottom: [number, number];
  } | null;
}

export interface TaskItem {
  provider: ProviderKey;
  agent: string;
  task: string;
  status: string;
  checked: boolean;
  changedAt: number;
}

export interface MachineDrag {
  cable: Cable;
  row: 'top' | 'bottom';
  point: [number, number];
  target: number | null;
}

export interface MachineState {
  seconds: number;
  level: number;
  cables: Cable[];
  drag: MachineDrag | null;
  hover: Cable | null;
  dialing: boolean;
  dialFocus: boolean;
  held: ProviderKey | null;
  keyAt: number;
  gaze: { x: number; y: number } | null;
  pressedAt: number;
  smileAt: number;
  partyAt: number;
  tasks: TaskItem[];
  pull: number | null;
  feed: number;
  feedAt: number;
  printAt: number;
  routine: boolean;
  switchedAt: number;
  switchFrom: number;
  switchDrag: number | null;
  minutes: number;
  before: number;
  flipAt: number;
  advanceAt: number;
  adjusting: 'hour' | 'minute' | null;
  current: {
    provider: ProviderKey;
    agent: string;
    task: string;
    status: string;
  };
}

export const PROVIDERS: ProviderKey[] = ['Groq', 'Local', 'Architect'];
export const CABLE_DRAW_ORDER = [1, 0, 2];

export const AGENT_CHANNELS = [
  { name: 'Groq', key: 'write' as const },
  { name: 'Local', key: 'build' as const },
  { name: 'MCP', key: 'test' as const },
];

export const PROVIDER_TASKS: Record<
  ProviderKey,
  {
    write: string;
    build: string;
    test: string;
    status: { write: string; build: string; test: string };
  }
> = {
  Groq: {
    write: 'Capture 16kHz PCM',
    build: 'Transcribe via Groq',
    test: 'Clean & paste',
    status: {
      write: 'Transcribing with Groq Whisper v3 Turbo.',
      build: 'Streaming audio to Groq Cloud STT in 340ms.',
      test: 'Polishing dictation and pasting at cursor.',
    },
  },
  Local: {
    write: 'Load GGML model',
    build: 'Offline whisper.cpp',
    test: 'Zero-network paste',
    status: {
      write: 'Running 100% locally on whisper.cpp GGML.',
      build: 'Processing private speech offline with zero cloud.',
      test: 'Delivering local transcript directly to active app.',
    },
  },
  Architect: {
    write: 'Structure intent',
    build: 'Remove filler words',
    test: 'Route to MCP',
    status: {
      write: 'Structuring Goal, Context, and Constraints.',
      build: 'Stripping spoken fillers and applying tone rules.',
      test: 'Serving structured prompt over stdio MCP.',
    },
  },
};

export const MACHINE_COPY = {
  brand: 'Dicta',
  tagline: 'Your voice bar on your computer.',
  voice: 'Live voice',
  tasks: 'Parallel tasks',
  channels: 'Shared channels',
  routines: 'Routines',
  morning: 'Morning brief',
  daily: 'Daily',
  paused: 'Paused',
};

function rect(x: number, y: number, width: number, height: number): Rect {
  return { x, y, width, height };
}

export const DESKTOP_LAYOUT: MachineLayout = {
  width: 1920,
  height: 1080,
  header: rect(14, 14, 868, 296),
  keys: rect(14, 316, 868, 332),
  screen: rect(894, 14, 638, 634),
  speaker: rect(1544, 14, 362, 634),
  printer: rect(14, 654, 660, 414),
  patch: rect(686, 654, 637, 414),
  clock: rect(1335, 654, 571, 414),
};

export const MOBILE_LAYOUT: MachineLayout = {
  width: 1040,
  height: 1720,
  header: null,
  screen: rect(14, 14, 638, 634),
  speaker: rect(664, 14, 362, 634),
  keys: rect(14, 654, 1012, 387),
  printer: rect(14, 1047, 502, 330),
  patch: rect(528, 1047, 498, 330),
  clock: rect(14, 1383, 1012, 327),
};

export function socketCoords(row: 'top' | 'bottom', index: number): [number, number] {
  return [102 + 216.5 * index, row === 'top' ? 141 : 303];
}

export function cableEndpoint(
  state: MachineState,
  cable: Cable,
  row: 'top' | 'bottom',
): [number, number] {
  const drag = state.drag;
  if (drag?.cable === cable && drag.row === row) return drag.point;
  const target = socketCoords(row, cable[row]);
  const settling = cable.settling;
  if (!settling) return target;
  const t = Math.pow(1 - Math.min(1, (state.seconds - settling.start) / 0.22), 3);
  const [sx, sy] = settling[row];
  return [target[0] + (sx - target[0]) * t, target[1] + (sy - target[1]) * t];
}

export function resolveConnection(cable: Cable) {
  const provider = PROVIDERS[cable.top];
  const agent = AGENT_CHANNELS[cable.bottom];
  const data = PROVIDER_TASKS[provider];
  const key = agent.key;
  return {
    provider,
    agent: agent.name,
    task: data[key],
    status: data.status[key],
  };
}

export function paperOffset(state: MachineState): number {
  const elapsed = state.seconds - state.feedAt;
  return state.pull ?? state.feed * Math.pow(Math.max(0, 1 - elapsed / 0.24), 3);
}

export function routineSwitchPos(state: MachineState): number {
  if (state.switchDrag !== null) return state.switchDrag;
  const target = Number(state.routine);
  const t = Math.max(0, 1 - (state.seconds - state.switchedAt) / 0.145);
  return target + (state.switchFrom - target) * Math.pow(t, 3);
}

export function timePart(minutes: number, part: 'hour' | 'minute'): number {
  return part === 'hour' ? Math.floor(minutes / 60) : minutes % 60;
}

const TAU = Math.PI * 2;
const { cos, sin, abs, pow, max, min } = Math;

export function createMachinePainter(
  canvas: HTMLCanvasElement,
  state: MachineState,
  hoverMap: Map<Cable | 'routine' | 'hour' | 'minute', number>,
) {
  const rawCtx = canvas.getContext('2d');
  if (!rawCtx) throw new Error('Cannot initialize 2D context for Dicta console');
  const ctx: CanvasRenderingContext2D = rawCtx;

  const fontFamily =
    getComputedStyle(canvas).fontFamily || 'Inter, system-ui, -apple-system, sans-serif';

  const clamp01 = (v: number) => max(0, min(1, v));
  const smoothstep = (v: number) => {
    const c = clamp01(v);
    return c * c * (3 - 2 * c);
  };

  let phase = 0;
  let lastHoverTick = 0;

  function updateHoverFade(playing: boolean) {
    const factor = playing ? 1 - Math.exp(-28 * (state.seconds - lastHoverTick)) : 1;
    lastHoverTick = state.seconds;
    if (state.hover && !hoverMap.has(state.hover)) {
      hoverMap.set(state.hover, 0);
    }
    for (const [key, val] of hoverMap) {
      const isHovered = key === state.hover;
      const next = val + (Number(isHovered) - val) * factor;
      if (next < 0.005 && !isHovered) {
        hoverMap.delete(key);
      } else {
        hoverMap.set(key, next);
      }
    }
  }

  // Deterministic film grain pattern
  let seed = 312;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 240;
  grainCanvas.height = 240;
  const gCtx = grainCanvas.getContext('2d');
  if (gCtx) {
    const img = gCtx.createImageData(240, 240);
    for (let i = 0; i < img.data.length; i += 4) {
      const g = rand() * 255;
      img.data.set([g, g, g, 255], i);
    }
    gCtx.putImageData(img, 0, 0);
  }
  const grainPattern = ctx.createPattern(grainCanvas, 'repeat');

  type ColorStop = string | [number, string];

  function applyStops(grad: CanvasGradient, stops: ColorStop[]) {
    stops.forEach((s, idx) => {
      if (Array.isArray(s)) {
        grad.addColorStop(s[0], s[1]);
      } else {
        grad.addColorStop(stops.length === 1 ? 0 : idx / (stops.length - 1), s);
      }
    });
    return grad;
  }

  function linGrad(x0: number, y0: number, x1: number, y1: number, ...stops: ColorStop[]) {
    return applyStops(ctx.createLinearGradient(x0, y0, x1, y1), stops);
  }

  function radGrad(x: number, y: number, r: number, ...stops: ColorStop[]) {
    return applyStops(ctx.createRadialGradient(x, y, 0, x, y, r), stops);
  }

  function push(x: number, y: number, rot = 0, sx = 1, sy = sx) {
    ctx.save();
    ctx.translate(x, y);
    if (rot) ctx.rotate(rot);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  }

  function pop() {
    ctx.restore();
  }

  function fillStroke(
    fill: string | CanvasGradient | CanvasPattern | null,
    stroke?: string | CanvasGradient | null,
    lineWidth = 1,
  ) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function roundRect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number | number[],
    fill: string | CanvasGradient | null,
    stroke?: string | CanvasGradient | null,
    lineWidth?: number,
  ) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    fillStroke(fill, stroke, lineWidth);
  }

  function ellipse(
    x: number,
    y: number,
    rx: number,
    ry: number,
    fill: string | CanvasGradient | null,
    stroke?: string | CanvasGradient | null,
    lineWidth?: number,
  ) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    fillStroke(fill, stroke, lineWidth);
  }

  function glowBlob(x: number, y: number, rx: number, ry: number, color: string) {
    push(x, y, 0, rx, ry);
    ctx.fillStyle = radGrad(0, 0, 1, color, `${color.slice(0, 7)}00`);
    ctx.fillRect(-1, -1, 2, 2);
    pop();
  }

  function drawText(
    txt: string,
    x: number,
    y: number,
    size: number,
    weight: number,
    color: string,
    tracking = -0.035,
    align: CanvasTextAlign = 'center',
    maxWidth?: number,
  ) {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${size * tracking}px`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    if (maxWidth !== undefined) {
      ctx.fillText(txt, x, y, maxWidth);
    } else {
      ctx.fillText(txt, x, y);
    }
  }

  const INK = '#202023';
  const CREAM_PALETTE = ['#f8f6ed', '#e7e5db', '#d7d4ca'];
  const GRAPHITE_PALETTE = ['#444448', '#303033', '#212124'];
  const LAVENDER_PALETTE = ['#ddcbff', '#c1a8f3', '#ab91da'];
  const CORAL_PALETTE = ['#ff8c43', '#ff652a', '#f04b12'];

  function shadow(ox = 0, oy = 0, blur = 0, color = '#15102180') {
    ctx.shadowOffsetX = ox;
    ctx.shadowOffsetY = oy;
    ctx.shadowBlur = blur;
    ctx.shadowColor = color;
  }

  function drawScrew(x: number, y: number, rot: number) {
    push(x, y, rot);
    ellipse(0, 1.3, 11.5, 11.5, '#ffffff55');
    ellipse(0, 0, 11, 11, '#12111499');
    ellipse(0, 0, 9.3, 9.3, linGrad(-5, -9, 4, 10, '#fbfaf1', '#a4a19b', '#747371', '#c6c3be'));
    ellipse(0, 0, 7.8, 7.8, null, '#44413b55');
    roundRect(-6, -1.7, 12, 3.8, 1.6, '#eee9df66');
    roundRect(-6, -2.1, 12, 3.5, 1.5, '#4c4a49');
    pop();
  }

  function drawModuleShell(
    r: Rect,
    baseW: number,
    baseH: number,
    palette: string[],
    drawInner: (w: number, h: number) => void,
  ) {
    push(r.x, r.y, 0, r.width / baseW, r.height / baseH);
    roundRect(0, 0, baseW, baseH, 35, '#161416');
    roundRect(0, 0, baseW, baseH - 3, 34, linGrad(0, 0, baseW, baseH, palette[1], palette[2]));
    roundRect(0, 0, baseW, baseH - 3, 34, '#11092347');
    roundRect(0, 0, baseW, baseH - 10, 32, linGrad(80, 0, baseW * 0.7, baseH, ...palette));
    roundRect(
      2,
      2,
      baseW - 4,
      baseH - 14,
      31,
      null,
      linGrad(0, 0, 0, baseH, '#ffffffa8', '#ffffff1c', '#ffffff0d', '#1e182438'),
      3,
    );
    roundRect(
      6,
      5,
      baseW - 12,
      baseH - 20,
      28,
      null,
      linGrad(0, 0, 0, baseH, '#ffffff45', '#ffffff00', '#ffffff00', '#17112315'),
      5,
    );
    drawInner(baseW, baseH - 10);
    pop();
  }

  function drawRecessedSlot(x: number, y: number, w: number, h: number, r: number) {
    roundRect(x, y + 3, w, h, r, '#ffffff8a');
    roundRect(x, y, w, h, r, linGrad(x, y, x + w, y + h, '#413c3a', '#181518', '#77736b'));
    roundRect(x + 3, y + 3, w - 6, h - 6, r - 3, linGrad(x, y, x, y + h, '#07070a', '#222126', '#131215'));
  }

  function drawLed(x: number, y: number, brightness: number, color: string) {
    push(x, y);
    ellipse(0, 2, 12, 12, '#ffffff56');
    ellipse(0, 0, 12, 12, '#212125');
    ellipse(0, 0, 9, 9, radGrad(-3, -4, 13, '#aea7a2', '#534f54', '#222028'));
    if (brightness) {
      ctx.globalAlpha = brightness;
      glowBlob(0, 0, 30, 30, `${color}ad`);
      ellipse(0, 0, 9, 9, radGrad(-2, -4, 15, '#ffffff', color, color));
    }
    pop();
  }

  function drawLabel(txt: string, x: number, y: number, color: string, size: number, maxW?: number) {
    drawText(txt, x, y, size, 650, color, -0.049, 'left', maxW);
  }

  function drawProviderMark(provider: ProviderKey, x: number, y: number, size: number) {
    push(x, y, 0, size / 24, size / 24);
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (provider === 'Groq') {
      // Lightning bolt mark
      ctx.beginPath();
      ctx.moveTo(13, 2);
      ctx.lineTo(4, 14);
      ctx.lineTo(11.5, 14);
      ctx.lineTo(10.5, 22);
      ctx.lineTo(20, 10);
      ctx.lineTo(12.5, 10);
      ctx.closePath();
      ctx.fill();
    } else if (provider === 'Local') {
      // CPU / Offline chip mark
      ctx.lineWidth = 2.1;
      ctx.strokeRect(5, 5, 14, 14);
      ctx.fillRect(9, 9, 6, 6);
      for (const p of [9, 15]) {
        ctx.beginPath();
        ctx.moveTo(p, 2);
        ctx.lineTo(p, 5);
        ctx.moveTo(p, 19);
        ctx.lineTo(p, 22);
        ctx.moveTo(2, p);
        ctx.lineTo(5, p);
        ctx.moveTo(19, p);
        ctx.lineTo(22, p);
        ctx.stroke();
      }
    } else {
      // Architect / Sparkle structured prompt mark
      ctx.beginPath();
      ctx.moveTo(12, 2);
      ctx.lineTo(14.5, 9.5);
      ctx.lineTo(22, 12);
      ctx.lineTo(14.5, 14.5);
      ctx.lineTo(12, 22);
      ctx.lineTo(9.5, 14.5);
      ctx.lineTo(2, 12);
      ctx.lineTo(9.5, 9.5);
      ctx.closePath();
      ctx.fill();
    }
    pop();
  }

  function drawHeader(w: number, h: number) {
    const bounce = 3 * pow(max(0, cos(phase * 3)), 18);
    const keyY = 48 + bounce;
    shadow(1, 7, 9, '#29163544');
    roundRect(67, 48, 147, 149, 35, '#553e67');
    shadow();
    roundRect(
      70,
      keyY + 7 - bounce,
      141,
      141,
      32,
      linGrad(70, 0, 211, 0, '#a179bf', '#835fa5', '#714b91'),
    );
    roundRect(
      70,
      keyY,
      141,
      141,
      31,
      linGrad(70, keyY, 211, keyY + 141, '#e2bcff', '#d4a7f4', '#b581df'),
      '#f5dbfe',
      2,
    );
    // Draw Dicta 4-bar waveform mark inside the purple keycap
    push(70, keyY, 0, 141 / 240, 141 / 240);
    ctx.strokeStyle = '#201626';
    ctx.fillStyle = '#201626';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    const bars: Array<[number, number, number]> = [
      [62, 92, 148],
      [96, 62, 178],
      [130, 82, 158],
      [164, 108, 148],
    ];
    for (const [bx, y1, y2] of bars) {
      ctx.beginPath();
      ctx.moveTo(bx, y1);
      ctx.lineTo(bx, y2);
      ctx.stroke();
    }
    ellipse(164, 72, 11, 11, '#201626');
    pop();

    drawText(MACHINE_COPY.brand, 234, 161, 140, 690, INK, -0.057, 'left');
    drawText(MACHINE_COPY.tagline, 73, 250, 47, 520, INK, -0.046, 'left', 717);
    drawScrew(32, 32, -0.62);
    drawScrew(w - 32, h - 31, 0.42);
  }

  function providerElapsed(index: number) {
    return PROVIDERS[index] === state.current.provider ? state.seconds - state.pressedAt : Infinity;
  }

  function keyTravel(index: number) {
    if (state.held === PROVIDERS[index]) return 1;
    const elapsed =
      PROVIDERS[index] === state.current.provider ? state.seconds - state.keyAt : Infinity;
    return smoothstep(elapsed / 0.085) * (1 - smoothstep((elapsed - 0.11) / 0.16));
  }

  function drawKeycap(x: number, index: number, label: ProviderKey, topColors: string[], skirtColor: string) {
    const press = keyTravel(index);
    const dy = 24 * press;
    push(x, 25);
    shadow(4, 8 - press * 7, 10 - press * 6, '#000000ad');
    roundRect(0, 6, 260, 259, 30, '#131212');
    shadow();
    roundRect(2, 4 + dy, 256, 255 - dy, 30, skirtColor);
    roundRect(
      2,
      4 + dy,
      256,
      255 - dy,
      30,
      linGrad(0, 0, 260, 0, '#100e1621', '#ffffff48', '#ffffff02', '#00000000', '#21131905', '#00000041'),
    );
    roundRect(
      3,
      5 + dy,
      254,
      247 - dy,
      29,
      linGrad(0, 0, 0, 262, '#ffffff14', '#ffffff00', '#00000000', '#160d1b3d'),
    );
    roundRect(3, 3 + dy, 254, 220, 28, linGrad(24, 0, 230, 210, ...topColors));
    roundRect(
      6,
      6 + dy,
      248,
      214,
      26,
      radGrad(133, 144 + dy, 170, '#4e243206', '#13082008', '#fff8e427'),
    );
    roundRect(
      11,
      11 + dy,
      238,
      203,
      22,
      null,
      linGrad(8, dy, 89, 220 + dy, '#ffffff31', '#ffffff00', '#ffffff03', '#ffffff0e'),
      14,
    );
    roundRect(
      4,
      4 + dy,
      252,
      218,
      27,
      null,
      linGrad(0, 4, 0, 222, '#ffffffbf', '#ffffff17', '#ffffff27', '#ffffff66'),
      3,
    );
    push(0, dy);
    drawProviderMark(label, 31, 30, 76);
    drawLabel(label, 31, 188, INK, 41);
    roundRect(184, 30, 45, 17, 9, '#ffffff65');
    roundRect(184, 28, 45, 17, 9, '#211e24');
    roundRect(187, 31, 39, 11, 6, linGrad(0, 30, 0, 43, '#1d171e', '#595258'));
    const active = Number(label === state.current.provider);
    if (active > 0) {
      ctx.globalAlpha = active;
      glowBlob(206, 36, 64, 33, '#feffb9ab');
      shadow(0, 0, 12, '#fffbbc');
      roundRect(187, 31, 39, 11, 6, '#ffffd6');
    }
    pop();
    pop();
  }

  function drawKeys(w: number, h: number) {
    drawRecessedSlot(18, 18, w - 36, h - 36, 34);
    drawKeycap(32, 0, 'Groq', ['#ffa070', '#ff804e', '#fd6a32'], '#b33b0c');
    drawKeycap(304, 1, 'Local', ['#fefdf6', '#f5f2e7', '#dedcd4'], '#a29d91');
    drawKeycap(576, 2, 'Architect', ['#decbff', '#cbb4ff', '#b09adc'], '#7d64a8');
  }

  // 44x42 LED Matrix CRT face
  const crtBuffer = document.createElement('canvas');
  crtBuffer.width = 44;
  crtBuffer.height = 42;
  const crtCtx = crtBuffer.getContext('2d', { willReadFrequently: true })!;
  const CRT_PITCH = 12.4;
  const crtGrid = document.createElement('canvas');
  crtGrid.width = Math.ceil(44 * CRT_PITCH);
  crtGrid.height = Math.ceil(42 * CRT_PITCH);
  const crtGridCtx = crtGrid.getContext('2d')!;
  crtGridCtx.fillStyle = '#ffffff0a';
  for (let row = 0; row < 42; row++) {
    for (let col = 0; col < 44; col++) {
      crtGridCtx.fillRect(col * CRT_PITCH + 1.3, row * CRT_PITCH + 1.3, 9.8, 9.8);
    }
  }

  function drawSprite(sprite: string[], x: number, y: number, color: string) {
    crtCtx.fillStyle = color;
    sprite.forEach((line, rIdx) => {
      [...line].forEach((ch, cIdx) => {
        if (ch === 'X') {
          crtCtx.fillRect(Math.round(x) + cIdx, Math.round(y) + rIdx, 1, 1);
        }
      });
    });
  }

  const HEART_SPRITE = [
    '.XXX...XXX.',
    'XXXXX.XXXXX',
    'XXXXXXXXXXX',
    'XXXXXXXXXXX',
    'XXXXXXXXXXX',
    '.XXXXXXXXX.',
    '..XXXXXXX..',
    '...XXXXX...',
    '....XXX....',
    '.....X.....',
  ];
  const STAR_SPRITE = [
    '.....X.....',
    '....XXX....',
    '....XXX....',
    '...XXXXX...',
    '.XXXXXXXXX.',
    'XXXXXXXXXXX',
    '.XXXXXXXXX.',
    '...XXXXX...',
    '....XXX....',
    '....XXX....',
    '.....X.....',
  ];
  const HAPPY_EYE_SPRITE = [
    '..XXXXX..',
    '.XXXXXXX.',
    'XXXXXXXXX',
    'XXX...XXX',
    'XX.....XX',
  ];

  function updateCrtPixels() {
    crtCtx.clearRect(0, 0, 44, 42);
    const elapsed = state.seconds - state.pressedAt;
    const pIdx = PROVIDERS.indexOf(state.current.provider);
    const bounce = smoothstep(elapsed / 0.16) * (1 - smoothstep((elapsed - 1.1) / 0.24));
    const gx = Math.round(
      state.gaze ? state.gaze.x * 4 : 2.35 * sin(phase * 2 + 0.4) + cos(phase * 4 + 0.3),
    );
    const gy = Math.round(
      (state.gaze ? state.gaze.y * 3 : 1.65 * sin(3 * phase - 0.18)) - 1.4 * bounce + 2,
    );
    const blink = pow(max(0, cos(phase * 3 + 2.6)), 138);
    const blush = '#ff8369';
    const glow = '#dfbaff';

    for (const side of [-1, 1]) {
      const ex = 22 + 10 * side + gx;
      const ey = 18 + gy;
      if (
        state.seconds - state.partyAt < 1.6 ||
        (state.seconds - state.smileAt >= 1.1 && elapsed > 0.28 && elapsed < 1.53 && pIdx === 2)
      ) {
        drawSprite(HEART_SPRITE, ex - 5, ey - 5, blush);
      } else if (
        state.seconds - state.smileAt < 1.1 ||
        (elapsed > 0.28 && elapsed < 1.43 && pIdx === 1)
      ) {
        drawSprite(HAPPY_EYE_SPRITE, ex - 4, ey - 2, glow);
      } else if (elapsed > 0.28 && elapsed < 1.34 && pIdx === 0 && side === 1) {
        drawSprite(STAR_SPRITE, ex - 5, ey - 5, '#ffb384');
      } else {
        const halfH = Math.round(5 - 4 * blink);
        crtCtx.fillStyle = glow;
        crtCtx.fillRect(ex - 3, ey - halfH, 6, 2 * halfH);
        crtCtx.fillRect(ex - 2, ey - halfH - 1, 4, 2 * halfH + 2);
      }
      drawSprite(['XXXXXX', 'XXXXXX'], ex - 3 + side * 2, 25 + gy, blush);
    }

    drawSprite(
      bounce > 0.6
        ? ['XX.....XX', 'XX.....XX', '.XXXXXXX.', '..XXXXX..']
        : ['XX....XX', '.XXXXXX.'],
      18 + gx,
      25 + gy,
      glow,
    );

    if (elapsed > 1.38 && elapsed < 2.32) {
      const t = (elapsed - 1.38) / 0.94;
      for (const side of [-1, 1]) {
        const sx = 22 + side * (14 + t * 5);
        const sy = 29 + 7 * t + side;
        drawSprite(
          t > 0.75 ? ['X'] : ['.X.', 'XXX', '.X.'],
          sx,
          sy,
          pIdx === 2 ? blush : glow,
        );
      }
    }

    const partyElapsed = state.seconds - state.partyAt;
    if (partyElapsed < 1.6) {
      for (let i = 0; i < 32; i++) {
        crtCtx.fillStyle = i % 2 ? blush : '#ffef75';
        crtCtx.fillRect((i * 17) % 44, Math.floor((i * 7 + partyElapsed * 27) % 42), 1, 2);
      }
    }

    if (bounce > 0.15) {
      for (const side of [-1, 1]) {
        drawSprite(['..X..', '..X..', 'XXXXX', '..X..', '..X..'], 20 + side * 15, 7 + side - 2 * bounce, '#ffdf95');
      }
    }
  }

  function drawScreen(w: number, h: number) {
    const cx = w / 2;
    const cy = h / 2;
    drawRecessedSlot(19, 19, w - 38, h - 38, 72);
    roundRect(
      27,
      27,
      w - 54,
      h - 54,
      64,
      linGrad(0, 30, w, h, '#414146', '#171719', '#09090b', '#29292b'),
    );
    roundRect(
      38,
      38,
      w - 76,
      h - 76,
      55,
      radGrad(cx, cy, 350, '#211a2d', '#17141e', '#0c0c10', '#030305'),
    );
    updateCrtPixels();
    const pixels = crtCtx.getImageData(0, 0, 44, 42).data;
    const ox = cx - 21.5 * CRT_PITCH;
    const oy = cy - 20.5 * CRT_PITCH;

    push(0, 0);
    roundRect(38, 38, w - 76, h - 76, 55, null);
    ctx.clip();
    ctx.drawImage(crtGrid, ox - CRT_PITCH / 2, oy - CRT_PITCH / 2);

    for (const pass of [0, 1]) {
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = pass ? 0.59 : 0.32;
      ctx.filter = pass ? 'blur(19px)' : 'blur(5px)';
      ctx.drawImage(crtBuffer, ox - CRT_PITCH / 2, oy - CRT_PITCH / 2, 44 * CRT_PITCH, 42 * CRT_PITCH);
    }
    ctx.filter = 'none';
    ctx.globalAlpha = 1;

    for (let row = 0; row < 42; row++) {
      for (let col = 0; col < 44; col++) {
        const idx = (col + row * 44) * 4;
        if (pixels[idx + 3]) {
          roundRect(
            ox + col * CRT_PITCH - 5.3,
            oy + row * CRT_PITCH - 5.3,
            10.6,
            10.6,
            2.1,
            `rgb(${pixels[idx]},${pixels[idx + 1]},${pixels[idx + 2]})`,
          );
        }
      }
    }

    ctx.fillStyle = linGrad(
      0,
      0,
      155,
      500,
      '#ffffff28',
      [0.25, '#ffffff11'],
      [0.38, '#ffffff08'],
      [0.381, '#ffffff01'],
      '#ffffff00',
    );
    ctx.fillRect(0, 0, w, h);
    roundRect(
      40,
      40,
      w - 80,
      h - 80,
      55,
      null,
      linGrad(0, 0, 94, h, '#ffffff63', '#ffffff05', '#ffffff00', '#ffffff1d'),
      4,
    );
    pop();

    for (const sx of [36, w - 36]) {
      for (const sy of [36, h - 36]) {
        ellipse(sx, sy + 1, 7, 7, '#ffffff22');
        ellipse(sx, sy, 7, 7, '#111114');
        ellipse(sx, sy, 4, 4, '#37363b');
      }
    }
  }

  function drawDial(cx: number, cy: number, radius: number, angle: number) {
    push(cx, cy);
    for (let i = 0; i < 31; i++) {
      const a = -2.4 + i * 0.16;
      const major = i % 5 === 0;
      push(0, 0, a);
      roundRect(
        major ? -2.8 : -1.6,
        -radius - 29,
        major ? 5.6 : 3.2,
        major ? 17 : 10,
        2,
        (state.dialing || state.dialFocus) && a <= angle + 0.001 ? '#fff6ca' : '#411c12',
      );
      pop();
    }
    shadow(6, 16, 19, '#531c0bc4');
    ellipse(0, 6, radius + 3, radius + 3, '#1d1919');
    shadow();
    ellipse(0, 7, radius, radius, linGrad(-radius, 0, radius, 0, '#171619', '#47444a', '#17161a', '#0b0a0c'));
    for (let i = 0; i < 92; i++) {
      const a = (i / 92) * TAU + angle;
      push(radius * 0.965 * cos(a), radius * 0.965 * sin(a) + 7, a);
      roundRect(-5, -1.7, 9, 3.8, 1, '#07070a');
      pop();
    }
    ellipse(0, 0, radius, radius, linGrad(-radius, -radius, radius, radius, '#787779', '#363537', '#131214', '#2a292c'));
    ellipse(0, 0, radius - 4, radius - 4, linGrad(-radius, -radius, radius, radius, '#656569', '#343438', '#18181b'));
    const conic = ctx.createConicGradient(0.2 + angle * 0.25, 0, 0);
    applyStops(conic, [
      '#eceaff03',
      '#ffffff13',
      '#0e0e0f15',
      '#18161c08',
      '#ffffff12',
      '#05050817',
      '#eceaff03',
    ]);
    ellipse(0, 0, radius - 4, radius - 4, conic);
    for (let i = 0; i < 27; i++) {
      ellipse(0, 0, radius - 7 - i * 2.7, radius - 7 - i * 2.7, null, '#0000002a', 1);
    }
    if (state.dialing || state.dialFocus) {
      drawText(`${Math.round(state.level * 100)}%`, 0, 10, 28, 620, '#fff8df');
    }
    push(0, 0, angle);
    roundRect(-6, -radius + 6, 12, 38, 5, '#131214');
    roundRect(-4, -radius + 8, 8, 33, 3, '#fff8df');
    pop();
    pop();
  }

  // Pre-rendered 7x7 circular speaker grille
  const grilleCanvas = document.createElement('canvas');
  grilleCanvas.width = 284;
  grilleCanvas.height = 266;
  const grCtx = grilleCanvas.getContext('2d')!;
  const speakerHoles: Array<{ x: number; y: number; phase: number; row: number }> = [];
  for (let row = -7; row <= 7; row++) {
    for (let col = -7; col <= 7; col++) {
      const hx = col + (row % 2) * 0.5;
      if (Math.hypot(hx, row * 0.916) > 7.1) continue;
      const px = hx * 17.8;
      const py = row * 16.3;
      speakerHoles.push({ x: px, y: py, phase: hx, row: abs(row) });
      const layers: Array<[number, number, number, string]> = [
        [1.6, 6.45, 6.45, '#ffa873'],
        [0, 6.5, 6.5, '#8a280e'],
        [0.5, 5.9, 5.5, '#2b1511'],
      ];
      for (const [dy, rx, ry, color] of layers) {
        grCtx.beginPath();
        grCtx.ellipse(grilleCanvas.width / 2 + px, grilleCanvas.height / 2 + py + dy, rx, ry, 0, 0, TAU);
        grCtx.fillStyle = color;
        grCtx.fill();
      }
    }
  }

  function drawSpeaker(w: number, h: number) {
    const cx = w / 2;
    drawLabel(MACHINE_COPY.voice, 38, 69, INK, 38, 237);
    drawLed(w - 52, 55, Number(state.level > 0), '#f7ff92');
    const pulse = pow(sin((state.seconds / 3) * Math.PI), 2);
    ctx.drawImage(grilleCanvas, cx - grilleCanvas.width / 2, 223 - grilleCanvas.height / 2);
    const amp = 6 * state.level * (0.6 + 0.86 * pulse);
    for (const hole of speakerHoles) {
      const height = amp * abs(sin(phase * 9 + hole.phase * 0.63) + 0.7 * cos(phase * 6 - hole.phase * 1.1));
      if (hole.row < height) {
        ctx.globalAlpha = clamp01(height - hole.row);
        ellipse(cx + hole.x, 223 + hole.y, 5, 5, '#fff4bf');
        glowBlob(cx + hole.x, 223 + hole.y, 18, 18, '#ffe67f9c');
      }
    }
    ctx.globalAlpha = 1;
    drawDial(cx, 486, 91, 4.8 * state.level - 2.4);
    drawLabel('-', 64, h - 32, INK, 34);
    drawLabel('+', w - 88, h - 32, INK, 34);
  }

  function drawReceipt(x: number, y: number, w: number, h: number) {
    const offset = paperOffset(state);
    const stretch = state.pull === null ? 0 : 13 * Math.tanh(offset);
    push(x, y);
    const paperH = h + stretch;
    shadow(6, 13 + abs(stretch) * 0.45, 16, '#37205190');
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    for (let i = 0; i <= 74; i++) {
      ctx.lineTo(w - (w * i) / 74, paperH - (i % 2) * 6);
    }
    ctx.closePath();
    fillStroke(
      linGrad(
        0,
        0,
        0,
        paperH,
        '#99938e',
        [0.055, '#d1cdc2'],
        [0.22, '#fffefa'],
        [0.83, '#fffdf4'],
        '#e9e5d8',
      ),
    );
    shadow();
    ctx.clip();

    for (let r = -2; r < 12; r++) {
      for (const px of [15, w - 15]) {
        ellipse(px, 18 + r * 27 + ((offset * 70) % 27), 4.6, 4.6, '#b7a3d8');
      }
    }

    push(40, 13);
    ctx.beginPath();
    ctx.rect(0, 0, w - 80, paperH - 32);
    ctx.clip();

    const baseIdx = Math.round(offset);
    for (let i = -1; i <= 3; i++) {
      const idx = (((i - baseIdx) % 3) + 3) % 3;
      const task = state.tasks[idx];
      if (!task) continue;
      push(0, 5 + (i + offset - baseIdx) * 70);
      ctx.strokeStyle = '#90908a';
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(0, 64);
      ctx.lineTo(w - 80, 64);
      ctx.stroke();
      ctx.setLineDash([]);
      drawProviderMark(task.provider, 4, 11, 36);
      drawText(task.task, 63, 40, state.tasks.length && currentLayoutHasHeader ? 32 : 38, 560, INK, -0.034, 'left', w - 212);

      push(w - 107, 29);
      const anim = smoothstep((state.seconds - task.changedAt) / 0.16);
      const checkProgress = task.checked ? anim : 1 - anim;
      roundRect(-16, -16, 32, 32, 6, task.checked ? '#99ddb12e' : '#ffffff75', '#1a3028', 3);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, -1);
      ctx.lineTo(-8 + 7 * min(1, checkProgress * 2), -1 + 8 * min(1, checkProgress * 2));
      if (checkProgress > 0.5) {
        ctx.lineTo(-1 + (checkProgress - 0.5) * 24, 7 - (checkProgress - 0.5) * 30);
      }
      if (checkProgress > 0) fillStroke(null, '#1a3028', 4);
      pop();
      pop();
    }
    pop();

    ctx.fillStyle = linGrad(0, 0, 0, 35, '#180f2b48', '#241b3000');
    ctx.fillRect(0, 0, w, 35);
    pop();
  }

  let currentLayoutHasHeader = true;

  function drawPrinter(w: number) {
    drawLabel(MACHINE_COPY.tasks, 42, 65, INK, currentLayoutHasHeader ? 38 : 45, w - 221);
    for (let i = 0; i < 10; i++) {
      roundRect(w - 161 + 13 * i, 41, 6, 27, 3, '#f1dfff');
      roundRect(w - 161 + 13 * i, 39, 6, 27, 3, '#604d76');
    }
    drawRecessedSlot(39, 94, w - 78, 35, 17);
    roundRect(50, 102, w - 100, 18, 9, '#08070a');
    drawReceipt(72, 111, w - 144, 252);
  }

  function drawSocket(x: number, y: number) {
    push(x, y);
    ellipse(0, 4, 43, 43, '#ffffffbd');
    ellipse(0, 0, 43, 43, '#676462');
    ellipse(0, 0, 40, 40, linGrad(-20, -40, 20, 40, '#292626', '#c6c6bf', '#66635e', '#d6d3ce'));
    ellipse(0, 0, 36, 36, '#302e2f');
    ellipse(0, 0, 33, 33, linGrad(-21, -33, 22, 32, '#bcbab2', '#fcfcfc', '#8d8786', '#353438', '#e2dfd8'));
    ellipse(0, 0, 28, 28, '#181717');
    pop();
  }

  function drawPlugCap(x: number, y: number, colors: string[]) {
    push(x, y);
    shadow(2, 7, 10, '#00000073');
    ellipse(0, 0, 25, 25, colors[2]);
    shadow();
    ellipse(0, -5, 25, 25, linGrad(-16, -23, 18, 20, ...colors));
    ellipse(0, -5, 21, 21, null, '#160f2826', 3);
    ellipse(0, -5, 18, 18, linGrad(0, -24, 0, 10, ...colors));
    pop();
  }

  function drawConnectorBoot(pts: Array<[number, number]>, isBottom: boolean, colors: string[]) {
    const p0 = pts[isBottom ? 100 : 0];
    const p1 = pts[isBottom ? 90 : 10];
    if (!p0 || !p1) return;
    const [x0, y0] = p0;
    const [x1, y1] = p1;
    push(x0, y0, Math.atan2(y1 - y0, x1 - x0));
    const len = Math.hypot(x1 - x0, y1 - y0) + 5;
    const sleeveGrad = linGrad(0, -21, 0, 21, colors[2], colors[1], colors[0], colors[1], colors[2]);
    roundRect(-15, -21, len + 15, 42, [18, 6, 6, 18], sleeveGrad);
    roundRect(
      -12,
      -19,
      len + 12,
      38,
      [16, 6, 6, 16],
      linGrad(0, -19, 0, 18, '#00000020', '#ffffff3b', '#ffffff00', '#150d2419'),
    );
    for (let i = 0; i < 3; i++) {
      const rx = len - 5 - i * 7;
      roundRect(rx, -20, 3, 40, 1.5, '#20102251');
      roundRect(rx - 1.8, -19, 1.8, 38, 1, '#ffffff3c');
    }
    pop();
  }

  function drawCable(cable: Cable, colors: string[], idx: number) {
    const elapsed = providerElapsed(cable.top);
    const sway = idx === 0 ? 20 : idx === 1 ? -10 : 10;
    const sag = sin(phase * 3 + idx) * 6 + keyTravel(cable.top) * 11;
    const [tx, ty] = cableEndpoint(state, cable, 'top');
    const [bx, by] = cableEndpoint(state, cable, 'bottom');
    const isDragging = state.drag?.cable === cable;
    const hoverAmt = isDragging ? 1 : hoverMap.get(cable) ?? 0;
    const pts = cable.path;
    const arch = 35 * (1 - smoothstep(abs(bx - tx) / 125));

    for (let i = 0; i <= 100; i++) {
      const t = i / 100;
      const px = tx + (0.56 * smoothstep(t) + 0.44 * t) * (bx - tx) + sway * sin(t * TAU) * 0.2 + arch * sin(t * Math.PI);
      const py = ty - 10 - 31 * sin(Math.PI * t * 2) + t * (by - ty) + sin(Math.PI * t) * (sway + sag - (isDragging ? 9 : 0));
      if (pts[i]) {
        pts[i][0] = px;
        pts[i][1] = py;
      } else {
        pts.push([px, py]);
      }
    }

    drawPlugCap(tx, ty, colors);
    drawPlugCap(bx, by, colors);

    const strokeSegment = (
      from: number,
      to: number,
      width: number,
      color: string,
      ox = 0,
      oy = 0,
    ) => {
      ctx.beginPath();
      for (let i = from; i <= to; i++) {
        const pt = pts[i];
        if (!pt) continue;
        ctx.lineTo(pt[0] + ox, pt[1] + oy);
      }
      ctx.lineCap = 'round';
      fillStroke(null, color, width);
    };

    shadow(7, isDragging ? 23 : 15, isDragging ? 20 : 14, '#120e2199');
    strokeSegment(0, 100, 34, colors[2]);
    shadow();
    strokeSegment(0, 100, 30, colors[1], -1, -2);
    strokeSegment(0, 100, 23, colors[0], -2, -4);
    strokeSegment(0, 100, 15, '#ffffff23', -3, -6);
    strokeSegment(0, 100, 6, '#ffffff2e', -4, -9);

    if (hoverAmt > 0) {
      ctx.globalAlpha = hoverAmt;
      strokeSegment(0, 100, 29, '#ffffff21', -1, -2);
      strokeSegment(0, 100, 5, '#ffffff4d', -4, -9);
      ctx.globalAlpha = 1;
    }

    drawConnectorBoot(pts, false, colors);
    drawConnectorBoot(pts, true, colors);

    if (elapsed < 1.6) {
      const t = smoothstep((elapsed - 0.05) / 1.45);
      const center = Math.round(10 + t * 80);
      const pt = pts[center];
      if (!pt) return;
      ctx.globalAlpha = pow(sin(Math.PI * t), 0.5);
      glowBlob(pt[0], pt[1], 52, 52, '#ffffd8ce');
      strokeSegment(max(0, center - 2), min(100, center + 2), 14, '#fffddd', -2, -3);
      ctx.globalAlpha = 1;
    }
  }

  function drawPatchbay(w: number) {
    drawLabel(MACHINE_COPY.channels, 40, 59, INK, currentLayoutHasHeader ? 38 : 44, 445);
    const cableColors = [
      ['#ff8450', '#ff5726', '#9f310d'],
      ['#49484c', '#2d2c32', '#111015'],
      ['#c7a8ff', '#a785e9', '#5c4291'],
    ];
    const drag = state.drag;
    for (const [col, colors] of cableColors.entries()) {
      const [sx] = socketCoords('top', col);
      for (const row of ['top', 'bottom'] as const) {
        const [, sy] = socketCoords(row, col);
        drawSocket(sx, sy);
        if (drag && drag.row === row && drag.target === col) {
          ellipse(sx, sy, 48, 48, null, '#44333788', 8);
          ellipse(sx, sy, 48, 48, null, '#c4ff7b', 5);
        } else {
          const connected = state.cables.find((c) => c[row] === col);
          const hAmt = connected ? hoverMap.get(connected) : undefined;
          if (hAmt) {
            ctx.globalAlpha = hAmt;
            ellipse(sx, sy, 39, 39, null, '#fff4d8c9', 5);
            ctx.globalAlpha = 1;
          }
        }
      }
      const ch = AGENT_CHANNELS[col];
      if (ch) {
        drawText(ch.name, sx, 382, currentLayoutHasHeader ? 28 : 34, 620, INK);
      }
      drawLed(
        w - 121 + col * 34,
        49,
        Number(PROVIDERS[col] === state.current.provider),
        col === 1 ? '#ffedbb' : colors[0],
      );
    }

    const drawOrder = [...CABLE_DRAW_ORDER];
    if (drag) {
      drawOrder.sort(
        (a, b) => Number(state.cables[a] === drag.cable) - Number(state.cables[b] === drag.cable),
      );
    }
    for (const idx of drawOrder) {
      const cable = state.cables[idx];
      const colors = cableColors[idx];
      if (cable && colors) drawCable(cable, colors, idx);
    }
  }

  function drawFlipHalf(digit: string, cx: number, cy: number, top: boolean, scaleY = 1) {
    push(cx, cy, 0, 1, scaleY);
    const y = top ? -85 : 2;
    roundRect(
      -53,
      y,
      106,
      83,
      10,
      top ? linGrad(0, -82, 0, 0, '#504f50', '#2e2e30') : linGrad(0, 0, 0, 80, '#252526', '#39393c'),
      '#ffffff16',
      1.3,
    );
    ctx.clip();
    drawText(digit, -3, 50, 139, 590, '#f7f5eb', -0.04);
    if (scaleY < 1) {
      ctx.globalAlpha = 1 - scaleY;
      roundRect(-53, y, 106, 83, 10, '#111115');
    }
    pop();
  }

  function drawFlipDigit(cx: number, cy: number, prev: string, next: string, progress: number) {
    roundRect(cx - 56, cy - 89, 112, 178, 11, '#09090b');
    drawFlipHalf(next, cx, cy, true);
    drawFlipHalf(progress === 1 ? next : prev, cx, cy, false);
    if (progress < 0.5) {
      drawFlipHalf(prev, cx, cy, true, 1 - progress * 2);
    } else if (progress < 1) {
      drawFlipHalf(next, cx, cy, false, (progress - 0.5) * 2);
    }
    roundRect(cx - 52, cy - 2, 104, 4, 0, '#0a0a0c');
  }

  function drawClock(w: number, h: number) {
    const wide = w > 600;
    drawLabel(MACHINE_COPY.routines, 39, wide ? 95 : 64, '#f4f3ea', wide ? 52 : 38, wide ? 270 : 359);
    const fmt = (m: number) =>
      String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0');
    const prevStr = fmt(state.before);
    const nextStr = fmt(state.minutes);
    const flipElapsed = state.seconds - state.flipAt;

    push(wide ? 372 : w - 80, wide ? 78 : 50, 0, wide ? 1.1 : 1);
    drawRecessedSlot(-43, -22, 86, 44, 22);
    const sw = routineSwitchPos(state);
    roundRect(-38, -17, 76, 34, 17, sw > 0.5 ? linGrad(0, -17, 0, 17, '#bb4116', '#ff8349') : '#28272a');
    const thumbX = 40 * sw - 20;
    const swHover = hoverMap.get('routine') ?? 0;
    const r = 16 + swHover;
    shadow(1, 3 + swHover, 5 + swHover, '#160d0cc9');
    ellipse(thumbX, 0, r, r, linGrad(thumbX - 6, -16, thumbX + 5, 16, '#fffdf1', '#bcb9b3'));
    shadow();
    if (swHover) {
      ctx.globalAlpha = swHover;
      ellipse(thumbX, 0, r, r, '#ffffff42', '#fffdf1b0', 1.5);
    }
    pop();

    push(wide ? 430 : 0, wide ? -45 : 0);
    drawRecessedSlot(27, 98, 517, 210, 25);
    if (!state.routine && !state.adjusting) {
      ctx.globalAlpha = 0.5;
    }
    const center = 285.5;
    for (const dy of [-1, 1]) {
      ellipse(center, 203 + 26 * dy, 8, 8, state.routine && sin(6 * phase) > 0.1 ? '#ff763c' : '#784132');
    }
    const digitOffsets = [-188, -73, 73, 188];
    for (const [idx, ox] of digitOffsets.entries()) {
      const dx = center + ox;
      const p = smoothstep((flipElapsed - 0.023 * (3 - idx)) / 0.21);
      drawFlipDigit(
        dx,
        203,
        prevStr.charAt(idx),
        nextStr.charAt(idx),
        prevStr[idx] === nextStr[idx] ? 1 : p,
      );
      const unit: 'hour' | 'minute' = idx < 2 ? 'hour' : 'minute';
      const highlight = state.adjusting === unit ? 1 : hoverMap.get(unit);
      if (highlight) {
        push(dx, 203);
        ctx.globalAlpha *= highlight;
        roundRect(-53, -85, 106, 83, 10, linGrad(0, -85, 0, 0, '#ffffff24', '#ffffff0d'), '#ffffff36', 1.5);
        roundRect(-53, 2, 106, 83, 10, linGrad(0, 0, 0, 85, '#ffffff09', '#ffffff18'), '#ffffff21', 1.5);
        pop();
      }
    }
    pop();

    drawLabel(MACHINE_COPY.morning, 42, wide ? 183 : h - 31, '#eceae5', wide ? 40 : 30, wide ? 345 : 303);
    drawText(
      state.routine ? MACHINE_COPY.daily : MACHINE_COPY.paused,
      wide ? 42 : w - 41,
      wide ? 238 : h - 31,
      wide ? 32 : 25,
      550,
      '#c0bdba',
      0,
      wide ? 'left' : 'right',
      wide ? 345 : 169,
    );
  }

  return (layout: MachineLayout, playing: boolean) => {
    updateHoverFade(playing);
    currentLayoutHasHeader = layout.header !== null;
    ctx.setTransform(canvas.width / layout.width, 0, 0, canvas.height / layout.height, 0, 0);
    phase = (state.seconds * TAU) / 9;
    ctx.fillStyle = '#151416';
    ctx.fillRect(0, 0, layout.width, layout.height);

    if (layout.header) {
      drawModuleShell(layout.header, 868, 296, CREAM_PALETTE, drawHeader);
    }
    drawModuleShell(layout.keys, 868, 332, CREAM_PALETTE, drawKeys);
    drawModuleShell(layout.screen, 638, 634, GRAPHITE_PALETTE, drawScreen);
    drawModuleShell(layout.speaker, 362, 634, CORAL_PALETTE, drawSpeaker);
    drawModuleShell(layout.printer, 660, 414, LAVENDER_PALETTE, drawPrinter);
    drawModuleShell(layout.patch, 637, 414, CREAM_PALETTE, drawPatchbay);
    drawModuleShell(layout.clock, layout.clock.width, layout.clock.height, GRAPHITE_PALETTE, drawClock);

    // Subtle analog film grain across the console
    if (grainPattern) {
      push(0, 0);
      ctx.globalAlpha = 0.048;
      ctx.fillStyle = grainPattern;
      ctx.fillRect(0, 0, layout.width, layout.height);
      pop();
    }
  };
}
