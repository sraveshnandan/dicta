<img src="assets/icon.svg" width="64" height="64" alt="Dicta">

# Dicta

**Speak messy. Paste polished.**

Lightweight, cross-platform desktop voice dictation & AI cleanup for **Windows**, **macOS**, and **Linux**, powered by **Groq** (`whisper-large-v3-turbo` + Groq Chat Completions).

All speech-to-text and LLM cleanup run on Groq's cloud API using your own key—keeping local CPU and RAM usage minimal.

## Features

- **Global Hotkeys & System Tray:** Press `Ctrl+Shift+Space` (customizable) from any app to start/stop dictation; auto-pastes at your cursor (`Ctrl+V` / `Cmd+V`, and `Ctrl+Shift+V` in Linux terminals).
- **Always-Warm Mic & Whisper Mode:** Keep mic muted on standby for 0 ms capture start, and boost quiet speech with 3x gain + compressor.
- **Active-App Tone Matching:** Automatically adapts formatting for IDEs/terminals (`code`), email clients (`email`), and notes apps (`notes`).
- **History & Diff Inspector:** Split-pane history with `Cleaned | Raw | Changes` word-level diff, `"Why this result"` breakdown, and JSON/TXT export.
- **Personal Dictionary & Voice Snippets:** Teach custom spellings (injected into Whisper prompt hints) and expand spoken triggers.
- **Command Mode & Voice Commands:** Say `"Hey Dicta, make this concise"` on highlighted text, or say `"new line"`, `"new paragraph"`, `"press enter"`.
- **Multi-Language Pinning & Light/Dark Mode:** Pin up to 3 languages + English accuracy boost, with System/Light/Dark themes.

## Run Locally

```bash
npm install
npm run dev      # dev mode with hot-reload & DevTools
npm start        # production mode
npm test         # run unit & syntax tests
```

## Website (Next.js)

The promotional website & documentation live in [`web/`](web/):

```bash
cd web
npm install
npm run dev      # http://localhost:3000
npm run build    # static export to web/out/
```

## Build Releases (Windows, macOS, Linux)

```bash
npm run dist:linux   # AppImage + .deb in dist/
npm run dist:win     # Windows NSIS installer in dist/
npm run dist:mac     # macOS DMG in dist/
```

## License

MIT
