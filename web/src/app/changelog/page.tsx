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
            <span className="hero-pill-badge">v1.3.0 — LATEST</span>
            <span className="eyebrow">2026-12-23</span>
          </div>
          <h3>Clipboard Restore, Silence Auto-Stop, History Re-run &amp; Backups</h3>
          <p style={{ marginBottom: '12px' }}>
            Everyday usability upgrades for hands-free dictation, zero clipboard loss, and portable backups.
          </p>
          <ul>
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
