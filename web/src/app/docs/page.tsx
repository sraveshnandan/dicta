import type { Metadata } from 'next';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';

export const metadata: Metadata = { title: 'Documentation — Dicta' };

export default function DocsPage() {
  return (
    <>
      <Navbar active="docs" />
      <main className="section container" style={{ maxWidth: '820px', paddingTop: '48px' }}>
        <div className="eyebrow" style={{ marginBottom: '10px' }}>DOCUMENTATION</div>
        <h1 style={{ fontSize: 'clamp(32px,5vw,48px)', letterSpacing: '-0.03em', marginBottom: '12px' }}>Quickstart &amp; Setup</h1>
        <p className="hero-desc" style={{ maxWidth: '600px', marginBottom: '36px' }}>
          Get Dicta running on Linux, Windows, or macOS in under two minutes using your own Groq API key.
        </p>

        <div className="feat-card" style={{ marginBottom: '16px' }}><div className="eyebrow">STEP 01</div><h3>Create a free Groq API Key</h3><p>Visit <strong>console.groq.com/keys</strong>, create an API key (<code>gsk_...</code>), and paste it into <strong>Settings → General &amp; API</strong>. Click <strong>Verify Key</strong> to confirm access to Whisper v3 Turbo and your available Groq chat models.</p></div>
        <div className="feat-card" style={{ marginBottom: '16px' }}><div className="eyebrow">STEP 02</div><h3>Global Shortcuts &amp; Auto-Paste</h3><p>Default dictation shortcut is <code>Ctrl+Shift+Space</code> (customize anytime in <strong>Settings → Shortcuts</strong>). On Linux Wayland/Hyprland, Dicta uses <code>wl-copy</code> + <code>wtype</code> (<code>Ctrl+Shift+V</code> in terminals, <code>Ctrl+V</code> everywhere else).</p></div>
        <div className="feat-card" style={{ marginBottom: '16px' }}><div className="eyebrow">STEP 03</div><h3>Command Mode &amp; Voice Commands</h3><p>Highlight text and say <em>&quot;Hey Dicta, make this more concise&quot;</em> to rewrite your selection in place. You can also say <em>&quot;new line&quot;</em>, <em>&quot;new paragraph&quot;</em>, or <em>&quot;press enter&quot;</em> at the end of any dictation.</p></div>
        <div className="feat-card"><div className="eyebrow">STEP 04</div><h3>Always-Warm Mic, Whisper Mode &amp; Auto-Tone</h3><p>Enable <strong>Always-Warm Mic</strong> for 0 ms capture start, <strong>Whisper Mode</strong> for 3x boosted quiet speech, and <strong>Auto-Tone Matching</strong> so Dicta automatically adapts formatting for IDEs, email clients, and notes apps.</p></div>
      </main>
      <Footer />
    </>
  );
}
