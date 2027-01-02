import type { Metadata } from 'next';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';

export const metadata: Metadata = { title: 'Changelog — Dicta' };

export default function ChangelogPage() {
  return (
    <>
      <Navbar active="changelog" />
      <main className="doc-page container" style={{ maxWidth: '820px' }}>
        <div className="eyebrow" style={{ marginBottom: '10px' }}>RELEASES</div>
        <h1>Changelog</h1>

        <div className="doc-card" style={{ marginTop: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="hero-pill-badge">v1.5.0 - LATEST</span>
            <span className="eyebrow">2027-01-02</span>
          </div>
          <h3>Apple Liquid Glass Pill, 3-Way Engine Routing, Local LLM Polish &amp; Notion-Style Notes</h3>
          <p style={{ marginBottom: '12px' }}>
            Full on-device AI transparency, local LLM semantic cleanup, 1-click Auto Voice Notes with Notion-style Markdown &amp; slash commands, responsive container-query UI, and trusted release verification.
          </p>
          <ul>
            <li><strong>TinyASR Provenance &amp; Apple Liquid Glass Pill:</strong> Added <code>ON-DEVICE · TINYASR</code> / <code>GROQ</code> provenance chips in History, live on-device badge in the refractive Apple Liquid Glass floating pill, and a 3-way <strong>Engine Routing Mode</strong> (<code>Auto</code> | <code>Groq</code> | <code>On-Device</code>).</li>
            <li><strong>Local LLM Semantic Polish:</strong> Connect loopback-enforced Ollama, LM Studio, or <code>llama.cpp</code> (<code>127.0.0.1</code> / <code>localhost</code>) for offline AI Cleanup, Prompt Architect, and Auto Voice Note structuring.</li>
            <li><strong>1-Click Auto Voice Note &amp; Notion-Style Notes Canvas:</strong> Press <strong>Auto Note</strong> to speak naturally and extract a structured title, summary, and <code>- [ ]</code> action items. Write or edit in a Master-Detail canvas with <strong><code>/</code> Slash Command IntelliSense</strong> (<code>/h1</code>, <code>/todo</code>, <code>/code</code>, <code>/table</code>, <code>/callout</code>, <code>/meeting</code>), dual <strong>View / Edit</strong> modes, interactive checkboxes, and GFM table/callout/nested-list rendering.</li>
            <li><strong>Window-Adaptive Responsive UI &amp; Trusted Release Pipeline:</strong> Added container-query breakpoints for fullscreen, split-screen tiling, and compact windows, plus macOS Hardened Runtime entitlements, <code>SHA256SUMS</code>, SLSA build provenance (<code>actions/attest-build-provenance@v2</code>), SignPath Windows signing workflow, and AUR/Homebrew/Winget manifests.</li>
          </ul>
        </div>

        <div className="doc-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="hero-pill-badge">v1.4.2</span>
            <span className="eyebrow">2027-01-01</span>
          </div>
          <h3>TinyASR On-Device Streaming (75+ Languages), Strengthened Onboarding &amp; Platform Fixes</h3>
          <p style={{ marginBottom: '12px' }}>
            100% on-device WebAssembly streaming across 37 language packs, zero-blocker onboarding diagnostics, and cross-platform polish.
          </p>
          <ul>
            <li><strong>TinyASR On-Device Streaming (37 Packs / 75+ Languages):</strong> Integrated Telegram&apos;s Apache-2.0 <code>tinyasr.wasm</code> offline streaming engine with 37 language packs, automatic language-to-pack matching, and deterministic offline cleanup fallback.</li>
            <li><strong>Strengthened Onboarding Wizard:</strong> Added OS auto-paste/permission diagnostics and mic error guidance in Step 1, 37-pack TinyASR setup in Step 2, offline-capable Step 4 practice, and dark-mode step badge contrast fix.</li>
            <li><strong>Cross-Platform &amp; Privacy Fixes:</strong> Fixed landing OS download detection, Incognito/offline isolation, macOS Accessibility trust checks &amp; <code>⌘</code> keycaps, honest <code>Copied</code> vs <code>Inserted</code> pill status, and Prompt Architect mode parity.</li>
          </ul>
        </div>

        <div className="doc-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="hero-pill-badge">v1.4.1</span>
            <span className="eyebrow">2026-12-31</span>
          </div>
          <h3>AudioWorklet 16kHz PCM Capture, Cleanup Intensity &amp; Cross-Platform Hold-to-Talk</h3>
          <p style={{ marginBottom: '12px' }}>
            CSP-safe 16kHz WAV capture, configurable AI polish intensity, offline deterministic cleanup, and rock-solid Hold-to-Talk &amp; auto-paste across Linux, Windows, and macOS.
          </p>
          <ul>
            <li><strong>AudioWorklet 16kHz PCM Capture &amp; Cleanup Intensity:</strong> Replaced deprecated <code>ScriptProcessorNode</code> with a CSP-safe <code>AudioWorklet</code> 16kHz WAV encoder (fixing the RIFF <code>fmt </code> header), added <strong>Light / Balanced / Rewrite</strong> cleanup intensity controls, deterministic offline cleanup, and disk-persisted failed audio recovery.</li>
            <li><strong>Cross-Platform Hold-to-Talk &amp; Auto-Paste Reliability:</strong> Fixed Hyprland Lua press/release keybinds (<code>hl.bind</code> + <code>release = true</code>) and native <code>hl.dsp.send_shortcut</code> paste, warm Windows PowerShell worker synchronization (<code>READY</code> / <code>ENTER</code> / <code>CTX</code>), comma-safe macOS active window detection, and <code>450ms</code> clipboard-restore safety.</li>
            <li><strong>Notes Markdown Export &amp; Project Term Importer:</strong> Export notes directly as <code>.md</code> and scan local repositories to populate technical Dictionary terms in one click.</li>
          </ul>
        </div>

        <div className="doc-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="hero-pill-badge">v1.4.0</span>
            <span className="eyebrow">2026-12-27</span>
          </div>
          <h3>Dicta MCP Server &amp; CLI, Direct 16kHz PCM Capture &amp; Dynamic Snippets</h3>
          <p style={{ marginBottom: '12px' }}>
            Connect coding agents directly to your voice context, cut stop-to-upload latency, and expand live variables inside Snippets.
          </p>
          <ul>
            <li><strong>Dicta MCP Server &amp; CLI (<code>dicta mcp</code>):</strong> Zero-dependency stdio MCP server and CLI exposing <code>dicta_get_recent_dictations</code>, <code>dicta_list_notes</code>, <code>dicta_search_history</code>, and <code>dicta_get_style_profile</code> to Claude Code, Cursor, and T3 Code, with 1-click config copy in Settings.</li>
            <li><strong>Direct 16kHz Mono PCM Ring Buffer:</strong> Encodes 16kHz WAV synchronously on stop without waiting for MediaRecorder container finalization, cutting stop-to-paste latency while keeping 100% of AI Polish.</li>
            <li><strong>Dynamic Snippet Variables:</strong> Snippets now expand <code>{`{{date}}`}</code>, <code>{`{{time}}`}</code>, <code>{`{{datetime}}`}</code>, <code>{`{{app}}`}</code>, and <code>{`{{clipboard}}`}</code> automatically.</li>
            <li><strong>Interactive Landing Page &amp; Fumadocs Portal:</strong> Redesigned homepage featuring a tactile hardware pipeline (<code>#how-it-works</code>), 2D canvas dictation machine console, dot-matrix telemetry showcase, WebGL2 refractive <code>$0</code> lens, Before/After divider wipe, sticky workflow cards, Markdown legal pages (<code>/privacy</code>, <code>/terms</code>), and a full Fumadocs <code>/docs</code> portal with interactive architecture diagrams.</li>
          </ul>
        </div>

        <div className="doc-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="hero-pill-badge">v1.3.4</span>
            <span className="eyebrow">2026-12-26</span>
          </div>
          <h3>Apple Glass Pill, Animated Filler-Word Removal, Local-First Setup &amp; Zero-Loss Reliability</h3>
          <p style={{ marginBottom: '12px' }}>
            Smoother real-time transcription, Apple frosted glass visuals, and resilient cloud/offline failover.
          </p>
          <ul>
            <li><strong>Apple Glass Floating Pill &amp; Blended Scrollbars:</strong> Added frosted glass blur, specular top-edge highlights, ambient shadows, native OS typography, and ultra-thin translucent scrollbars across the app.</li>
            <li><strong>Word-by-Word Streaming &amp; Filler-Word Removal:</strong> Live partial transcripts stream word-by-word with a sweeping strikethrough and collapse animation on spoken filler words (<code>um</code>, <code>uh</code>, <code>basically</code>, etc.).</li>
            <li><strong>Zero-Loss Groq Reliability:</strong> Added HTTP <code>429</code>/<code>5xx</code> retries, automatic <code>whisper-large-v3-turbo</code> to <code>whisper-large-v3</code> fallback, full offline rescue, actionable pill errors, and <strong>Retry Audio</strong> recovery.</li>
            <li><strong>Local-First Onboarding &amp; Pre-Warmed Latency:</strong> Setup Wizard now lets users install a local offline model in one click with no API key required, plus background TLS/model pre-warming on recording start and <code>1.2s</code> silence auto-stop.</li>
          </ul>
        </div>

        <div className="doc-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="hero-pill-badge">v1.3.3</span>
            <span className="eyebrow">2026-12-26</span>
          </div>
          <h3>Prompt Architect, Voice Actions, Browser-Tab Rules &amp; Responsive Quarter-Screen UI</h3>
          <p style={{ marginBottom: '12px' }}>
            Major workflow automation, multilingual intelligence, and responsive layout polish across every window size.
          </p>
          <ul>
            <li><strong>Prompt Architect Mode:</strong> New <strong>Architect</strong> style mode turns spoken engineering ideas into structured prompts (Goal, Context, Constraints) for coding agents like Cursor, Claude Code, and T3 Code.</li>
            <li><strong>Voice Actions &amp; Webhooks:</strong> Configure spoken trigger prefixes (e.g. <code>Log task: ...</code>) to append to Markdown files, POST JSON to webhooks, or execute local scripts.</li>
            <li><strong>Browser-Tab Rules, Code-Switching &amp; Adaptive Style Memory:</strong> Added 1-click presets (GitHub PR, Gmail, Linear, Slack/Discord), bilingual code-switching preservation for 2+ pinned languages, and automatic style learning from History mode switches.</li>
            <li><strong>Responsive Snap Layout &amp; Search Bar Fix:</strong> Fixed search icon padding overlap in History, Dictionary, and Snippets, and polished all views and modals for quarter-screen (<code>360x520</code>), half-screen, and short-height Windows snap layouts.</li>
          </ul>
        </div>

        <div className="doc-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="hero-pill-badge">v1.3.2</span>
            <span className="eyebrow">2026-12-25</span>
          </div>
          <h3>Live Rolling Preview, Bot-Free Meeting Capture, 1-Click Offline Engine &amp; Warm Windows Paste</h3>
          <p style={{ marginBottom: '12px' }}>
            Major speed, offline-readiness, and meeting-capture upgrades across desktop.
          </p>
          <ul>
            <li><strong>Live Rolling Preview While Speaking:</strong> Streams partial Whisper transcripts into the expanded floating pill every ~2.4s before final AI polish and paste.</li>
            <li><strong>Bot-Free Meeting Capture (Mic + System Audio):</strong> Record both your microphone and system loopback audio directly in <strong>Notes</strong> with zero meeting bots.</li>
            <li><strong>1-Click Offline Engine Installer:</strong> Auto-downloads and configures <code>whisper-cli</code> alongside hardware-recommended GGML models.</li>
            <li><strong>Warm Windows Input Worker &amp; Zero-Click Auto-Updates:</strong> Persistent Windows paste/selection worker cuts ~300ms cold-start delay, and updates download automatically in the background with a Restart banner.</li>
          </ul>
        </div>

        <div className="doc-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="hero-pill-badge">v1.3.1</span>
            <span className="eyebrow">2026-12-25</span>
          </div>
          <h3>Branded Windows Installer, Background Pill Timer &amp; Offline Model Downloader</h3>
          <p style={{ marginBottom: '12px' }}>
            Polished Windows experience, reliable background recording timer, and hardware-aware local model downloads.
          </p>
          <ul>
            <li><strong>Windows NSIS Installer &amp; OS Identity:</strong> Multi-step installer with Privacy Policy &amp; MIT License agreement, custom install directory picker, multi-size <code>icon.ico</code>, proper Taskbar &amp; Notification Center branding (<code>app.dicta.dictation</code>), and GitHub Star finish link.</li>
            <li><strong>Background Pill Timer Fix:</strong> Disabled renderer background throttling and added an interval timer so the floating pill clock, waveform, and silence auto-stop keep ticking when minimized or closed to tray.</li>
            <li><strong>Hardware-Aware Offline Model Downloader:</strong> Auto-recommends the best GGML model (<code>tiny.en</code>, <code>base.en</code>, <code>base</code>, or <code>small.en</code>) for your OS &amp; RAM with 1-click download progress and Browse pickers.</li>
            <li><strong>Quit Control &amp; Auto-Update Check:</strong> Added <strong>Quit Dicta</strong> in the sidebar &amp; Command Palette, plus automatic startup update checks on packaged builds.</li>
          </ul>
        </div>

        <div className="doc-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="hero-pill-badge">v1.3.0</span>
            <span className="eyebrow">2026-12-24</span>
          </div>
          <h3>macOS-Grade UI Redesign, Pikaicons, ⌘K Palette &amp; Usability</h3>
          <p style={{ marginBottom: '12px' }}>
            Complete desktop UI polish with Pikaicons, Command Palette, responsive split-screen/mobile layouts, and hands-free dictation upgrades.
          </p>
          <ul>
            <li><strong>Redesigned Desktop Hub &amp; Pikaicons:</strong> Unified topbar, macOS vibrancy sidebar, original Dicta logo across collapsed/expanded states, categorized Settings tabs (<strong>General &amp; API</strong>, <strong>AI &amp; Behavior</strong>, <strong>Shortcuts</strong>, <strong>Languages</strong>), and 38 locally bundled Pikaicons across all views &amp; the floating capsule pill.</li>
            <li><strong>Highlight &amp; Speak + Expandable Context Pill:</strong> Highlight text in any app and speak edit instructions (e.g. <em>&quot;make this shorter&quot;</em>, <em>&quot;fix grammar&quot;</em>) while the floating pill expands to preview your selected text.</li>
            <li><strong>Audio File Transcription, Learn Word &amp; Incognito Mode:</strong> Drag-and-drop <code>.mp3/.wav/.m4a/.webm</code> transcription in Notes, 1-click <em>Learn Word</em> from History diffs, persistent HTTP keep-alive for lower Groq latency, and Incognito Mode to skip saving local history.</li>
            <li><strong>⌘K / Ctrl+K Command Palette &amp; Responsive Layout:</strong> Keyboard-driven quick navigation, Light/Dark quick toggle, auto-collapsing icon rail (<code>641px–820px</code>), and slide-over mobile drawer (<code>≤640px</code>).</li>
            <li><strong>Restore Previous Clipboard:</strong> Snapshots your clipboard before auto-pasting and restores it right after paste completes.</li>
            <li><strong>Auto-Stop on Silence (VAD):</strong> Hands-free recording automatically stops and pastes after 1.8s of trailing silence once speech is detected.</li>
            <li><strong>History &quot;Re-run as…&quot;:</strong> Re-format any past dictation into Clean, Email, Code, or Notes with one click without re-speaking.</li>
            <li><strong>Export / Import Backup &amp; Notes Counter:</strong> Portable JSON backup for Dictionary, Snippets, Custom Modes, and Settings (API key excluded), plus live word/character count in Notes.</li>
          </ul>
        </div>

        <div className="doc-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="hero-pill-badge">v1.2.0</span>
            <span className="eyebrow">2026-12-22</span>
          </div>
          <h3>Auto-Updater, Hold-to-Talk, Long-Form Chunking &amp; Offline Fallback</h3>
          <p style={{ marginBottom: '12px' }}>
            Seamless in-app updates, push-to-talk on Wayland, multi-chunk meeting transcription, and opt-in local fallback.
          </p>
          <ul>
            <li><strong>In-App Auto-Updater:</strong> Check, download, and install GitHub Releases directly from Settings via <code>electron-updater</code>.</li>
            <li><strong>Hold-to-Talk (Hyprland / Wayland):</strong> Hold your dictate key to record and release to paste immediately via Hyprland <code>bind</code> + <code>bindr</code>.</li>
            <li><strong>Long-Form Meeting Chunking:</strong> Automatically splits &gt;20 MB WAV recordings into valid RIFF chunks and stitches transcripts before summarization.</li>
            <li><strong>Opt-In Offline Fallback:</strong> Configure a local <code>whisper.cpp</code> CLI binary and GGML model in Settings for offline transcription.</li>
          </ul>
        </div>

        <div className="doc-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="hero-pill-badge">v1.1.0</span>
            <span className="eyebrow">2026-12-22</span>
          </div>
          <h3>Screen Context, 1-Click Translation, Custom Modes &amp; AI Notetaker</h3>
          <p style={{ marginBottom: '12px' }}>
            Major workflow upgrade inspired by top dictation tools, built without adding local GPU or binary bloat.
          </p>
          <ul>
            <li><strong>Screen &amp; Code Context Awareness:</strong> Reads highlighted screen text and active window title in parallel with Whisper so variable names, file paths, and proper nouns are spelled accurately.</li>
            <li><strong>Translate Speech to English:</strong> Speak in any supported language and paste polished English via Groq <code>/audio/translations</code>.</li>
            <li><strong>Custom Modes &amp; App Rules:</strong> Create reusable custom cleanup prompts and auto-match them to specific app names (e.g. GitHub, Slack, Gmail).</li>
            <li><strong>AI Meeting Notetaker Summarizer:</strong> One-click <em>Summarize &amp; Action Items</em> in Notes converts raw meeting notes into structured Summary, Key Decisions, and Action Items.</li>
            <li><strong>Bluetooth Mic Guard:</strong> Detects Bluetooth/AirPods headsets and recommends Always-Warm Mic to prevent activation lag.</li>
          </ul>
        </div>

        <div className="doc-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
            <span className="hero-pill-badge">v1.0.0 — INITIAL RELEASE</span>
            <span className="eyebrow">2026-12-20</span>
          </div>
          <h3>Dicta Desktop &amp; Web Launch</h3>
          <p style={{ marginBottom: '12px' }}>
            Cross-platform voice dictation for Linux, Windows, and macOS powered by Groq Whisper v3 Turbo and dynamic Groq chat models.
          </p>
          <ul>
            <li>Light &amp; Dark mode support across the desktop Hub and website.</li>
            <li>Collapsible sidebar, 3-card dot-matrix stats, and 28,000s/day rolling quota bar.</li>
            <li>Split-pane History with word-level diff &amp; &quot;Why this result&quot; inspector.</li>
            <li>Always-Warm Mic, Whisper Mode (3x gain + compressor), and Active-App Tone Matching.</li>
            <li>Multi-language 3-pin selector, Personal Dictionary Whisper biasing, Snippets, and 6-step Setup Wizard.</li>
          </ul>
        </div>
      </main>
      <Footer />
    </>
  );
}
