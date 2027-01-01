'use client';

import React, { useState } from 'react';

const PIPELINE_STAGES = [
  {
    id: 'capture',
    step: '01',
    title: 'Audio Capture & VAD',
    timing: '0ms start',
    module: 'src/renderer/audio-processor.js + src/renderer/app.js',
    summary:
      'AudioWorklet captures 16kHz mono PCM frames in memory. Always-Warm Mic keeps the stream primed for 0ms start, Whisper Mode boosts soft speech 3x, and 1.2s silence VAD can auto-stop hands-free.',
    ipc: ['pill:state', 'dictation:prewarm'],
    details: [
      'Sample rate: 16,000 Hz mono WAV in-memory buffer',
      'Rolling chunk preview every ~1.2s for live Glass Pill streaming',
      'Optional 1.2s Voice Activity Detection (VAD) auto-stop',
    ],
  },
  {
    id: 'transcribe',
    step: '02',
    title: 'Speech-to-Text Engine',
    timing: '~220ms',
    module: 'src/main/groq.js + src/main/offline.js + src/renderer/tinyasr-worker.js',
    summary:
      'Routes audio either to Groq Cloud Whisper Large v3 Turbo over HTTPS using your encrypted BYOK key, or 100% on-device to TinyASR WebAssembly (37 packs / 75+ languages) or a local whisper.cpp GGML binary.',
    ipc: ['dictation:previewChunk', 'dictation:process', 'tinyasr:status', 'offline:status'],
    details: [
      'Cloud: whisper-large-v3-turbo with custom dictionary prompt biasing',
      'On-Device TinyASR: local tinyasr.wasm (VAD + ASR + Punctuation, 75+ langs)',
      'Native Offline: local whisper-cli + GGML models (tiny, base, small, medium)',
    ],
  },
  {
    id: 'polish',
    step: '03',
    title: 'AI Polish & Prompt Architect',
    timing: '~120ms',
    module: 'src/main/groq.js + src/main/snippets.js',
    summary:
      'Strips spoken filler words ("um", "uh", "like"), resolves backtracking corrections, applies Auto-Tone Matching for the active app, expands dynamic snippets, or structures prompts into Goal / Context / Constraints.',
    ipc: ['dictation:practice', 'history:reprocess'],
    details: [
      'Highlight & Speak: transforms selected text via spoken edit command',
      'Snippets: expands {{date}}, {{time}}, {{app}}, {{clipboard}}',
      'Browser preset matching: detects GitHub, Claude, Cursor, Gmail, Slack',
    ],
  },
  {
    id: 'deliver',
    step: '04',
    title: 'Auto-Paste, Actions & History',
    timing: '<20ms',
    module: 'src/main/platform.js + src/main/actions.js + src/main/store.js',
    summary:
      'Pastes polished text directly at the cursor across Linux Wayland/X11, Windows, and macOS, restores your previous clipboard if enabled, triggers Voice Actions (webhooks / Markdown appends), and stores local diffs (skipped in Incognito Mode).',
    ipc: ['paste:text', 'clipboard:write', 'state:save'],
    details: [
      'Wayland: wl-copy + wtype | X11: xdotool | Win: SendInput | macOS: osascript',
      'Voice Actions: HTTP webhooks & local Markdown file appends',
      'Incognito Mode keeps raw + cleaned text strictly in RAM',
    ],
  },
];

export function PipelineDiagram() {
  const [activeId, setActiveId] = useState<string>('capture');
  const current = PIPELINE_STAGES.find((s) => s.id === activeId) ?? PIPELINE_STAGES[0];

  return (
    <div className="my-6 rounded-xl border border-fd-border bg-fd-card p-5 not-prose">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-fd-muted-foreground">
          Interactive End-to-End Pipeline (Click any stage)
        </span>
        <span className="rounded-full border border-fd-border bg-fd-secondary px-2.5 py-0.5 font-mono text-[11px] text-fd-foreground">
          Total ~340ms Cloud / 100% Local
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {PIPELINE_STAGES.map((stage) => {
          const isActive = stage.id === activeId;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setActiveId(stage.id)}
              className={`rounded-lg border p-3 text-left transition-colors ${
                isActive
                  ? 'border-purple-500/70 bg-purple-500/10'
                  : 'border-fd-border bg-fd-background/60 hover:border-fd-foreground/30'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[11px] text-fd-muted-foreground">
                <span>STAGE {stage.step}</span>
                <span className="text-purple-400">{stage.timing}</span>
              </div>
              <div className="mt-1.5 text-sm font-semibold text-fd-foreground">{stage.title}</div>
            </button>
          );
        })}
      </div>

      <div className="mt-4 rounded-lg border border-fd-border bg-fd-background/80 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-fd-foreground">
            {current.step}. {current.title}
          </div>
          <code className="rounded bg-fd-secondary px-2 py-0.5 font-mono text-[11px] text-fd-muted-foreground">
            {current.module}
          </code>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-fd-muted-foreground">{current.summary}</p>
        <ul className="mt-3 grid gap-1.5 text-xs text-fd-foreground/90">
          {current.details.map((d) => (
            <li key={d} className="flex items-start gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-purple-400" />
              <span>{d}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[11px] text-fd-muted-foreground">IPC:</span>
          {current.ipc.map((ch) => (
            <code
              key={ch}
              className="rounded border border-fd-border bg-fd-secondary px-1.5 py-0.5 font-mono text-[11px]"
            >
              {ch}
            </code>
          ))}
        </div>
      </div>
    </div>
  );
}

const ARCH_LAYERS = [
  {
    id: 'main',
    title: 'Electron Main Process',
    files: 'src/main/main.js, store.js, groq.js, offline.js, platform.js, actions.js',
    role: 'Owns globalShortcut registration, OS SafeStorage API key encryption, Groq HTTPS client, whisper.cpp child-process execution, auto-updater, and OS-native paste drivers.',
  },
  {
    id: 'preload',
    title: 'Context-Isolated Preload Bridge',
    files: 'src/preload/preload.js',
    role: 'Exposes a strict contextBridge API (window.dicta) with contextIsolation: true and nodeIntegration: false. All renderer-to-main calls go through typed ipcRenderer.invoke channels.',
  },
  {
    id: 'renderer',
    title: 'Workspace & Glass Pill Renderers',
    files: 'src/renderer/index.html, app.js, pill.html, audio-processor.js',
    role: 'Two BrowserWindows: the persistent Workspace (Home, History diffs, Notes, Dictionary, Snippets, Style, Settings) and the always-on-top frosted Apple Glass Pill overlay.',
  },
  {
    id: 'mcp',
    title: 'Stdio MCP Server & CLI',
    files: 'src/mcp/server.js, bin/dicta-cli.js',
    role: 'Reads Dicta local state and exposes 4 JSON-RPC tools (dicta_get_recent_dictations, dicta_list_notes, dicta_search_history, dicta_get_style_profile) to Claude Code, Cursor, and T3 Code.',
  },
];

export function IpcArchitectureDiagram() {
  const [selected, setSelected] = useState<string>('main');
  const layer = ARCH_LAYERS.find((l) => l.id === selected) ?? ARCH_LAYERS[0];

  return (
    <div className="my-6 rounded-xl border border-fd-border bg-fd-card p-5 not-prose">
      <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-fd-muted-foreground">
        Process & Security Boundary Architecture (Click a layer)
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {ARCH_LAYERS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelected(item.id)}
            className={`rounded-lg border p-3 text-left transition-colors ${
              selected === item.id
                ? 'border-emerald-500/70 bg-emerald-500/10'
                : 'border-fd-border bg-fd-background/60 hover:border-fd-foreground/30'
            }`}
          >
            <div className="text-sm font-semibold text-fd-foreground">{item.title}</div>
            <div className="mt-1 truncate font-mono text-[11px] text-fd-muted-foreground">
              {item.files}
            </div>
          </button>
        ))}
      </div>
      <div className="mt-4 rounded-lg border border-fd-border bg-fd-background/80 p-4">
        <div className="text-sm font-semibold text-fd-foreground">{layer.title}</div>
        <div className="mt-1 font-mono text-xs text-emerald-400">{layer.files}</div>
        <p className="mt-2 text-sm leading-relaxed text-fd-muted-foreground">{layer.role}</p>
      </div>
    </div>
  );
}

const PLATFORMS = [
  {
    id: 'wayland',
    label: 'Linux (Wayland / Hyprland)',
    paste: 'wl-copy + wtype (Ctrl+Shift+V in terminals, Ctrl+V elsewhere)',
    deps: 'wl-clipboard, wtype (optional xclip/xdotool fallback)',
    offline: 'whisper-cli + GGML (tiny.en / base.en / small)',
    notes: 'Works natively on Hyprland, Sway, GNOME Wayland, and Omarchy without XWayland.',
  },
  {
    id: 'x11',
    label: 'Linux (X11)',
    paste: 'xclip / xsel + xdotool key Ctrl+V',
    deps: 'xclip, xdotool',
    offline: 'whisper-cli + GGML',
    notes: 'Supports active window title & selection inspection via xdotool / xclip.',
  },
  {
    id: 'windows',
    label: 'Windows 10 / 11',
    paste: 'Native clipboard + Win32 SendInput Ctrl+V',
    deps: 'Zero external dependencies (NSIS installer)',
    offline: 'whisper-cli.exe + GGML (auto-recommended by RAM/CPU)',
    notes: 'Includes custom NSIS installer, desktop shortcuts, and background auto-update.',
  },
  {
    id: 'macos',
    label: 'macOS (Apple Silicon / Intel)',
    paste: 'pbcopy + AppleScript / Accessibility Cmd+V',
    deps: 'Accessibility & Microphone permissions in System Settings',
    offline: 'whisper-cli + CoreML/Metal GGML',
    notes: 'Universal .dmg build with native Metal acceleration when using whisper.cpp.',
  },
];

export function PlatformMatrix() {
  const [os, setOs] = useState<string>('wayland');
  const current = PLATFORMS.find((p) => p.id === os) ?? PLATFORMS[0];

  return (
    <div className="my-6 rounded-xl border border-fd-border bg-fd-card p-5 not-prose">
      <div className="mb-3 flex flex-wrap gap-2">
        {PLATFORMS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setOs(p.id)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              os === p.id
                ? 'border-fd-foreground bg-fd-foreground text-fd-background'
                : 'border-fd-border bg-fd-background text-fd-muted-foreground hover:text-fd-foreground'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="grid gap-2.5 rounded-lg border border-fd-border bg-fd-background/80 p-4 text-sm">
        <div>
          <span className="font-mono text-xs text-fd-muted-foreground">AUTO-PASTE DRIVER: </span>
          <span className="font-medium text-fd-foreground">{current.paste}</span>
        </div>
        <div>
          <span className="font-mono text-xs text-fd-muted-foreground">REQUIREMENTS: </span>
          <span className="text-fd-foreground">{current.deps}</span>
        </div>
        <div>
          <span className="font-mono text-xs text-fd-muted-foreground">OFFLINE ENGINE: </span>
          <span className="text-fd-foreground">{current.offline}</span>
        </div>
        <p className="m-0 pt-1 text-xs text-fd-muted-foreground">{current.notes}</p>
      </div>
    </div>
  );
}
