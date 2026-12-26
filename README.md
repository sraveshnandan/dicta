<div align="center">

  <img src="assets/icon.svg" width="88" height="88" alt="Dicta logo" />

  <h1>Dicta</h1>

  <p><strong>Speak messy. Paste polished.</strong></p>

  <p>
    Lightweight, open-source voice dictation &amp; AI cleanup for <strong>Linux</strong>, <strong>Windows</strong>, and <strong>macOS</strong>.<br />
    Powered by <strong>Groq Whisper</strong> (<code>whisper-large-v3-turbo</code>) using your own free API key: zero local GPU bloat, sub-400ms latency, and automatic paste straight at your cursor.
  </p>

  <p>
    <a href="https://github.com/sraveshnandan/dicta/releases/latest"><img src="https://img.shields.io/badge/release-v1.3.4-ff5a3d?style=flat-square" alt="Release v1.3.4" /></a>&nbsp;<a href="https://github.com/sraveshnandan/dicta/actions/workflows/release.yml"><img src="https://img.shields.io/github/actions/workflow/status/sraveshnandan/dicta/release.yml?style=flat-square&label=build" alt="Build Status" /></a>&nbsp;<a href="#-platform-support"><img src="https://img.shields.io/badge/platforms-Linux%20%C2%B7%20Windows%20%C2%B7%20macOS-181818?style=flat-square" alt="Platforms" /></a>&nbsp;<a href="https://github.com/sraveshnandan/dicta/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea043?style=flat-square" alt="MIT License" /></a>&nbsp;<a href="https://github.com/sraveshnandan/dicta/stargazers"><img src="https://img.shields.io/github/stars/sraveshnandan/dicta?style=flat-square&color=f59e0b" alt="GitHub Stars" /></a>
  </p>

  <p>
    <a href="#-download">Download</a> ·
    <a href="#-screenshots">Screenshots</a> ·
    <a href="#-why-dicta">Features</a> ·
    <a href="#-quick-start">Quick Start</a> ·
    <a href="#-platform-support">Platforms</a> ·
    <a href="https://dicta-orpin.vercel.app">Website</a>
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
| **Linux (x64)** | `Dicta-1.3.4.AppImage` · `dicta_1.3.4_amd64.deb` | Wayland (**Hyprland** / `wtype` + `wl-copy`) &amp; X11 (`xdotool`) |
| **Windows (x64)** | `Dicta.Setup.1.3.4.exe` | Multi-step NSIS installer, custom install directory &amp; warm Win32 paste |
| **macOS (Apple Silicon)** | `Dicta-1.3.4-arm64.dmg` | Universal Accessibility auto-paste &amp; floating pill HUD |

---

## ✨ Why Dicta?

- **⚡ Sub-400ms Cloud Speed, Zero Local Bloat:** Captures lightweight 16kHz mono audio in memory and streams directly to **Groq LPU** (`whisper-large-v3-turbo`), returning cleaned text without eating gigabytes of RAM or GPU VRAM.
- **🧠 Screen Context &amp; Highlight-to-Edit:** Reads highlighted screen text and active window titles in parallel with Whisper, expands the floating pill to preview your selection, and lets you speak edit commands (*"make this shorter"*, *"fix grammar"*) in place.
- **🎧 Drag-and-Drop Audio Transcription:** Drop `.mp3`, `.wav`, `.m4a`, `.webm`, `.ogg`, or `.flac` files directly into **Notes** for full Groq Whisper transcription and one-click AI Summary &amp; Action Items.
- **🌐 1-Click Translate Speech to English:** Speak in any supported language and paste polished English directly via Groq Whisper `/audio/translations`.
- **🎛️ Custom Modes &amp; Browser-Tab Rules:** Build reusable custom prompts with 1-click presets (`+ GitHub PR`, `+ Gmail`, `+ Linear`, `+ Slack / Discord`) that match active apps or browser tab titles automatically.
- **🏗️ Prompt Architect Mode for Coding Agents:** Turn messy spoken engineering thoughts into structured prompts (Goal, Context, Constraints) for Cursor, Claude Code, and T3 Code.
- **⚡ Voice Actions &amp; Webhooks:** Start dictations with spoken triggers (e.g. `Log task: ...`) to append to Markdown/Obsidian files, POST JSON to webhooks, or run local shell scripts.
- **🗣️ Bilingual Code-Switching &amp; Adaptive Style Memory:** Preserves mixed-language speech cleanly across 2+ pinned languages and learns formatting preferences from your History mode switches.
- **📝 AI Meeting Notetaker &amp; Bot-Free Loopback Recording:** Record your microphone + system audio together in **Notes** (Zoom, Meet, Teams) with zero meeting bots and generate structured **Summary**, **Key Decisions**, and **Action Items** in one click.
- **💬 Live Rolling Preview:** Watch partial Whisper words stream into the floating pill while you speak before final AI polish and paste.
- **📦 1-Click Offline Engine &amp; Models:** Auto-install `whisper-cli` and download the best GGML model for your hardware (`tiny.en`, `base.en`, `base`, or `small.en`) directly from Settings.
- **🎙️ Always-Warm Mic, Whisper Mode &amp; Bluetooth Guard:** Keep your mic primed on standby for `0 ms` capture start, boost quiet speech (`3×` gain + compressor), and get automatic Bluetooth headset lag tips.
- **🎯 Active-App Tone Matching:** Automatically detects your focused window on Linux, Windows, and macOS and adapts formatting for IDEs/terminals (`code`), email clients (`email`), chat (`casual`), or notes (`concise`).
- **🔍 History Diff Inspector, Learn Word &amp; Re-run:** Every dictation is saved locally with `Cleaned | Raw | Changes` diff highlighting, 1-click **"Add a word"** to Dictionary, **"Re-run as…"** mode switching, and JSON/TXT export.
- **📋 Clipboard Restore, Silence Auto-Stop &amp; Incognito Mode:** Restores your previous clipboard after auto-pasting, supports hands-free **Auto-Stop on Silence** (`1.8s` VAD), and offers **Incognito Mode** to transcribe &amp; paste without saving history.
- **💾 Portable Backups:** Export and import your Dictionary, Snippets, Custom Modes, and Settings as JSON (API key excluded).
- **✨ Polished Native UI &amp; `⌘K` Command Palette:** Crisp Pikaicons across every view, macOS `hiddenInset` vibrancy sidebar, Light &amp; Dark themes, and a responsive layout that adapts seamlessly from desktop to split-screen icon rail (`≤820px`) and mobile drawer (`≤640px`).
- **📖 Personal Dictionary &amp; Whisper Prompt Biasing:** Pin custom names, technical terms, and up to 3 languages directly into Whisper's prompt hints so jargon is spelled right on the first try.
- **🔒 Private by Default (BYOK):** No account, no subscription, and no Dicta proxy server. Your audio goes straight from your machine to Groq using your own free API key (`28,800s / 8 hours` per day free tier).

---

## 🚀 Quick Start

1. **Download &amp; Install** Dicta for your OS from [Releases](https://github.com/sraveshnandan/dicta/releases/latest).
2. **Create a free Groq API Key** at [console.groq.com/keys](https://console.groq.com/keys) and paste it into Dicta's setup wizard (saved locally).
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

### Website (`web/` — TypeScript + Next.js)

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
