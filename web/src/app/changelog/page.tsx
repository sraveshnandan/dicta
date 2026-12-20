import type { Metadata } from 'next';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';

export const metadata: Metadata = { title: 'Changelog — Dicta' };

export default function ChangelogPage() {
  return (
    <>
      <Navbar active="changelog" />
      <main className="section container" style={{ maxWidth: '820px', paddingTop: '48px' }}>
        <div className="eyebrow" style={{ marginBottom: '10px' }}>RELEASES</div>
        <h1 style={{ fontSize: 'clamp(32px,5vw,48px)', letterSpacing: '-0.03em', marginBottom: '32px' }}>Changelog</h1>
        <div className="feat-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span className="chip orange">v1.0.0 — INITIAL RELEASE</span>
            <span className="eyebrow">2026-12-20</span>
          </div>
          <h3>Dicta Desktop &amp; Web Launch</h3>
          <p style={{ marginBottom: '12px' }}>Cross-platform voice dictation for Linux, Windows, and macOS powered by Groq Whisper v3 Turbo and dynamic Groq chat models.</p>
          <ul style={{ paddingLeft: '18px', color: 'var(--ink-2)', fontSize: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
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
