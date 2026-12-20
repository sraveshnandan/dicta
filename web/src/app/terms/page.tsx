import type { Metadata } from 'next';
import Navbar from '../../components/Navbar';
import Footer from '../../components/Footer';

export const metadata: Metadata = { title: 'Terms of Service — Dicta' };

export default function TermsPage() {
  return (
    <>
      <Navbar />
      <main className="section container" style={{ maxWidth: '820px', paddingTop: '48px' }}>
        <div className="eyebrow" style={{ marginBottom: '10px' }}>LEGAL</div>
        <h1 style={{ fontSize: 'clamp(32px,5vw,48px)', letterSpacing: '-0.03em', marginBottom: '14px' }}>Terms of Service</h1>
        <p className="hero-desc" style={{ maxWidth: '600px', marginBottom: '32px' }}>Dicta is open-source software distributed under the MIT License.</p>
        <div className="feat-card" style={{ marginBottom: '16px' }}><h3>1. Open Source License (MIT)</h3><p>You are free to use, modify, and distribute Dicta in accordance with the MIT License included in the repository.</p></div>
        <div className="feat-card" style={{ marginBottom: '16px' }}><h3>2. Bring Your Own API Key</h3><p>Dicta connects directly to Groq using your own API key. Your usage of Groq&apos;s API is subject to Groq&apos;s terms of service and rate limits.</p></div>
        <div className="feat-card"><h3>3. Disclaimer of Warranty</h3><p>The software is provided &quot;as is&quot;, without warranty of any kind. Always review dictated text before sending sensitive communications.</p></div>
      </main>
      <Footer />
    </>
  );
}
