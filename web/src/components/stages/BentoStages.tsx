'use client';
import { useEffect, useState } from 'react';
import {
  Search,
  Mic,
  Lock,
  EyeOff,
  HardDrive,
  ShieldCheck,
  Check,
  Sparkles,
  Hash,
  Terminal,
  MessageSquare,
  Mail,
  FileText,
} from 'lucide-react';
import { Reveal } from '../Reveal';

const APPS = [
  { id: 't3-code', name: 't3-code', desc: 'Technical · camelCase & CLI flags', tone: 'Tech', count: 3, icon: Terminal },
  { id: 'slack', name: 'slack-team', desc: 'Casual · friendly, concise sentences', tone: 'Casual', count: 2, icon: MessageSquare },
  { id: 'gmail', name: 'gmail-drafts', desc: 'Formal · structured paragraphs', tone: 'Formal', count: 1, icon: Mail },
  { id: 'terminal', name: 'terminal', desc: 'Raw · literal commands & flags', tone: 'Raw', icon: Hash },
  { id: 'obsidian', name: 'obsidian-notes', desc: 'Concise · bulleted action items', tone: 'Notes', icon: FileText },
];

const SEARCH_PHRASES = ['Hyprland, Groq', 'whisper-large-v3', 'PostgreSQL, Rust'];

export function BentoSection() {
  const [selectedApp, setSelectedApp] = useState('t3-code');
  const [hoverLocked, setHoverLocked] = useState(false);
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [toggles, setToggles] = useState({
    byok: true,
    zeroStore: true,
    localHistory: false,
    wavBuffer: true,
  });

  // Gentle auto-highlight sweep on Card 1 (pauses when user interacts)
  useEffect(() => {
    if (hoverLocked) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => {
      setSelectedApp((cur) => {
        const idx = APPS.findIndex((a) => a.id === cur);
        return APPS[(idx + 1) % APPS.length].id;
      });
    }, 2400);
    return () => clearInterval(id);
  }, [hoverLocked]);

  // Subtle search query cycle on Card 3
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => {
      setPhraseIdx((i) => (i + 1) % SEARCH_PHRASES.length);
    }, 3200);
    return () => clearInterval(id);
  }, []);

  const toggleKey = (key: keyof typeof toggles) => {
    setToggles((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section id="features" className="section">
      <div className="container">
        <Reveal>
          <div className="section-head center">
            <h2 className="h2">Built for speed that<br />stays out of your way</h2>
            <p className="lead">
              Always-warm audio capture, Whisper prompt biasing, and active-app tone matching work together so every word lands right where your cursor sits.
            </p>
          </div>
        </Reveal>

        {/* Row 1: 2 Equal-Height Large Bento Cards */}
        <div className="bento-grid-2">
          {/* Card 1: Active-App Tone Matching */}
          <Reveal delay={40} className="bento-reveal">
            <div className="bento-card">
              <div className="bento-stage bento-stage-panel fade-bottom">
                <div
                  className="mini-app-list-clean"
                  onMouseEnter={() => setHoverLocked(true)}
                  onMouseLeave={() => setHoverLocked(false)}
                >
                  {APPS.map((app) => {
                    const Icon = app.icon;
                    const active = selectedApp === app.id;
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onMouseEnter={() => setSelectedApp(app.id)}
                        onClick={() => setSelectedApp(app.id)}
                        className={`mini-app-row-clean ${active ? 'active' : ''}`}
                      >
                        <span className="mini-app-ic-box">
                          <Icon size={12} />
                        </span>
                        <div className="mini-app-mid">
                          <div className="mini-app-name">{app.name}</div>
                          <div className="mini-app-desc">{app.desc}</div>
                        </div>
                        <div className="mini-app-right">
                          <span className="mini-tone-badge">{app.tone}</span>
                          {app.count && <span className="mini-count">{app.count}</span>}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="bento-copy">
                <h3 className="h3">Tone matched to every app</h3>
                <p className="muted">
                  Dicta detects your focused window on Linux, Windows, and macOS and adapts punctuation, formatting, and tone automatically.
                </p>
              </div>
            </div>
          </Reveal>

          {/* Card 2: AI Cleanup & Backtrack Removal */}
          <Reveal delay={110} className="bento-reveal">
            <div className="bento-card">
              <div className="bento-stage bento-stage-panel">
                <div className="mini-thread-clean">
                  <div className="mini-thread-row">
                    <span className="mini-avatar">S</span>
                    <div className="mini-msg-body">
                      <div className="mini-msg-head">
                        <span>Raw Voice</span>
                        <span className="mini-time">00:05</span>
                      </div>
                      <p className="mini-raw-text">
                        <span className="strike">Um,</span> let&apos;s ship the Linux build at{' '}
                        <span className="strike">two... actually, make that</span> three PM.
                      </p>
                    </div>
                  </div>

                  <div className="mini-thread-row">
                    <span className="mini-avatar accent">D</span>
                    <div className="mini-msg-body">
                      <div className="mini-msg-head">
                        <span>Dicta Cleanup</span>
                        <span className="mini-time">320ms</span>
                      </div>
                      <p className="mini-clean-text">
                        Let&apos;s ship the Linux build at 3:00 PM.
                      </p>
                    </div>
                  </div>

                  <div className="mini-outcome-pill animated-pill">
                    <Check size={12} />
                    <span>Pasted cleanly · Backtrack resolved</span>
                  </div>
                </div>
              </div>
              <div className="bento-copy">
                <h3 className="h3">Say it messy, paste it polished</h3>
                <p className="muted">
                  Hesitations, filler words, and mid-sentence self-corrections are stripped automatically—or toggle Raw Mode to keep every word.
                </p>
              </div>
            </div>
          </Reveal>
        </div>

        {/* Row 2: 3 Equal-Height Compact Bento Cards */}
        <div className="bento-grid-3">
          {/* Card 3: Dictionary & Whisper Prompt Biasing */}
          <Reveal delay={40} className="bento-reveal">
            <div className="bento-card">
              <div className="bento-stage compact bento-stage-panel fade-bottom">
                <div className="mini-dict">
                  <div className="mini-search-bar">
                    <Search size={13} />
                    <span key={phraseIdx} className="mini-search-typed">
                      {SEARCH_PHRASES[phraseIdx]}
                    </span>
                    <span className="mini-caret" aria-hidden="true" />
                  </div>
                  <div className="mini-dict-row">
                    <span className="mini-dict-ic"><Sparkles size={11} /></span>
                    <div>
                      <div className="mini-dict-term">whisper-large-v3-turbo</div>
                      <div className="mini-dict-sub">Pinned to Whisper prompt bias</div>
                    </div>
                  </div>
                  <div className="mini-dict-row">
                    <span className="mini-dict-ic"><Sparkles size={11} /></span>
                    <div>
                      <div className="mini-dict-term">multi-language pinning</div>
                      <div className="mini-dict-sub">EN · HI · ES · FR · DE</div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bento-copy">
                <h3 className="h3">Zero-typo vocabulary</h3>
                <p className="muted">
                  Pin names, acronyms, and code terms into Whisper&apos;s prompt biasing so specialized words are spelled right on the first try.
                </p>
              </div>
            </div>
          </Reveal>

          {/* Card 4: Whisper Mode & Always-Warm Mic */}
          <Reveal delay={110} className="bento-reveal">
            <div className="bento-card">
              <div className="bento-stage compact bento-stage-panel">
                <div className="mini-huddle-card">
                  <div className="mini-huddle-top">
                    <div>
                      <div className="mini-huddle-title">
                        <span className="mini-live-dot" />
                        <span>Whisper Mode</span>
                      </div>
                      <div className="mini-huddle-sub">Always-Warm · +14dB</div>
                    </div>
                    <span className="mini-join-pill">Live</span>
                  </div>

                  <div className="mini-hud-pill compact">
                    <span className="mini-hud-mic">
                      <Mic size={12} />
                    </span>
                    <div className="mini-bars" aria-hidden="true">
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                      <span />
                    </div>
                    <span className="mini-hud-time">00:04</span>
                  </div>

                  <div className="mini-capture-notes">
                    <div className="mini-cn-label">Capture pipeline</div>
                    <div className="mini-cn-row"><Check size={11} /> Boosts quiet speech automatically</div>
                    <div className="mini-cn-row"><Check size={11} /> Zero cold-start syllable loss</div>
                  </div>
                </div>
              </div>
              <div className="bento-copy">
                <h3 className="h3">Speak softly, capture instantly</h3>
                <p className="muted">
                  Whisper Mode boosts quiet late-night speech, while Always-Warm Mic keeps your input stream hot for zero missed first syllables.
                </p>
              </div>
            </div>
          </Reveal>

          {/* Card 5: Private by default (BYOK) */}
          <Reveal delay={180} className="bento-reveal">
            <div className="bento-card">
              <div className="bento-stage compact bento-stage-panel">
                <div className="mini-toggles">
                  {[
                    { key: 'byok' as const, icon: Lock, label: 'Bring your own Groq key', sub: 'Stored locally in your app' },
                    { key: 'zeroStore' as const, icon: EyeOff, label: 'Zero cloud storage', sub: 'No Dicta proxy or telemetry' },
                    { key: 'localHistory' as const, icon: HardDrive, label: 'Local notes & history', sub: 'Stays on your machine' },
                    { key: 'wavBuffer' as const, icon: ShieldCheck, label: 'In-memory WAV buffer', sub: 'Discarded right after paste' },
                  ].map((row) => {
                    const Icon = row.icon;
                    const on = toggles[row.key];
                    return (
                      <button
                        key={row.key}
                        type="button"
                        onClick={() => toggleKey(row.key)}
                        className="mini-toggle-row"
                      >
                        <div className="mini-toggle-left">
                          <Icon size={13} className="muted-ic" />
                          <div>
                            <div className="mini-toggle-title">{row.label}</div>
                            <div className="mini-toggle-sub">{row.sub}</div>
                          </div>
                        </div>
                        <span className={`mini-switch ${on ? 'on' : ''}`}>
                          <span className="mini-switch-knob" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="bento-copy">
                <h3 className="h3">Private by default</h3>
                <p className="muted">
                  Your audio goes straight from your desktop to Groq using your own API key. No accounts, no subscriptions, no middleman.
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
