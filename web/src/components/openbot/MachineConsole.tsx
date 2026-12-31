'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { mountPricingGlass } from './glassLensEngine';
import {
  CABLE_DRAW_ORDER,
  DESKTOP_LAYOUT,
  MOBILE_LAYOUT,
  PROVIDERS,
  cableEndpoint,
  createMachinePainter,
  paperOffset,
  resolveConnection,
  routineSwitchPos,
  socketCoords,
  timePart,
  type Cable,
  type MachineLayout,
  type MachineState,
  type ProviderKey,
  type Rect,
  type TaskItem,
} from './machinePainter';

function hitboxStyle(
  layout: MachineLayout,
  box: Rect,
  nx = 0,
  ny = 0,
  nw = 1,
  nh = 1,
): React.CSSProperties {
  return {
    left: `${((box.x + nx * box.width) / layout.width) * 100}%`,
    top: `${((box.y + ny * box.height) / layout.height) * 100}%`,
    width: `${((nw * box.width) / layout.width) * 100}%`,
    height: `${((nh * box.height) / layout.height) * 100}%`,
  };
}

function localPoint(
  e: { clientX: number; clientY: number },
  el: HTMLElement,
  w: number,
  h: number,
): [number, number] {
  const r = el.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h];
}

function dist(a: [number, number], b: [number, number]) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function hitTestCable(state: MachineState, pt: [number, number], isTouch: boolean): Cable | null {
  const threshold = isTouch ? 46 : 30;
  let best: Cable | null = null;
  let bestDist = threshold;
  for (const idx of [...CABLE_DRAW_ORDER].reverse()) {
    const cable = state.cables[idx];
    if (!cable) continue;
    for (let i = 0; i < cable.path.length; i += 4) {
      const d = dist(pt, cable.path[i]);
      if (d < bestDist) {
        bestDist = d;
        best = cable;
      }
    }
    for (const row of ['top', 'bottom'] as const) {
      const d = dist(pt, cableEndpoint(state, cable, row));
      if (d < bestDist) {
        bestDist = d;
        best = cable;
      }
    }
  }
  return best;
}

function createInitialState(): MachineState {
  const cables: Cable[] = PROVIDERS.map((_, i) => ({
    top: i,
    bottom: (i + 1) % 3,
    path: [],
    settling: null,
  }));
  const tasks: TaskItem[] = [...PROVIDERS]
    .reverse()
    .map((p) => {
      const cable = cables.find((c) => PROVIDERS[c.top] === p)!;
      const resolved = resolveConnection(cable);
      return { ...resolved, checked: true, changedAt: -1 };
    });
  const current = resolveConnection(cables[0]);
  return {
    seconds: 0,
    level: 0.61,
    cables,
    drag: null,
    hover: null,
    dialing: false,
    dialFocus: false,
    held: null,
    keyAt: -0.33,
    gaze: null,
    pressedAt: -0.33,
    smileAt: -10,
    partyAt: -10,
    tasks,
    pull: null,
    feed: 0,
    feedAt: -1,
    printAt: 0.77,
    routine: true,
    switchedAt: -1,
    switchFrom: 1,
    switchDrag: null,
    minutes: 478,
    before: 478,
    flipAt: -1,
    advanceAt: 2.12,
    adjusting: null,
    current,
  };
}

interface DragSession {
  id: number;
  el: HTMLElement;
  start: [number, number];
  move: (e: PointerEvent, dragged: boolean) => void;
  end: (cancelled: boolean, dragged: boolean) => void;
  dragged: boolean;
}

export function OpenBotMachineConsole() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<MachineState>(createInitialState());
  const hoverMapRef = useRef<Map<Cable | 'routine' | 'hour' | 'minute', number>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const painterRef = useRef<((layout: MachineLayout, playing: boolean) => void) | null>(null);
  const rafRef = useRef<number>(0);
  const nextAutoCycleRef = useRef<number>(2.67);
  const lastClickMsRef = useRef<number>(-1);
  const inViewRef = useRef<boolean>(false);

  const [layout, setLayout] = useState<MachineLayout>(DESKTOP_LAYOUT);
  const layoutRef = useRef<MachineLayout>(DESKTOP_LAYOUT);
  const [playing, setPlaying] = useState<boolean>(true);
  const playingRef = useRef<boolean>(true);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const soundOnRef = useRef<boolean>(true);

  const [currentInfo, setCurrentInfo] = useState(() => stateRef.current.current);
  const [tasksSnapshot, setTasksSnapshot] = useState(() => stateRef.current.tasks);
  const [minutesSnapshot, setMinutesSnapshot] = useState(() => stateRef.current.minutes);
  const [routineSnapshot, setRoutineSnapshot] = useState(() => stateRef.current.routine);
  const [dialValue, setDialValue] = useState<number>(61);
  const [cableSlots, setCableSlots] = useState<Array<{ top: number; bottom: number }>>(() =>
    stateRef.current.cables.map((c) => ({ top: c.top, bottom: c.bottom })),
  );

  const syncAllReactState = useCallback(() => {
    const s = stateRef.current;
    setCurrentInfo({ ...s.current });
    setTasksSnapshot(s.tasks.map((t) => ({ ...t })));
    setMinutesSnapshot(s.minutes);
    setRoutineSnapshot(s.routine);
    setDialValue(Math.round(s.level * 100));
    setCableSlots(s.cables.map((c) => ({ top: c.top, bottom: c.bottom })));
  }, []);

  const requestDraw = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      painterRef.current?.(layoutRef.current, playingRef.current);
    });
  }, []);

  const playClickSound = useCallback((freq: number) => {
    if (!soundOnRef.current || typeof window === 'undefined' || !window.AudioContext) return;
    try {
      audioCtxRef.current ??= new window.AudioContext();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(70, t + 0.041);
      gain.gain.setValueAtTime(0.055, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    } catch {
      soundOnRef.current = false;
      setSoundOn(false);
    }
  }, []);

  const deferAutoCycle = useCallback(() => {
    nextAutoCycleRef.current = stateRef.current.seconds + 9;
  }, []);

  const rollPaper = useCallback(
    (delta: number) => {
      const s = stateRef.current;
      const prevOffset = paperOffset(s);
      s.pull = null;
      const shift = ((-delta % s.tasks.length) + s.tasks.length) % s.tasks.length;
      s.tasks = [...s.tasks.slice(shift), ...s.tasks.slice(0, shift)];
      s.feedAt = s.seconds;
      s.feed = playingRef.current ? prevOffset - delta : 0;
      setTasksSnapshot(s.tasks.map((t) => ({ ...t })));
      requestDraw();
    },
    [requestDraw],
  );

  const printActiveTask = useCallback(() => {
    const s = stateRef.current;
    s.printAt = Infinity;
    const idx = s.tasks.findIndex((t) => t.agent === s.current.agent);
    if (idx < 0) return;
    const task = s.tasks[idx];
    if (task.checked) {
      task.changedAt = s.seconds + (playingRef.current ? 0.1 : -1);
    }
    rollPaper(idx === 2 ? 1 : -idx);
  }, [rollPaper]);

  const selectProvider = useCallback(
    (provider: ProviderKey, fromCable = false, autoCycle = false) => {
      const s = stateRef.current;
      const cable = s.cables.find((c) => PROVIDERS[c.top] === provider);
      if (!cable) return;
      s.smileAt = -10;
      s.partyAt = -10;
      s.current = resolveConnection(cable);
      setCurrentInfo({ ...s.current });
      s.pressedAt = s.seconds - (playingRef.current ? 0.085 : 2.4);
      s.keyAt = fromCable ? -1 : s.pressedAt;
      s.printAt = s.seconds + 1.02;
      if (!playingRef.current) {
        printActiveTask();
      }
      nextAutoCycleRef.current = s.seconds + (autoCycle ? 3 : 9);
      if (!autoCycle) {
        playClickSound(fromCable ? 480 : 830);
        requestDraw();
      }
    },
    [playClickSound, printActiveTask, requestDraw],
  );

  const startSettle = useCallback((cable: Cable) => {
    const s = stateRef.current;
    cable.settling = playingRef.current
      ? {
          start: s.seconds,
          top: cableEndpoint(s, cable, 'top'),
          bottom: cableEndpoint(s, cable, 'bottom'),
        }
      : null;
  }, []);

  const connectCable = useCallback(
    (cable: Cable, row: 'top' | 'bottom', targetCol: number) => {
      const s = stateRef.current;
      const other = s.cables.find((c) => c[row] === targetCol);
      if (other && other !== cable) {
        startSettle(other);
        other[row] = cable[row];
        cable[row] = targetCol;
        const updated = PROVIDERS.map((p) => {
          const c = s.cables.find((item) => PROVIDERS[item.top] === p)!;
          return resolveConnection(c);
        });
        s.tasks = s.tasks.map((t) => ({
          ...t,
          ...updated.find((u) => u.agent === t.agent)!,
        }));
        setTasksSnapshot(s.tasks.map((t) => ({ ...t })));
        setCableSlots(s.cables.map((c) => ({ top: c.top, bottom: c.bottom })));
        selectProvider(resolveConnection(cable).provider, true);
      }
    },
    [selectProvider, startSettle],
  );

  const cycleCable = useCallback(
    (cableIdx: number, step = 1) => {
      if (dragSessionRef.current) return;
      const s = stateRef.current;
      const cable = s.cables[cableIdx];
      if (!cable) return;
      startSettle(cable);
      connectCable(cable, 'bottom', (cable.bottom + step + 3) % 3);
    },
    [connectCable, startSettle],
  );

  const toggleTask = useCallback(
    (idx: number) => {
      const s = stateRef.current;
      const task = s.tasks[idx];
      if (!task) return;
      s.printAt = Infinity;
      const nextChecked = !task.checked;
      s.tasks[idx] = {
        ...task,
        checked: nextChecked,
        changedAt: s.seconds - Number(!playingRef.current),
      };
      if (nextChecked) {
        s.smileAt = -10;
        s.partyAt = -10;
      } else {
        s.smileAt = s.seconds;
        if (s.tasks.every((t) => t.checked)) {
          s.partyAt = s.seconds;
        }
      }
      playClickSound(nextChecked ? 340 : 1040);
      setTasksSnapshot(s.tasks.map((t) => ({ ...t })));
      deferAutoCycle();
      requestDraw();
    },
    [deferAutoCycle, playClickSound, requestDraw],
  );

  const setLevel = useCallback(
    (rawPercent: number) => {
      const s = stateRef.current;
      const next = Math.max(0, Math.min(100, Math.round(rawPercent))) / 100;
      if (s.level !== next) {
        if (Math.floor(next * 12) !== Math.floor(s.level * 12)) {
          playClickSound(300 + next * 600);
        }
        s.level = next;
        setDialValue(Math.round(next * 100));
        requestDraw();
      }
    },
    [playClickSound, requestDraw],
  );

  const setMinutes = useCallback(
    (nextMinutes: number, immediate = false) => {
      const s = stateRef.current;
      if (nextMinutes !== s.minutes) {
        s.before = s.minutes;
        s.minutes = nextMinutes;
        s.flipAt = s.seconds - (immediate || !playingRef.current ? 1 : 0);
        setMinutesSnapshot(s.minutes);
        requestDraw();
      }
    },
    [requestDraw],
  );

  const setTimeField = useCallback(
    (part: 'hour' | 'minute', rawVal: number, immediate = false) => {
      const s = stateRef.current;
      const mod = part === 'hour' ? 24 : 60;
      const wrapped = ((rawVal % mod) + mod) % mod;
      const delta = wrapped - timePart(s.minutes, part);
      s.advanceAt = Infinity;
      if (delta) {
        setMinutes(s.minutes + delta * (part === 'hour' ? 60 : 1), immediate);
        playClickSound(part === 'hour' ? 420 : 570);
      }
    },
    [playClickSound, setMinutes],
  );

  const setRoutine = useCallback(
    (next: boolean) => {
      const s = stateRef.current;
      s.switchFrom = routineSwitchPos(s);
      s.switchDrag = null;
      s.switchedAt = s.seconds - Number(!playingRef.current);
      if (next !== s.routine) {
        s.routine = next;
        s.advanceAt = Infinity;
        playClickSound(next ? 940 : 280);
        setRoutineSnapshot(next);
      }
      requestDraw();
    },
    [playClickSound, requestDraw],
  );

  const cancelDrag = useCallback(() => {
    const sess = dragSessionRef.current;
    if (!sess) return;
    dragSessionRef.current = null;
    if (sess.el.hasPointerCapture(sess.id)) {
      sess.el.releasePointerCapture(sess.id);
    }
    sess.el.style.cursor = '';
    sess.end(true, sess.dragged);
    deferAutoCycle();
    requestDraw();
  }, [deferAutoCycle, requestDraw]);

  const startDrag = useCallback(
    (
      el: HTMLElement,
      e: React.PointerEvent<HTMLElement>,
      move: (ev: PointerEvent, dragged: boolean) => void,
      end: (cancelled: boolean, dragged: boolean) => void,
    ) => {
      el.setPointerCapture(e.pointerId);
      el.style.cursor = 'grabbing';
      dragSessionRef.current = {
        id: e.pointerId,
        el,
        start: [e.clientX, e.clientY],
        move,
        end,
        dragged: false,
      };
      deferAutoCycle();
    },
    [deferAutoCycle],
  );

  // Global pointer move/up/escape listeners for active drag sessions
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const sess = dragSessionRef.current;
      if (!sess || e.pointerId !== sess.id) return;
      if (dist(sess.start, [e.clientX, e.clientY]) >= 4) {
        sess.dragged = true;
      }
      sess.move(e, sess.dragged);
    };
    const onUp = (e: PointerEvent) => {
      const sess = dragSessionRef.current;
      if (!sess || e.pointerId !== sess.id) return;
      if (dist(sess.start, [e.clientX, e.clientY]) >= 4) {
        sess.dragged = true;
      }
      sess.move(e, sess.dragged);
      dragSessionRef.current = null;
      if (sess.el.hasPointerCapture(sess.id)) {
        sess.el.releasePointerCapture(sess.id);
      }
      sess.el.style.cursor = '';
      sess.end(false, sess.dragged);
      deferAutoCycle();
      requestDraw();
    };
    const onCancel = (e: PointerEvent) => {
      const sess = dragSessionRef.current;
      if (!sess || e.pointerId !== sess.id) return;
      cancelDrag();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancelDrag();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('keydown', onKey);
    };
  }, [cancelDrag, deferAutoCycle, requestDraw]);

  // Main animation loop, ResizeObserver, IntersectionObserver, and reduced-motion handling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ensurePainter = () => {
      if (!painterRef.current) {
        painterRef.current = createMachinePainter(canvas, stateRef.current, hoverMapRef.current);
      }
      return painterRef.current;
    };

    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    let loopRaf = 0;
    let lastTimestamp = 0;

    const scheduleLoop = () => {
      cancelAnimationFrame(loopRaf);
      lastTimestamp = 0;
      if (inViewRef.current && !document.hidden) {
        ensurePainter();
        loopRaf = requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      loopRaf = 0;
      if (!inViewRef.current || document.hidden || !painterRef.current) return;
      if (!playingRef.current) {
        requestDraw();
        return;
      }
      const s = stateRef.current;
      if (!lastTimestamp || dragSessionRef.current !== null || rafRef.current || now - lastTimestamp >= 32) {
        s.seconds += lastTimestamp ? Math.min(0.1, (now - lastTimestamp) / 1000) : 0;
        lastTimestamp = now;

        if (!dragSessionRef.current && s.seconds >= s.printAt && s.pull === null) {
          printActiveTask();
        }
        if (s.seconds >= s.advanceAt) {
          setMinutes(s.minutes === 480 ? 478 : s.minutes + 1);
          s.advanceAt = s.seconds + 3;
        }
        if (s.seconds >= nextAutoCycleRef.current && !dragSessionRef.current && !s.held) {
          const idx = PROVIDERS.indexOf(s.current.provider);
          selectProvider(PROVIDERS[(idx + 1) % 3] ?? 'Groq', false, true);
        }
        requestDraw();
      }
      loopRaf = requestAnimationFrame(tick);
    };

    const updateReducedMotion = () => {
      const shouldPlay = !mql.matches;
      playingRef.current = shouldPlay;
      setPlaying(shouldPlay);
      if (!shouldPlay) {
        cancelDrag();
        const s = stateRef.current;
        for (const c of s.cables) c.settling = null;
        s.keyAt = -1;
        s.feed = 0;
        s.flipAt = -1;
        s.switchedAt = -1;
        for (const t of s.tasks) t.changedAt = -1;
      }
      scheduleLoop();
    };

    updateReducedMotion();

    const resize = () => {
      const w = canvas.clientWidth || 1100;
      const nextLayout = w < 690 ? MOBILE_LAYOUT : DESKTOP_LAYOUT;
      if (nextLayout !== layoutRef.current) {
        cancelDrag();
        layoutRef.current = nextLayout;
        setLayout(nextLayout);
      }
      const maxDpr = window.innerWidth < 768 ? 1.5 : 2;
      const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      const cw = Math.min(nextLayout.width, Math.round(w * dpr));
      canvas.width = cw;
      canvas.height = Math.round((cw * nextLayout.height) / nextLayout.width);
      painterRef.current?.(nextLayout, playingRef.current);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    const io = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry?.isIntersecting ?? false;
        scheduleLoop();
      },
      { rootMargin: '400px 0px' }
    );
    io.observe(canvas);

    const onVis = () => scheduleLoop();
    document.addEventListener('visibilitychange', onVis);
    mql.addEventListener('change', updateReducedMotion);

    return () => {
      cancelAnimationFrame(loopRaf);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      mql.removeEventListener('change', updateReducedMotion);
    };
  }, [cancelDrag, printActiveTask, requestDraw, selectProvider, setMinutes]);

  const handleReset = () => {
    cancelDrag();
    const fresh = createInitialState();
    stateRef.current = fresh;
    nextAutoCycleRef.current = 2.67;
    if (canvasRef.current) {
      painterRef.current = createMachinePainter(canvasRef.current, fresh, hoverMapRef.current);
    }
    syncAllReactState();
    playClickSound(640);
    requestDraw();
  };

  const handleScreenClick = () => {
    const now = performance.now();
    const s = stateRef.current;
    if (lastClickMsRef.current >= 0 && now - lastClickMsRef.current < 550) {
      s.partyAt = s.seconds;
    } else {
      s.partyAt = -10;
      s.smileAt = s.seconds;
    }
    lastClickMsRef.current = now;
    deferAutoCycle();
    playClickSound(1300);
    requestDraw();
  };

  const handleDialPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragSessionRef.current || !e.isPrimary || e.button !== 0) return;
    const el = e.currentTarget;
    const s = stateRef.current;
    const [ox, oy] = localPoint(e, el, 260, 260);
    const startPercent = s.level * 100;
    const centerTap = Math.hypot(ox - 130, oy - 130) < 48;
    const bottomButtons = oy > 211 && Math.abs(ox - 130) > 84;
    let prevAngle = Math.atan2(ox - 130, 130 - oy);
    let anglePercent =
      Math.hypot(ox - 130, oy - 130) > 94 && !bottomButtons
        ? Math.max(0, Math.min(100, 50 + (prevAngle * 100) / 4.8))
        : startPercent;
    s.dialing = true;
    startDrag(
      el,
      e,
      (ev, dragged) => {
        if (!dragged) return;
        const [nx, ny] = localPoint(ev, el, 260, 260);
        if (centerTap) {
          setLevel(startPercent + (nx - ox + ny - oy) / 2);
        } else {
          if (Math.hypot(nx - 130, ny - 130) < 24) return;
          const nextAngle = Math.atan2(nx - 130, 130 - ny);
          const diff = nextAngle - prevAngle;
          prevAngle = nextAngle;
          anglePercent = Math.min(
            100,
            Math.max(0, anglePercent + (Math.atan2(Math.sin(diff), Math.cos(diff)) * 100) / 4.8),
          );
          setLevel(anglePercent);
        }
      },
      (cancelled, dragged) => {
        s.dialing = false;
        if (cancelled) {
          setLevel(startPercent);
        } else if (!dragged && !centerTap) {
          setLevel(bottomButtons ? startPercent + (ox < 130 ? -5 : 5) : 50 + (prevAngle * 100) / 4.8);
        }
      },
    );
    requestDraw();
  };

  const handleTaskPointerDown = (rowIdx: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragSessionRef.current || !e.isPrimary || e.button !== 0) return;
    const el = e.currentTarget;
    const s = stateRef.current;
    const rowH = el.getBoundingClientRect().height || 40;
    const basePull = paperOffset(s);
    s.pull = basePull;
    const prevPrintAt = s.printAt;
    s.printAt = Infinity;
    const startY = e.clientY;
    startDrag(
      el,
      e,
      (ev, dragged) => {
        if (!dragged) return;
        const nextPull = basePull + (ev.clientY - startY) / rowH;
        if (Math.round(nextPull) !== Math.round(s.pull ?? 0)) {
          playClickSound(610);
        }
        s.pull = nextPull;
        requestDraw();
      },
      (cancelled, dragged) => {
        const pulled = s.pull ?? 0;
        if (!dragged && !cancelled) {
          const targetIdx = (((rowIdx - Math.round(pulled)) % 3) + 3) % 3;
          toggleTask(targetIdx);
        }
        if (cancelled) {
          s.printAt = prevPrintAt;
        }
        rollPaper(cancelled ? 0 : Math.round(pulled));
      },
    );
    requestDraw();
  };

  const handlePatchPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragSessionRef.current || !e.isPrimary || e.button !== 0) return;
    const el = e.currentTarget;
    const s = stateRef.current;
    const pt = localPoint(e, el, 637, 414);
    const cable = hitTestCable(s, pt, e.pointerType === 'touch');
    if (!cable) return;
    const row: 'top' | 'bottom' = pt[1] < 222 ? 'top' : 'bottom';
    s.hover = null;
    s.drag = {
      cable,
      row,
      point: cableEndpoint(s, cable, row),
      target: null,
    };
    startDrag(
      el,
      e,
      (ev, dragged) => {
        const drag = s.drag;
        if (!drag || !dragged) return;
        const [px, py] = localPoint(ev, el, 637, 414);
        const col = Math.max(0, Math.min(2, Math.round((px - 102) / 216.5)));
        const snapRow: 'top' | 'bottom' =
          Math.abs(py - 222) < 16 ? drag.row : py < 222 ? 'top' : 'bottom';
        const sock = socketCoords(snapRow, col);
        const d = dist([px, py], sock);
        const target = d < 92 && px >= 0 && px <= 637 && py >= 0 && py <= 414 ? col : null;
        if (target !== null && (drag.target !== target || drag.row !== snapRow)) {
          playClickSound(390);
        }
        if (target !== null) drag.row = snapRow;
        drag.target = target;
        const pull = target === null ? 0 : Math.max(0, 1 - d / 65);
        drag.point = [
          Math.max(36, Math.min(601, px + (sock[0] - px) * pull)),
          Math.max(90, Math.min(342, py + (sock[1] - py) * pull)),
        ];
        requestDraw();
      },
      (cancelled, dragged) => {
        const drag = s.drag;
        if (dragged) startSettle(cable);
        s.drag = null;
        if (drag && !cancelled) {
          if (dragged) {
            if (drag.target !== null) {
              connectCable(cable, drag.row, drag.target);
            }
          } else {
            const idx = s.cables.indexOf(cable);
            if (idx >= 0) cycleCable(idx);
          }
        }
      },
    );
    requestDraw();
  };

  const handleRoutinePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragSessionRef.current || !e.isPrimary || e.button !== 0) return;
    const el = e.currentTarget;
    const s = stateRef.current;
    const trackW = el.getBoundingClientRect().width * (layoutRef.current.header ? 0.14 : 0.18);
    const basePos = routineSwitchPos(s);
    const startX = e.clientX;
    startDrag(
      el,
      e,
      (ev, dragged) => {
        if (!dragged) return;
        s.switchDrag = Math.max(0, Math.min(1, basePos + (ev.clientX - startX) / trackW));
        requestDraw();
      },
      (cancelled, dragged) => {
        const next = cancelled ? s.routine : dragged ? (s.switchDrag ?? basePos) >= 0.5 : !s.routine;
        setRoutine(next);
      },
    );
  };

  const handleTimePointerDown = (unit: 'hour' | 'minute') => (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragSessionRef.current || !e.isPrimary || e.button !== 0) return;
    const el = e.currentTarget;
    const s = stateRef.current;
    const rect = el.getBoundingClientRect();
    const startY = e.clientY;
    const startVal = timePart(s.minutes, unit);
    const prevAdvanceAt = s.advanceAt;
    s.advanceAt = Infinity;
    s.adjusting = unit;
    startDrag(
      el,
      e,
      (ev, dragged) => {
        if (!dragged) return;
        const delta = Math.round((startY - ev.clientY) / Math.max(12, rect.height / 6));
        setTimeField(unit, startVal + delta, true);
      },
      (cancelled, dragged) => {
        s.adjusting = null;
        if (cancelled) {
          setTimeField(unit, startVal, true);
          s.advanceAt = prevAdvanceAt;
        } else if (!dragged) {
          setTimeField(unit, startVal + (startY < rect.top + rect.height * 0.55 ? 1 : -1));
        }
      },
    );
    requestDraw();
  };

  const setHoverKey = (key: Cable | 'routine' | 'hour' | 'minute' | null) => {
    if (dragSessionRef.current) return;
    const s = stateRef.current;
    if (s.hover !== key) {
      s.hover = key as Cable | null;
      requestDraw();
    }
  };

  const formattedTime = `${String(timePart(minutesSnapshot, 'hour')).padStart(2, '0')}:${String(
    timePart(minutesSnapshot, 'minute'),
  ).padStart(2, '0')}`;

  return (
    <div className="machine-case" data-ready="true">
      <div className="machine-stage">
        <canvas
          ref={canvasRef}
          role="img"
          aria-labelledby="machine-title"
          aria-describedby="machine-guide"
        />

        {/* 3 mechanical provider keycaps */}
        {PROVIDERS.map((provider, idx) => (
          <button
            key={provider}
            type="button"
            className="machine-hit machine-key"
            style={hitboxStyle(layout, layout.keys, (32 + 272 * idx) / 868, 25 / 332, 260 / 868, 262 / 332)}
            aria-label={`Switch to ${provider}`}
            aria-pressed={currentInfo.provider === provider}
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0) return;
              stateRef.current.held = provider;
              requestDraw();
            }}
            onPointerUp={() => {
              stateRef.current.held = null;
              requestDraw();
            }}
            onPointerLeave={() => {
              if (stateRef.current.held === provider) {
                stateRef.current.held = null;
                requestDraw();
              }
            }}
            onClick={() => selectProvider(provider)}
          />
        ))}

        {/* CRT Screen */}
        <button
          type="button"
          className="machine-hit"
          style={hitboxStyle(layout, layout.screen)}
          aria-label="Dicta status face. Click to smile or double-click to celebrate."
          onPointerMove={(e) => {
            if (e.pointerType === 'touch') return;
            const r = e.currentTarget.getBoundingClientRect();
            const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
            const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
            stateRef.current.gaze = {
              x: Math.max(-1, Math.min(1, nx)),
              y: Math.max(-1, Math.min(1, ny)),
            };
            requestDraw();
          }}
          onPointerLeave={() => {
            stateRef.current.gaze = null;
            requestDraw();
          }}
          onClick={handleScreenClick}
        />

        {/* Voice Dial */}
        <div
          className="machine-dial"
          style={hitboxStyle(layout, layout.speaker, 51 / 362, 356 / 634, 260 / 362, 260 / 634)}
          onPointerDown={handleDialPointerDown}
          onWheel={(e) => {
            e.preventDefault();
            setLevel(stateRef.current.level * 100 + (e.deltaY < 0 ? 5 : -5));
          }}
        >
          <input
            type="range"
            min={0}
            max={100}
            value={dialValue}
            aria-label="Voice gain"
            onFocus={() => {
              stateRef.current.dialFocus = true;
              requestDraw();
            }}
            onBlur={() => {
              stateRef.current.dialFocus = false;
              requestDraw();
            }}
            onChange={(e) => setLevel(Number(e.target.value))}
          />
        </div>

        {/* Printer Tasks */}
        {[0, 1, 2].map((rowIdx) => {
          const item = tasksSnapshot[rowIdx];
          return (
            <button
              key={rowIdx}
              type="button"
              className="machine-hit machine-task"
              data-row={rowIdx}
              style={hitboxStyle(layout, layout.printer, 72 / 660, (123 + rowIdx * 70) / 414, 516 / 660, 70 / 414)}
              aria-label={item ? `${item.provider}: ${item.task}` : 'Toggle task'}
              aria-pressed={item?.checked ?? false}
              onPointerDown={handleTaskPointerDown(rowIdx)}
              onWheel={(e) => {
                e.preventDefault();
                playClickSound(610);
                rollPaper(e.deltaY > 0 ? -1 : 1);
                deferAutoCycle();
              }}
              onClick={(e) => {
                if (e.detail === 0) toggleTask(rowIdx);
              }}
            />
          );
        })}

        {/* Shared Channels Patchbay */}
        <div
          className="machine-patch"
          style={hitboxStyle(layout, layout.patch)}
          onPointerDown={handlePatchPointerDown}
          onPointerMove={(e) => {
            if (dragSessionRef.current || e.pointerType === 'touch' || e.buttons) return;
            const pt = localPoint(e, e.currentTarget, 637, 414);
            const hit = hitTestCable(stateRef.current, pt, false);
            setHoverKey(hit);
            e.currentTarget.style.cursor = hit ? 'grab' : 'default';
          }}
          onPointerLeave={() => setHoverKey(null)}
        >
          {cableSlots.map((slot, idx) => (
            <button
              key={idx}
              type="button"
              className="machine-hit machine-plug"
              style={{
                left: `${((102 + 216.5 * slot.bottom) / 637) * 100}%`,
              }}
              aria-label={`Route ${PROVIDERS[slot.top]} channel`}
              onClick={(e) => {
                if (e.detail === 0) cycleCable(idx);
              }}
            />
          ))}
        </div>

        {/* Routines Toggle */}
        <button
          type="button"
          className="machine-hit machine-routine"
          style={
            layout.header
              ? hitboxStyle(layout, layout.clock, 0, 0, 1, 98 / 414)
              : hitboxStyle(layout, layout.clock, 0, 0, 445 / 1012, 1)
          }
          aria-label="Toggle daily routines"
          aria-pressed={routineSnapshot}
          onPointerDown={handleRoutinePointerDown}
          onPointerEnter={(e) => {
            if (e.pointerType !== 'touch') setHoverKey('routine');
          }}
          onPointerLeave={() => setHoverKey(null)}
          onClick={(e) => {
            if (e.detail === 0) setRoutine(!stateRef.current.routine);
          }}
        />

        {/* Flip Clock Hours & Minutes */}
        {(['hour', 'minute'] as const).map((unit) => (
          <div
            key={unit}
            className="machine-time"
            style={hitboxStyle(
              layout,
              layout.clock,
              ((layout.header ? 0 : 430) + (unit === 'hour' ? 27 : 286)) / layout.clock.width,
              (layout.header ? 98 : 53) / layout.clock.height,
              258 / layout.clock.width,
              210 / layout.clock.height,
            )}
            onPointerDown={handleTimePointerDown(unit)}
            onPointerEnter={(e) => {
              if (e.pointerType !== 'touch') setHoverKey(unit);
            }}
            onPointerLeave={() => setHoverKey(null)}
            onWheel={(e) => {
              e.preventDefault();
              setTimeField(unit, timePart(stateRef.current.minutes, unit) + (e.deltaY < 0 ? 1 : -1));
            }}
          >
            <input
              type="range"
              min={0}
              max={unit === 'hour' ? 23 : 59}
              value={timePart(minutesSnapshot, unit)}
              aria-label={unit === 'hour' ? 'Routine hour' : 'Routine minute'}
              aria-orientation="vertical"
              onChange={(e) => setTimeField(unit, Number(e.target.value), true)}
            />
          </div>
        ))}
      </div>

      {/* Bottom Toolbar */}
      <div className="machine-toolbar">
        <div className="machine-status" aria-atomic="true">
          <bdi className="machine-agent">{currentInfo.provider}</bdi>
          <span> · {currentInfo.status} </span>
          <span style={{ opacity: 0.7 }}>
            ({routineSnapshot ? `Routine ${formattedTime}` : 'Routines paused'} · Gain {dialValue}%)
          </span>
        </div>
        <div className="machine-controls">
          <button
            type="button"
            aria-label={soundOn ? 'Mute mechanical clicks' : 'Enable mechanical clicks'}
            aria-pressed={soundOn}
            onClick={() => {
              const next = !soundOn;
              soundOnRef.current = next;
              setSoundOn(next);
              if (next) playClickSound(780);
            }}
            title={soundOn ? 'Sound on' : 'Sound muted'}
          >
            {soundOn ? (
              <svg className="machine-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            ) : (
              <svg className="machine-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            )}
          </button>
          <button
            type="button"
            aria-label="Reset console"
            onClick={handleReset}
            title="Reset console"
          >
            <svg className="machine-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

export function RefractiveZeroPricing() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const eyebrowRef = useRef<HTMLHeadingElement | null>(null);
  const amountRef = useRef<HTMLParagraphElement | null>(null);
  const factsRef = useRef<HTMLUListElement | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handleRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const eyebrow = eyebrowRef.current;
    const amount = amountRef.current;
    const facts = factsRef.current;
    const actions = actionsRef.current;
    const layer = layerRef.current;
    const canvas = canvasRef.current;
    if (!section || !eyebrow || !amount || !facts || !actions || !layer || !canvas) return;
    return mountPricingGlass({
      section,
      copy: [eyebrow, facts],
      amount,
      actions,
      layer,
      canvas,
      handle: handleRef.current,
    });
  }, []);

  const facts = [
    'Every feature',
    'Runs on your own computer',
    'Uses Groq free tier or local whisper.cpp',
  ];

  return (
    <section
      ref={sectionRef}
      className="landing-pricing"
      aria-labelledby="pricing-title"
    >
      <div className="landing-pricing-inner">
        <h2
          ref={eyebrowRef}
          id="pricing-title"
          className="landing-pricing-eyebrow"
          data-revealed="true"
        >
          Free for personal use
        </h2>

        <div className="landing-pricing-stage">
          <p
            ref={amountRef}
            className="landing-pricing-amount"
            data-amount="$0"
            data-revealed="true"
          >
            $0
          </p>
        </div>

        <ul ref={factsRef} className="landing-pricing-facts" data-revealed="true">
          {facts.map((fact) => (
            <li key={fact}>
              <svg
                className="landing-pricing-fact-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 6 9 17l-5-5" />
              </svg>
              <span>{fact}</span>
            </li>
          ))}
        </ul>

        <div ref={actionsRef} className="landing-pricing-actions" data-revealed="true">
          <a
            href="https://github.com/sraveshnandan/dicta/releases/latest"
            target="_blank"
            rel="noreferrer"
            className="ob-pill-white"
          >
            Download
          </a>
          <a
            href="https://github.com/sraveshnandan/dicta/blob/main/LICENSE"
            target="_blank"
            rel="noreferrer"
            className="ob-pill-dark"
          >
            MIT Open Source →
          </a>
        </div>
      </div>

      <div ref={layerRef} className="landing-pricing-glass" data-revealed="true" aria-hidden="true">
        <canvas ref={canvasRef} className="landing-pricing-glass-canvas" />
        <div ref={handleRef} className="landing-pricing-glass-handle" />
      </div>
    </section>
  );
}
