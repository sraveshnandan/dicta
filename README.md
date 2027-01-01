<div align="center">

  <img src="assets/icon.svg" width="88" height="88" alt="Dicta logo" />

  <h1>Dicta</h1>

  <p><strong>Speak messy. Paste polished.</strong></p>

  <p>
    Lightweight, open-source voice dictation &amp; AI cleanup for <strong>Linux</strong>, <strong>Windows</strong>, and <strong>macOS</strong>.<br />
    Powered by <strong>Groq Whisper</strong> (<code>whisper-large-v3-turbo</code>) using your own free API key: zero local GPU bloat, sub-400ms latency, and automatic paste straight at your cursor.
  </p>

  <p>
    <a href="https://github.com/sraveshnandan/dicta/releases/latest"><img src="https://img.shields.io/badge/release-v1.4.2-ff5a3d?style=flat-square" alt="Release v1.4.2" /></a>&nbsp;<a href="https://github.com/sraveshnandan/dicta/actions/workflows/release.yml"><img src="https://img.shields.io/github/actions/workflow/status/sraveshnandan/dicta/release.yml?style=flat-square&label=build" alt="Build Status" /></a>&nbsp;<a href="#-platform-support"><img src="https://img.shields.io/badge/platforms-Linux%20%C2%B7%20Windows%20%C2%B7%20macOS-181818?style=flat-square" alt="Platforms" /></a>&nbsp;<a href="https://github.com/sraveshnandan/dicta/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea043?style=flat-square" alt="MIT License" /></a>&nbsp;<a href="https://github.com/sraveshnandan/dicta/stargazers"><img src="https://img.shields.io/github/stars/sraveshnandan/dicta?style=flat-square&color=f59e0b" alt="GitHub Stars" /></a>
  </p>

  <p>
    <a href="#-download">Download</a> ·
    <a href="#-screenshots">Screenshots</a> ·
    <a href="#-features">Features</a> ·
    <a href="#-quick-start">Quick Start</a> ·
    <a href="#-platform-support">Platforms</a> ·
    <a href="#-project-structure">Architecture</a> ·
    <a href="CONTRIBUTING.md">Contributing</a> ·
    <a href="https://dicta-orpin.vercel.app">Website</a> ·
    <a href="https://dicta-orpin.vercel.app/docs">Docs</a>
  </p>

</div>

---

<div align="center">
  <img src="assets/screenshots/app-home-dark.png" alt="Dicta Desktop App Dark Mode" width="840" />
  <p><em>Dicta Desktop App - Apple Glass surfaces, real-time dictation, speaking pace, Groq engine status, and 28,800s/day free audio quota tracker.</em></p>
</div>

---

## 📸 Screenshots

<details open>
<summary><strong>Explore the Apple Glass Pill, Prompt Architect &amp; Voice Actions, Light Mode, and Diff Inspector</strong></summary>
<br />
<div align="center">
  <img src="assets/screenshots/app-pill-glass.png" alt="Floating Glass Pill with Live Filler Removal" width="440" />
  <p><em>Apple Glass Floating Pill - Word-by-word live streaming with sweeping strikethrough &amp; collapse animation on spoken filler words.</em></p>
  <br />
  <img src="assets/screenshots/app-style-architect.png" alt="Prompt Architect and Voice Actions" width="800" />
  <p><em>Style &amp; Automation - Prompt Architect for coding agents, 1-click Browser-Tab presets, and Voice Actions &amp; Webhooks.</em></p>
  <br />
  <img src="assets/screenshots/app-history-diff.png" alt="Word-Level Diff Inspector" width="800" />
  <p><em>History &amp; Diff Inspector - Compare Cleaned, Raw, and Word-Level Changes with "Why This Result" explanations.</em></p>
  <br />
  <img src="assets/screenshots/app-home-light.png" alt="Dicta Desktop App Light Mode" width="48%" />
  <img src="assets/screenshots/app-settings.png" alt="Dicta Settings" width="48%" />
  <p><em>Left: Warm Light Mode · Right: Always-Warm Mic, Whisper Mode, Active-App Tone Matching &amp; Theme controls.</em></p>
</div>
</details>

---

## 💾 Download

Grab the latest prebuilt installer for your OS from the **[GitHub Releases](https://github.com/sraveshnandan/dicta/releases/latest)** page:

| Platform | Installer / Package | Notes |
| :--- | :--- | :--- |
| **Linux (x64)** | `Dicta-1.4.2.AppImage` · `dicta_1.4.2_amd64.deb` | Wayland (**Hyprland** `send_shortcut` + `hl.bind` Hold-to-Talk / `wtype` + `wl-copy`) &amp; X11 (`xdotool`) |
| **Windows (x64)** | `Dicta.Setup.1.4.2.exe` | Multi-step NSIS installer, custom install directory &amp; warm Win32 paste |
| **macOS (Apple Silicon)** | `Dicta-1.4.2-arm64.dmg` | Universal Accessibility auto-paste &amp; floating pill HUD |

---

## ✨ Features

### Speed & Transcription Engine
- **⚡ Sub-400ms Cloud Speed, Zero Local Bloat:** Captures lightweight 16kHz mono PCM audio via a CSP-safe `AudioWorklet` ring buffer, pre-warms Groq TLS & model cache on recording start, and streams to **Groq LPU** (`whisper-large-v3-turbo` with automatic `whisper-large-v3` fallback).
- **🎚️ Cleanup Intensity & Hold-to-Talk:** Choose between **Light**, **Balanced**, and **Rewrite** AI polish levels, and use **Hold-to-Talk** on the Dictate button (all platforms) or global shortcut (Hyprland / Wayland) to speak and release to paste immediately.
- **💬 Word-by-Word Live Preview & Filler Removal:** Streams partial transcripts word-by-word into the Apple Glass floating pill with sweeping strikethrough and collapse animations on spoken filler words (`um`, `uh`, `basically`, etc.).
- **🎙️ Always-Warm Mic, Whisper Mode & Bluetooth Guard:** Keeps your mic primed for `0 ms` capture start, boosts quiet speech (`3×` gain + compressor), and detects Bluetooth headset latency.
- **🛡️ Zero-Loss Reliability:** Automatic HTTP `429`/`5xx` retries, full offline **TinyASR (Wasm)** &amp; `whisper.cpp` rescue with deterministic cleanup, actionable pill error states, and disk-persisted **Retry Audio** recovery across restarts.

### Smart Context & Automation
- **🏗️ Prompt Architect Mode for Coding Agents:** Converts spoken engineering thoughts into structured prompts (Goal, Context, Constraints) for Cursor, Claude Code, and T3 Code.
- **🧠 Screen Context & Highlight-to-Edit:** Reads highlighted screen text and active window titles in parallel with Whisper and lets you speak edit commands (*"make this shorter"*, *"fix grammar"*) in place.
- **⚡ Voice Actions & Webhooks:** Start dictations with spoken triggers (e.g. `Log task: ...`) to append to Markdown/Obsidian files, POST JSON to webhooks, or run local shell scripts.
- **🎛️ Custom Modes & Browser-Tab Rules:** Build reusable custom prompts with 1-click presets (`+ GitHub PR`, `+ Gmail`, `+ Linear`, `+ Slack / Discord`) that match active apps or browser tab titles automatically.
- **🎯 Active-App Tone Matching & Adaptive Style Memory:** Adapts formatting for IDEs/terminals (`code`), email clients (`email`), or notes (`notes`), and learns formatting preferences from History mode switches.
- **📝 Notes Markdown Export & Project Term Importer:** Export any meeting or voice note directly as `.md` and scan a local repository (`package.json` + top-level symbols) to populate your Dictionary in one click.

### Privacy, Offline & Multilingual
- **📦 Local-First Setup &amp; 1-Click Offline Engine (75+ Languages):** Skip the Groq API key during onboarding and download **TinyASR** on-device WebAssembly language packs (37 packs covering 75+ languages with live streaming) or install `whisper-cli` + a hardware-matched GGML model (`tiny.en`, `base.en`, `base`, or `small.en`) in one click.
- **🗣️ Bilingual Code-Switching & 1-Click Translation:** Preserves mixed-language speech cleanly across 2+ pinned languages or translates speech directly into English via Groq Whisper `/audio/translations`.
- **🔒 Private by Default (BYOK) & Incognito Mode:** No account, no subscription, and no Dicta proxy server (`28,800s / 8 hours` per day free Groq tier), plus **Incognito Mode** to paste without saving history.

### Polish, Notes & Desktop UI
- **📝 Bot-Free AI Meeting Notetaker:** Record microphone + system loopback audio together in **Notes** or drop `.mp3`, `.wav`, `.m4a`, `.webm`, `.ogg`, or `.flac` files for full transcription and AI Summary & Action Items.
- **🔍 History Diff Inspector & Portable Backups:** Compare `Cleaned | Raw | Changes`, 1-click **"Add a word"** to Dictionary, **"Re-run as…"**, and JSON/TXT backup export/import.
- **📋 Clipboard Restore & Silence Auto-Stop:** Restores your previous clipboard after auto-pasting and supports hands-free **Auto-Stop on Silence** (`1.2s` VAD).
- **✨ Apple Glass UI & `⌘K` Command Palette:** Frosted glass surfaces, Pikaicons, Light & Dark themes, and responsive layouts down to quarter-screen Windows snap (`360x520`).
- **📚 Interactive Website & Fumadocs Portal:** Redesigned landing experience (`dicta-orpin.vercel.app`) with a tactile hardware pipeline (`#how-it-works` with React Bits `BorderGlow`), **On-Device AI & Zero-Upload Security Bento** (`#local-ai` with Three.js 3D neural core &amp; `SpotlightCard`), interactive 2D canvas dictation console, dot-matrix telemetry showcase, WebGL2 refractive `$0` showcase, Before/After divider wipe, sticky workflow cards, Markdown legal pages (`/privacy`, `/terms`), and a full Fumadocs documentation portal (`/docs`) covering TinyASR Wasm (37 packs / 75+ languages), interactive architecture diagrams, IPC channel maps, and platform matrices.

---

## 🚀 Quick Start

1. **Download & Install** Dicta for your OS from [Releases](https://github.com/sraveshnandan/dicta/releases/latest).
2. **Choose Cloud or Local in the Setup Wizard:** Paste a free Groq API key from [console.groq.com/keys](https://console.groq.com/keys), or download an on-device **TinyASR** language pack to run 100% offline with no API key. Check OS auto-paste &amp; microphone readiness right in Step 1.
3. **Press your global shortcut** (`Ctrl+Shift+Space` or `Shift+Space` by default) in any app, speak naturally, and press again to paste polished text right at your cursor.

---

## 🖥️ Platform Support

| OS | Global Hotkey | Auto-Paste Method | Active Window Detection |
| :--- | :--- | :--- | :--- |
| **Linux (Wayland / Hyprland)** | `hyprctl` native bind + IPC | `wl-copy` + `wtype` | `hyprctl activewindow` |
| **Linux (X11)** | Electron `globalShortcut` | `xclip` + `xdotool` | `xdotool getactivewindow` |
| **Windows 10 / 11** | Electron `globalShortcut` | Clipboard + `SendInput` | Win32 foreground window |
| **macOS** | Electron `globalShortcut` | Clipboard + AppleScript | Frontmost application |

---

## 🛠️ Run &amp; Build From Source

### Desktop App (Electron)

```bash
git clone https://github.com/sraveshnandan/dicta.git
cd dicta
pnpm install        # or npm install
pnpm dev            # dev mode with hot-reload & DevTools
pnpm start          # production mode
pnpm test           # run unit & syntax tests
```

### Website (`web/` - TypeScript + Next.js)

```bash
cd web
npm install
npm run dev         # http://localhost:3000
npm run build       # static export to web/out/
```

### Build Installers

```bash
pnpm run dist:linux   # AppImage + .deb in dist/
pnpm run dist:win     # Windows NSIS .exe in dist/
pnpm run dist:mac     # macOS .dmg in dist/
```

---

## 📂 Project Structure

```text
dicta/
├── src/
│   ├── main/         # Electron main process, Groq API client, offline whisper.cpp, voice actions, platform paste
│   ├── preload/      # Secure contextBridge IPC API (window.voxa)
│   └── renderer/     # Desktop UI (index.html, app.js, styles.css) & floating Apple Glass pill (pill.html)
├── web/              # Next.js + TypeScript promotional website & changelog
├── scripts/          # Unit & syntax test suite (test.js), dev runner, icon generators
├── assets/           # App icons & product screenshots
└── .github/          # CI release workflow, issue templates & PR template
```

---

## 🤝 Contributing & Community

Contributions, bug reports, and feature ideas are welcome!

- **Contributing Guide:** [CONTRIBUTING.md](CONTRIBUTING.md)
- **Code of Conduct:** [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- **Security Policy:** [SECURITY.md](SECURITY.md)

## ⭐ Star History

If Dicta saves you time every day, consider giving it a **star** ⭐!

<div align="center">
  <a href="https://star-history.com/#sraveshnandan/dicta&Date">
    <img src="https://api.star-history.com/svg?repos=sraveshnandan/dicta&type=Date" alt="Star History Chart" width="680" />
  </a>
</div>

---

## 📄 License

Distributed under the **MIT License**. See [LICENSE](LICENSE) for details.
