import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import CleanupDemo from '../components/CleanupDemo';

const LANGUAGES: Array<[string, string]> = [
  ['বাংলা', 'BENGALI'],
  ['العربية', 'ARABIC'],
  ['ภาษาไทย', 'THAI'],
  ['中文', 'CHINESE (MANDARIN)'],
  ['한국어', 'KOREAN'],
  ['日本語', 'JAPANESE'],
  ['हिन्दी', 'HINDI'],
  ['اردو', 'URDU'],
  ['தமிழ்', 'TAMIL'],
  ['తెలుగు', 'TELUGU'],
  ['فارسی', 'PERSIAN'],
  ['Tiếng Việt', 'VIETNAMESE']
];

export default function HomePage() {
  return (
    <>
      <div className="announce">
        <span className="dot-orange" />
        <span>Dicta is open source for Linux, Windows &amp; macOS. Run from source or download on GitHub ↗</span>
      </div>

      <Navbar />

      <main>
        <section className="hero container">
          <div className="hero-meta">
            <span className="eyebrow"><span className="star-sm">*</span> VOICE DICTATION FOR DESKTOP</span>
            <span className="eyebrow">FREE · OPEN SOURCE · BYOK GROQ</span>
          </div>

          <h1 className="hero-title">
            Speak{' '}
            <span className="um-wrap">
              <span className="um-label">– FILLER</span>
              <span className="um-word">um,</span>
            </span>{' '}
            messy.<br />
            Paste polished<span className="accent-dot">.</span>
          </h1>

          <div className="hero-subrow">
            <p className="hero-desc">
              Press your shortcut and talk the way you think. Dicta tidies your words via Groq Whisper &amp; LLM cleanup and pastes them wherever your cursor is.
            </p>
            <div className="hero-ctas">
              <div className="cta-btns">
                <a href="https://github.com/sraveshnandan/dicta" target="_blank" rel="noreferrer" className="btn outline">View source ↗</a>
                <a href="#download" className="btn primary">Download Dicta</a>
              </div>
              <div className="eyebrow" style={{ marginTop: '10px' }}>LINUX · WINDOWS · MACOS · YOUR OWN GROQ KEY</div>
            </div>
          </div>

          <div className="fig-card" id="how-it-works">
            <div className="fig-grid">
              <div className="fig-top-label eyebrow">FIG. 1 — PRESS, SPEAK, PASTE</div>

              <div className="fig-left">
                <div className="demo-bar">
                  <div className="demo-bar-icon">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                      <line x1="12" y1="19" x2="12" y2="22" />
                    </svg>
                  </div>
                  <div className="demo-bars">
                    {Array.from({ length: 12 }).map((_, i) => <span key={i} />)}
                  </div>
                  <span className="demo-bar-text">Listening</span>
                  <span className="demo-bar-timer">00:07</span>
                  <span className="dot-orange" />
                </div>

                <div className="keycaps-row">
                  <div className="keycap-3d">Ctrl</div>
                  <span className="plus">+</span>
                  <div className="keycap-3d">Space</div>
                </div>
                <div className="eyebrow">PRESS TO TALK · RELEASE TO INSERT</div>
              </div>

              <div className="fig-right">
                <div className="mail-window">
                  <div className="mail-chrome">
                    <span>Re: Thursday — Mail</span>
                    <span>– &nbsp; □ &nbsp; ×</span>
                  </div>
                  <div className="mail-body">
                    <p className="mail-raw">
                      <span className="strike-red">um,</span> let&apos;s meet at <span className="strike-red">two… actually, make that</span> three. just a quick coffee?
                    </p>
                    <div className="eyebrow mail-arrow">↓ CLEANED VIA GROQ</div>
                    <p className="mail-clean">
                      Let&apos;s meet at 3.<br />
                      Just a quick coffee?<span className="cursor-bar" />
                    </p>
                    <div className="chips-row">
                      <span className="chip orange">● BACKTRACK 2 → 3</span>
                      <span className="chip">● FILLER REMOVED</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="fig-footer">
              <span>STT <strong>WHISPER V3 TURBO</strong></span>
              <span>CLEANUP <strong>GROQ LLM</strong></span>
              <span>LATENCY <strong>&lt;700MS</strong> <span className="dot-orange" /></span>
            </div>
          </div>
        </section>

        <section className="section container">
          <div className="section-bar">
            <span className="eyebrow">02 — CLEANUP</span>
            <span className="eyebrow">DICTA DESKTOP</span>
          </div>
          <div className="split-head">
            <h2>Say it your way.<br />We&apos;ll tidy up.</h2>
            <p className="section-desc">
              After recognition, Dicta removes hesitations, applies your corrections, formats lists, and matches your active app&apos;s tone. Raw mode keeps every word.
            </p>
          </div>
          <CleanupDemo />
        </section>

        <section className="section container" id="features">
          <div className="section-bar">
            <span className="eyebrow">03 — FEATURES</span>
            <span className="eyebrow">BUILT FOR SPEED</span>
          </div>
          <div className="split-head">
            <h2>Everything you need<br />at your cursor.</h2>
            <p className="section-desc">Lightweight Electron shell paired with Groq&apos;s fastest Whisper and LLM endpoints—so your local RAM stays free.</p>
          </div>
          <div className="features-grid">
            <div className="feat-card"><div className="eyebrow">01 · ZERO LATENCY</div><h3>Always-Warm Mic</h3><p>Keep your microphone muted on standby for instant 0 ms capture start whenever you press your global hotkey.</p></div>
            <div className="feat-card"><div className="eyebrow">02 · QUIET SPACES</div><h3>Whisper Mode</h3><p>3x Web Audio gain with a dynamics compressor amplifies soft speech cleanly without clipping in shared offices.</p></div>
            <div className="feat-card"><div className="eyebrow">03 · CONTEXT-AWARE</div><h3>Active-App Tone</h3><p>Automatically detects IDEs, email clients, and notes apps across Linux, Windows, and macOS to match formatting.</p></div>
            <div className="feat-card"><div className="eyebrow">04 · VOCABULARY</div><h3>Personal Dictionary</h3><p>Teach Dicta names, acronyms, and code terms—injected directly into Whisper prompt biasing.</p></div>
            <div className="feat-card"><div className="eyebrow">05 · EXPANSIONS</div><h3>Voice Snippets</h3><p>Speak a short trigger like &quot;my calendar&quot; or &quot;office address&quot; to insert a full saved template.</p></div>
            <div className="feat-card"><div className="eyebrow">06 · TRANSPARENCY</div><h3>History &amp; Diff</h3><p>Inspect raw vs. cleaned text, word-level red/green diffs, and why each edit was made.</p></div>
          </div>
        </section>

        <section className="section container" id="privacy">
          <div className="privacy-card">
            <div className="eyebrow" style={{ color: '#a3a39e' }}>04 — PRIVACY</div>
            <h2 style={{ color: '#faf9f6', margin: '12px 0 10px' }}>Your voice stays under your control.</h2>
            <p style={{ color: '#b8b7b0', maxWidth: '520px', marginBottom: '26px' }}>
              No Dicta account, no middleman proxy, and no tracking. Audio goes straight from your PC to Groq using your own API key.
            </p>
            <div className="privacy-list">
              <div className="priv-row"><span className="priv-check">✓</span><div><strong>Bring your own Groq key</strong><div className="priv-sub">Encrypted locally at rest with Electron safeStorage.</div></div></div>
              <div className="priv-row"><span className="priv-check">✓</span><div><strong>No account required</strong><div className="priv-sub">Download, paste your key, and dictate in two minutes.</div></div></div>
              <div className="priv-row"><span className="priv-check">✓</span><div><strong>Zero telemetry</strong><div className="priv-sub">History, dictionary, notes, and snippets stay in your local userData folder.</div></div></div>
              <div className="priv-row"><span className="priv-check">✓</span><div><strong>28,000s daily quota tracker</strong><div className="priv-sub">Live 24-hour usage bar built right into the Home hub.</div></div></div>
            </div>
          </div>
        </section>

        <section className="section container" id="languages">
          <div className="section-bar">
            <span className="eyebrow">05 — LANGUAGES</span>
            <span className="eyebrow">WHISPER V3 TURBO</span>
          </div>
          <div className="split-head">
            <h2>Your words,<br />your language.</h2>
            <p className="section-desc">Pin up to three languages in Settings, or switch on English-only accuracy boost for single-language speed.</p>
          </div>
          <div className="lang-showcase">
            {LANGUAGES.map(([native, label]) => (
              <div key={label} className="lang-cell">
                <div className="ln">{native}</div>
                <div className="eyebrow">{label}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="section container" id="download">
          <div className="section-bar">
            <span className="eyebrow">06 — DOWNLOAD</span>
            <span className="eyebrow">CROSS-PLATFORM</span>
          </div>
          <div className="split-head">
            <h2>Get Dicta for<br />your desktop.</h2>
            <p className="section-desc">Lightweight installers with zero local model downloads required.</p>
          </div>
          <div className="dl-grid">
            <div className="feat-card"><div className="eyebrow">LINUX · X64</div><h3>AppImage / .deb</h3><p>Native Hyprland/Wayland (wtype + wl-copy) &amp; X11 (xdotool) support.</p><a href="https://github.com/sraveshnandan/dicta/releases" target="_blank" rel="noreferrer" className="btn primary sm" style={{ marginTop: '12px' }}>Dicta-1.0.0.AppImage</a></div>
            <div className="feat-card"><div className="eyebrow">WINDOWS · 10 &amp; 11</div><h3>NSIS Installer</h3><p>One-click user install with global shortcut and automatic Ctrl+V cursor paste.</p><a href="https://github.com/sraveshnandan/dicta/releases" target="_blank" rel="noreferrer" className="btn outline sm" style={{ marginTop: '12px' }}>Dicta-Setup-1.0.0.exe</a></div>
            <div className="feat-card"><div className="eyebrow">MACOS · UNIVERSAL</div><h3>DMG Package</h3><p>Apple Events Cmd+V auto-paste and native menu bar tray support.</p><a href="https://github.com/sraveshnandan/dicta/releases" target="_blank" rel="noreferrer" className="btn outline sm" style={{ marginTop: '12px' }}>Dicta-1.0.0.dmg</a></div>
          </div>
        </section>

        <section className="section container" id="faq">
          <div className="section-bar">
            <span className="eyebrow">07 — QUESTIONS</span>
            <span className="eyebrow">FAQ</span>
          </div>
          <h2>Questions, answered.</h2>
          <div className="faq-list" style={{ marginTop: '20px' }}>
            <details className="faq-item" open><summary>Do I need an expensive GPU or large local model?</summary><p>No. Dicta runs Whisper v3 Turbo and LLM cleanup through your Groq API key, keeping local CPU and RAM usage minimal.</p></details>
            <details className="faq-item"><summary>How do I get a Groq API key?</summary><p>Create a free key at console.groq.com/keys, paste it into Dicta Settings, and click Verify Key.</p></details>
            <details className="faq-item"><summary>Does it work in terminals, browsers, and code editors?</summary><p>Yes. Dicta detects terminals on Linux to send Ctrl+Shift+V automatically and uses Ctrl+V / Cmd+V everywhere else.</p></details>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
