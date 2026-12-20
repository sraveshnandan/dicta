import type { Metadata } from 'next';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';

export const metadata: Metadata = { title: 'Privacy Policy — Dicta' };

export default function PrivacyPage() {
  return (
    <>
      <Navbar active="privacy" />
      <main className="section container" style={{ maxWidth: '820px', paddingTop: '48px' }}>
        <div className="eyebrow" style={{ marginBottom: '10px' }}>LEGAL &amp; PRIVACY</div>
        <h1 style={{ fontSize: 'clamp(32px,5vw,48px)', letterSpacing: '-0.03em', marginBottom: '14px' }}>Privacy Policy</h1>
        <p className="hero-desc" style={{ maxWidth: '600px', marginBottom: '32px' }}>Dicta is open-source desktop software with zero accounts, zero analytics, and zero middleman servers.</p>
        <div className="feat-card" style={{ marginBottom: '16px' }}><h3>1. Audio &amp; Transcription</h3><p>Audio is recorded only when you press your dictation shortcut or click Dictate. Clips are sent directly over HTTPS to Groq&apos;s API (<code>api.groq.com</code>) using your personal Groq API key and are never routed through any Dicta server.</p></div>
        <div className="feat-card" style={{ marginBottom: '16px' }}><h3>2. Local Storage &amp; API Key Encryption</h3><p>Your Groq API key is encrypted at rest using your operating system&apos;s credential store via Electron <code>safeStorage</code>. History, Notes, Dictionary, and Snippets are stored locally on your machine.</p></div>
        <div className="feat-card"><h3>3. No Telemetry or Tracking</h3><p>Dicta collects no usage telemetry, crash analytics, or personal identifiers. You can inspect or delete all local data anytime via <strong>Settings → Open Data Folder</strong>.</p></div>
      </main>
      <Footer />
    </>
  );
}
