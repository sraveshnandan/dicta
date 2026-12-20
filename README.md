<img src="assets/icon.svg" width="64" height="64" alt="">

# Voxa

Lightweight, cross-platform desktop voice dictation & AI cleanup powered by **Groq** (`whisper-large-v3-turbo` + Groq Chat Completions).

All speech-to-text and LLM cleanup run on Groq's API so the app stays fast and lightweight on your local machine.

## Features

- **Global Hotkey & System Tray:** Press `Ctrl+Shift+Space` (configurable) from anywhere to start/stop dictation.
- **Floating Pill Overlay:** Compact, click-through, always-on-top live waveform pill while recording.
- **AI Style Modes:** `Clean`, `Raw`, `Email`, `Code`, `Notes`, and `Custom` prompt.
- **Command Mode:** Say `"Hey Voxa, <instruction>"` to rewrite highlighted text.
- **Voice Commands:** `"new line"`, `"new paragraph"`, `"press enter"`.
- **Personal Dictionary & Snippets:** Fix recurring terms (also sent as Whisper hints) and expand spoken triggers.
- **Encrypted API Key Storage:** Uses Electron `safeStorage` (or `GROQ_API_KEY` env var).

## Run Locally

```bash
npm install
npm start
```

## Build Downloadable Installers

```bash
npm run dist:linux   # AppImage + .deb in dist/
npm run dist:win     # Windows NSIS installer in dist/
npm run dist:mac     # macOS DMG in dist/
```

## Linux Auto-Paste Note

Electron automatically copies every dictation to your clipboard. For automatic `Ctrl+V` pasting at your cursor on Linux:
- **Wayland:** install `wtype` or `ydotool`
- **X11:** install `xdotool`
