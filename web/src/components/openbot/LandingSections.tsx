'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChevronDown, Download, Terminal, Mic, Shield, Sparkles } from 'lucide-react';
import { DictaMark } from '../Navbar';
import GitHubStarButton from '../GitHubStarButton';
import LaserFlow from '../reactbits/LaserFlow';
import { ScrollRevealSkel } from './Canvases';
import { OpenBotMachineConsole, RefractiveZeroPricing } from './MachineConsole';

const PLATFORMS = [
  {
    id: 'macos',
    label: 'macOS',
    meta: 'macOS 13+ · Apple silicon (.dmg)',
    bg: '#cfa2fa',
    href: 'https://github.com/sraveshnandan/dicta/releases/latest',
  },
  {
    id: 'windows',
    label: 'Windows',
    meta: 'Windows 10+ · x64 NSIS (.exe)',
    bg: '#5fd384',
    href: 'https://github.com/sraveshnandan/dicta/releases/latest',
  },
  {
    id: 'linux',
    label: 'Linux',
    meta: 'x64 · AppImage & .deb',
    bg: '#ecc068',
    href: 'https://github.com/sraveshnandan/dicta/releases/latest',
  },
];

function PlatformOsIcon({ os }: { os: 'macos' | 'windows' | 'linux' }) {
  if (os === 'macos') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
      </svg>
    );
  }
  if (os === 'windows') {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M3 5.557 10.353 4.5v7.14H3V5.557zm8.234-1.186L21 3v8.64h-9.766V4.371zM3 12.56h7.353v7.04L3 18.543V12.56zm8.234 0H21V21l-9.766-1.368V12.56z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2.5c-2.6 0-4.2 1.8-4.2 4.6 0 1.3-.3 2.5-1.1 3.7-1.1 1.6-1.9 3.3-1.9 5 0 2.3 1.4 3.9 3.5 4.5.4 1.1 1.8 1.7 3.7 1.7s3.3-.6 3.7-1.7c2.1-.6 3.5-2.2 3.5-4.5 0-1.7-.8-3.4-1.9-5-.8-1.2-1.1-2.4-1.1-3.7 0-2.8-1.6-4.6-4.2-4.6z" />
      <circle cx="10.4" cy="6.2" r="0.7" fill="currentColor" stroke="none" />
      <circle cx="13.6" cy="6.2" r="0.7" fill="currentColor" stroke="none" />
      <path d="M10.5 8.1c.9.7 2.1.7 3 0" />
      <path d="M8.8 11.4c-.9 2.4-.7 5.2.7 6.8" />
      <path d="M15.2 11.4c.9 2.4.7 5.2-.7 6.8" />
      <path d="M7.2 20.5c1 .4 2.2.3 2.9-.2" />
      <path d="M16.8 20.5c-1 .4-2.2.3-2.9-.2" />
    </svg>
  );
}

export function OpenBotHeroSection() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedOs, setSelectedOs] = useState(PLATFORMS[0]);
  const [isMobile, setIsMobile] = useState(false);
  const [beamPos, setBeamPos] = useState(0.76);
  const previewRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
    setIsMobile(/iphone|ipad|ipod|android/.test(ua));
    if (ua.includes('win')) setSelectedOs(PLATFORMS[1]);
    else if (ua.includes('mac')) setSelectedOs(PLATFORMS[0]);
    else setSelectedOs(PLATFORMS[2]);
  }, []);

  useEffect(() => {
    const updateBeam = () => {
      const el = previewRef.current;
      if (!el || typeof window === 'undefined') return;
      const next = Math.min(0.78, 0.5 + (el.offsetWidth / 2 - 24) / Math.max(1, window.innerWidth));
      setBeamPos(next);
    };
    updateBeam();
    window.addEventListener('resize', updateBeam);
    return () => window.removeEventListener('resize', updateBeam);
  }, []);

  return (
    <section className="landing-hero" aria-labelledby="landing-title">
      <div className="landing-hero-grid" aria-hidden="true" />
      <div className="landing-beam" aria-hidden="true">
        <LaserFlow
          surfaceRef={previewRef}
          color="#a46cf5"
          beamPosition={beamPos}
          intensity={1.15}
          intro={true}
          mouseInteraction={true}
        />
      </div>

      <div className="landing-hero-copy">
        <p className="landing-availability landing-hero-line" style={{ ['--landing-hero-line' as string]: 0 }}>
          <span className="landing-availability-new">NEW</span>
          <span className="landing-availability-copy">Available on</span>
          <span className="landing-availability-platform">
            <PlatformOsIcon os="macos" />
            macOS
          </span>
          <span className="landing-availability-separator" aria-hidden="true">·</span>
          <span className="landing-availability-platform">
            <PlatformOsIcon os="windows" />
            Windows
          </span>
          <span className="landing-availability-separator" aria-hidden="true">·</span>
          <span className="landing-availability-platform">
            <PlatformOsIcon os="linux" />
            Linux
          </span>
        </p>

        <h1 id="landing-title" className="landing-title landing-hero-line" style={{ ['--landing-hero-line' as string]: 1 }}>
          <span>Meet</span>
          <span className="landing-title-brand" dir="ltr">
            <span className="landing-hero-logo" aria-hidden="true">
              <DictaMark size={64} />
            </span>
            <span>Dicta</span>
          </span>
        </h1>

        <p className="landing-description landing-hero-line" style={{ ['--landing-hero-line' as string]: 2 }}>
          Speak messy, paste polished. Sub-400ms Groq Whisper, 100% on-device TinyASR (75+ languages) &amp; whisper.cpp, Prompt Architect, and stdio MCP in one persistent workspace. Free for personal use.
        </p>

        <div className="landing-actions landing-hero-line" style={{ ['--landing-hero-line' as string]: 3 }}>
          <div className="landing-download-selector">
            <div className="landing-download-split">
              <a
                href={isMobile ? '#download' : selectedOs.href}
                target={isMobile ? undefined : '_blank'}
                rel={isMobile ? undefined : 'noreferrer'}
                className="landing-download-primary"
              >
                <Download size={16} />
                <span>{isMobile ? 'Desktop Downloads' : `Download for ${selectedOs.label}`}</span>
              </a>
              <button
                type="button"
                className="landing-download-trigger"
                aria-expanded={menuOpen}
                aria-label="Choose platform"
                onClick={() => setMenuOpen((v) => !v)}
              >
                <ChevronDown size={14} />
              </button>
            </div>
            {menuOpen && (
              <div className="landing-download-menu" role="menu">
                {PLATFORMS.map((p) => (
                  <a
                    key={p.id}
                    href={p.href}
                    target="_blank"
                    rel="noreferrer"
                    className="landing-download-menu-item"
                    onClick={() => {
                      setSelectedOs(p);
                      setMenuOpen(false);
                    }}
                  >
                    <span>{p.label}</span>
                    <small>{p.meta}</small>
                  </a>
                ))}
              </div>
            )}
          </div>
          <GitHubStarButton variant="hero" label="Star on GitHub" />
        </div>
      </div>

      {/* 16:10 Real Dicta App Screenshot */}
      <ScrollRevealSkel>
        <div id="demo" ref={previewRef} className="landing-preview" style={{ paddingTop: 0 }}>
          <div className="landing-preview-window-controls" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="landing-preview-stage">
            <img
              src="/screenshots/app-home-dark.png"
              alt="Dicta Desktop App"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                objectPosition: 'top left',
                display: 'block',
              }}
            />
          </div>
        </div>
      </ScrollRevealSkel>
    </section>
  );
}

export function OpenBotMachineSection() {
  return (
    <section id="machine" className="landing-section">
      <ScrollRevealSkel>
        <div className="ob-eyebrow">INTERACTIVE ENGINE &amp; DIAL</div>
        <h2 className="ob-h2">Meet the dictation machine.</h2>
        <p className="ob-lead">
          Press a key to switch providers. Your context stays intact. Turn the voice dial or toggle routines below.
        </p>
        <OpenBotMachineConsole />
      </ScrollRevealSkel>
    </section>
  );
}

export function OpenBotFeaturesSection() {
  const [copiedMcp, setCopiedMcp] = useState(false);
  const mcpJson = JSON.stringify(
    { mcpServers: { dicta: { command: 'npx', args: ['-y', 'dicta', 'mcp'] } } },
    null,
    2
  );

  const copyMcp = async () => {
    try {
      await navigator.clipboard.writeText(mcpJson);
      setCopiedMcp(true);
      setTimeout(() => setCopiedMcp(false), 1600);
    } catch {}
  };

  const marqueeRow1 = [
    { name: 'Groq Whisper v3', dot: '#ff6b35' },
    { name: 'whisper.cpp GGML', dot: '#a78bfa' },
    { name: 'Llama 3.3 70B', dot: '#60a5fa' },
    { name: 'Claude Code', dot: '#f59e0b' },
    { name: 'T3 Code', dot: '#34d399' },
  ];
  const marqueeRow2 = [
    { name: 'Cursor', dot: '#93c5fd' },
    { name: 'VS Code', dot: '#38bdf8' },
    { name: 'Slack', dot: '#f472b6' },
    { name: 'Linear', dot: '#c084fc' },
    { name: 'Notion', dot: '#e5e7eb' },
  ];

  return (
    <section id="features" className="landing-section">
      <ScrollRevealSkel>
        <div className="ob-eyebrow">WHAT DICTA DOES</div>
        <h2 className="ob-h2">One bar for every app.<br />Zero subscriptions.</h2>
        <p className="ob-lead">
          Works across Linux Wayland/X11, Windows 10/11, and macOS using your own free Groq key or local whisper.cpp.
        </p>

        <ul className="landing-features-grid">
          {/* 1. Team-sized Hero Bento Card: Apple Glass Pill & Live Filler Removal */}
          <li className="landing-feature" data-feature="team">
            <div className="landing-feature-visual" aria-hidden="true">
              <div className="ob-bento-frame">
                <div className="ob-bento-frame-head">
                  <span className="ob-bento-dot-row">
                    <i style={{ background: '#ff5f57' }} />
                    <i style={{ background: '#febc2e' }} />
                    <i style={{ background: '#28c840' }} />
                  </span>
                  <span className="ob-bento-channel"># live-dictation · glass-pill</span>
                  <span className="ob-bento-badge">340ms</span>
                </div>

                <div className="ob-bento-chat">
                  <div className="ob-bento-msg">
                    <span className="ob-bento-avatar ob-bento-avatar-raw">U</span>
                    <div className="ob-bento-bubble">
                      <div className="ob-bento-meta">
                        <strong>Spoken audio</strong>
                        <span>RAW STREAM</span>
                      </div>
                      <p>
                        hey sam <span className="ob-filler-tag">um</span> the cart fix is{' '}
                        <span className="ob-filler-tag">uh</span> on staging can you{' '}
                        <span className="ob-filler-tag">like</span> check it before the release
                      </p>
                    </div>
                  </div>

                  <div className="ob-bento-msg ob-bento-msg-polished">
                    <span className="ob-bento-avatar ob-bento-avatar-ai">D</span>
                    <div className="ob-bento-bubble ob-bento-bubble-ai">
                      <div className="ob-bento-meta">
                        <strong>Dicta Glass Pill</strong>
                        <span>POLISHED</span>
                      </div>
                      <p>Hey Sam, the cart fix is on staging. Can you check it before the release?</p>
                    </div>
                  </div>
                </div>

                <div className="ob-glass-pill-demo">
                  <span className="ob-glass-pill-mic">
                    <Mic size={13} />
                  </span>
                  <span className="ob-glass-pill-bars">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <i key={i} style={{ animationDelay: `${i * 75}ms` }} />
                    ))}
                  </span>
                  <span className="ob-glass-pill-time">00:04</span>
                </div>
              </div>
            </div>
            <div className="landing-feature-copy">
              <h3>Filler words sweep away as you speak</h3>
              <p>
                Live rolling preview streams words one by one into a frosted glass pill, crossing out and collapsing spoken fillers like &ldquo;um&rdquo; and &ldquo;uh&rdquo; before pasting polished text.
              </p>
            </div>
          </li>

          {/* 2. Providers & Apps Marquee */}
          <li className="landing-feature" data-feature="providers">
            <div className="landing-feature-visual" aria-hidden="true">
              <div className="landing-marquee-stack">
                {[marqueeRow1, marqueeRow2].map((row, rIdx) => (
                  <div key={rIdx} className="landing-marquee">
                    <div
                      className={`landing-marquee-track ${rIdx === 1 ? 'landing-marquee-reverse' : ''}`}
                    >
                      {[...row, ...row].map((item, i) => (
                        <span key={`${item.name}-${i}`} className="landing-provider-pill">
                          <i style={{ background: item.dot }} />
                          <span>{item.name}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="landing-feature-copy">
              <h3>Every engine, every app</h3>
              <p>
                Sub-400ms Groq Whisper Cloud STT or 100% offline whisper.cpp across your editor, browser, and terminal.
              </p>
            </div>
          </li>

          {/* 3. Lavender Local Storage & SafeStorage Card */}
          <li className="landing-feature" data-feature="local">
            <div className="landing-feature-visual" aria-hidden="true">
              <div className="landing-local-box">
                <div className="landing-local-head">
                  <svg
                    className="landing-lock"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="3" y="11" width="18" height="11" rx="2" />
                    <path data-icon-motion="shackle" d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  <span>~/.config/dicta</span>
                </div>
                <ul className="landing-local-list">
                  <li>keys.enc · OS SafeStorage</li>
                  <li>history.db · word diffs</li>
                  <li>ggml-base.bin · offline</li>
                  <li>incognito · RAM only</li>
                </ul>
              </div>
            </div>
            <div className="landing-feature-copy">
              <h3>Stored on your computer</h3>
              <p>
                API keys are encrypted locally, history keeps word-level diffs, and Incognito Mode transcribes in memory only.
              </p>
            </div>
          </li>

          {/* 4. Prompt Architect & Tab Awareness */}
          <li className="landing-feature" data-feature="multiplayer">
            <div className="landing-feature-visual" aria-hidden="true">
              <div className="ob-bento-frame">
                <div className="ob-bento-frame-head">
                  <span className="ob-bento-channel">Prompt Architect · Auto-Context</span>
                  <span className="ob-bento-badge">github.com/sraveshnandan/dicta</span>
                </div>
                <div className="ob-architect-grid">
                  <div className="ob-architect-block">
                    <span>GOAL</span>
                    <p>Refactor Groq retry pipeline for 429 rate limits</p>
                  </div>
                  <div className="ob-architect-block">
                    <span>CONSTRAINTS</span>
                    <p>Preserve offline whisper.cpp fallback &amp; unit tests</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="landing-feature-copy">
              <h3>Prompt Architect &amp; tab awareness</h3>
              <p>
                Structure messy thoughts into Goal, Context, and Constraints, match browser tabs automatically, and paste ready-to-run agent prompts.
              </p>
            </div>
          </li>

          {/* 5. Dicta MCP & CLI */}
          <li className="landing-feature" data-feature="persist">
            <div className="landing-feature-visual" aria-hidden="true">
              <div className="ob-mcp-stage">
                <pre className="ob-mcp-pre">{mcpJson}</pre>
                <div className="landing-persist-later">
                  <div>
                    <span className="ob-mcp-tool-pill">dicta://recent_dictations</span>
                    <span className="ob-mcp-tool-pill">dicta://style_rules</span>
                    <span className="ob-mcp-tool-pill">dicta://meeting_notes</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="landing-feature-copy">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
                <div>
                  <h3>Coding agents read your voice context</h3>
                  <p>
                    Run <code className="ob-inline-code">dicta mcp</code> to expose recent dictations, meeting summaries, and style rules to Claude Code, Cursor, or T3 Code.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={copyMcp}
                  className="machine-key-btn active"
                  style={{ flexShrink: 0 }}
                >
                  {copiedMcp ? 'Copied MCP JSON ✓' : 'Copy MCP Config'}
                </button>
              </div>
            </div>
          </li>

          {/* 6. Tall Right Card: Animated Voice-to-Action Pipeline */}
          <li className="landing-feature" data-feature="workflows">
            <div className="landing-feature-visual" aria-hidden="true">
              <div className="landing-workflow">
                <ol className="landing-workflow-steps-vert">
                  {[
                    { step: '1', title: '16kHz PCM Capture', sub: 'Always-warm mic · 0ms start' },
                    { step: '2', title: 'AI Polish & Fillers', sub: 'Groq / whisper.cpp + style' },
                    { step: '3', title: 'Paste or Webhook', sub: 'Cursor insert · HTTP POST' },
                  ].map((node, idx) => (
                    <li
                      key={node.step}
                      className="landing-workflow-vcard"
                      style={{ '--wf-delay': `${idx * 180}ms` } as React.CSSProperties}
                    >
                      <span className="landing-workflow-vnum">{node.step}</span>
                      <div className="landing-workflow-vbody">
                        <strong>{node.title}</strong>
                        <span>{node.sub}</span>
                      </div>
                      <span className="landing-workflow-vdot" />
                    </li>
                  ))}
                </ol>
              </div>
            </div>
            <div className="landing-feature-copy">
              <h3>Voice-to-action pipelines</h3>
              <p>
                Trigger Markdown file appends, custom snippets, or HTTP webhooks directly from spoken commands.
              </p>
            </div>
          </li>
        </ul>
      </ScrollRevealSkel>
    </section>
  );
}

export function OpenBotPricingSection() {
  return <RefractiveZeroPricing />;
}

export function OpenBotPillarsSection() {
  const stackRef = useRef<HTMLOListElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  const pillars = [
    {
      id: 'servers',
      label: 'Instant capture',
      icon: Mic,
      title: 'Always-warm mic & 1.2s VAD',
      desc: 'Keep your mic primed on standby for 0ms capture start and hands-free 1.2s silence auto-stop.',
    },
    {
      id: 'environments',
      label: 'In-place rewrites',
      icon: Sparkles,
      title: 'Highlight & Speak',
      desc: 'Select text in any app and speak an edit command like "make this concise" to rewrite it directly.',
    },
    {
      id: 'integrations',
      label: 'Your tools',
      icon: Terminal,
      title: 'Dynamic Snippets & Webhooks',
      desc: 'Expand {{date}}, {{time}}, {{app}}, and {{clipboard}} or trigger local scripts and webhooks by voice.',
    },
    {
      id: 'support',
      label: 'Meeting capture',
      icon: Shield,
      title: 'Bot-free meeting notes',
      desc: 'Record mic + system loopback audio in Notes and generate structured Summaries and Action Items.',
    },
  ];

  useEffect(() => {
    const stack = stackRef.current;
    if (!stack) return;
    let raf = 0;

    const update = () => {
      raf = 0;
      const cards = Array.from(stack.querySelectorAll<HTMLElement>(':scope > li'));
      const cs = getComputedStyle(stack);
      const step = Number.parseFloat(cs.getPropertyValue('--landing-teams-step')) || 64;
      const rowGap = Number.parseFloat(cs.rowGap) || 24;
      let nextActive = 0;

      cards.forEach((card, idx) => {
        const nextCard = cards[idx + 1];
        const box = card.getBoundingClientRect();
        const delta = nextCard ? nextCard.getBoundingClientRect().top - box.top : 0;
        const covered = nextCard
          ? Math.min(1, Math.max(0, 1 - (delta - step) / (box.height + rowGap - step)))
          : 0;
        card.style.setProperty('--landing-teams-covered', covered.toFixed(3));
        if (covered > 0.5) nextActive = idx + 1;
      });

      setActiveIdx(nextActive);
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    update();

    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const pad2 = (n: number) => String(n).padStart(2, '0');

  return (
    <section id="workflow" className="landing-section landing-teams" aria-labelledby="teams-title">
      <div className="landing-section-inner landing-teams-layout">
        <header className="landing-section-heading landing-teams-aside">
          <div className="ob-eyebrow">BUILT FOR DAILY FLOW</div>
          <h2 id="teams-title" className="ob-h2 landing-teams-title">
            Dicta for<br />your workflow
          </h2>
          <p className="landing-teams-statement">
            One voice bar across every app.
          </p>
          <p className="ob-lead landing-teams-description">
            Every detail engineered to keep you in flow across your editor, browser, and terminal.
          </p>
          <div className="landing-teams-actions">
            <a href="#download" className="ob-pill-white">
              <Download size={15} />
              Get Dicta
            </a>
            <a href="/docs" className="ob-pill-dark">
              Read docs →
            </a>
          </div>

          <ol className="landing-teams-progress" aria-hidden="true">
            {pillars.map((p, idx) => (
              <li
                key={p.id}
                className="landing-teams-progress-item"
                data-offer={p.id}
                data-active={activeIdx === idx ? '' : undefined}
              >
                <span className="landing-teams-progress-number">{pad2(idx + 1)}</span>
                <span>{p.label}</span>
              </li>
            ))}
          </ol>
        </header>

        <ol ref={stackRef} className="landing-teams-stack">
          {pillars.map((p, idx) => {
            const Icon = p.icon;
            return (
              <li
                key={p.id}
                className="landing-teams-card"
                data-offer={p.id}
                style={{ '--landing-teams-card': idx } as React.CSSProperties}
              >
                <span className="landing-teams-card-top">
                  <span className="landing-download-status">{p.label}</span>
                  <span className="landing-teams-card-number" aria-hidden="true">
                    {pad2(idx + 1)} / {pad2(pillars.length)}
                  </span>
                </span>
                <Icon className="landing-teams-card-icon" strokeWidth={0.75} aria-hidden="true" />
                <div className="landing-teams-card-copy">
                  <h3 className="landing-teams-card-title">{p.title}</h3>
                  <p className="landing-teams-card-description">{p.desc}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

export function OpenBotDownloadSection() {
  return (
    <>
      <section id="download" className="landing-section">
        <ScrollRevealSkel>
          <div className="ob-eyebrow">DOWNLOAD DICTA v1.5.0</div>
          <h2 className="ob-h2">Download Dicta</h2>
          <p className="ob-lead">
            Choose your platform. Run Groq Whisper or 100% on-device TinyASR &amp; whisper.cpp from one lightweight desktop app.
          </p>
          <div className="ob-dl-grid">
            {PLATFORMS.map((p) => (
              <a
                key={p.id}
                href={p.href}
                target="_blank"
                rel="noreferrer"
                className="ob-dl-card"
                style={{ backgroundColor: p.bg }}
              >
                <div className="ob-dl-top">
                  <span className="ob-dl-os-icon">
                    <PlatformOsIcon os={p.id as 'macos' | 'windows' | 'linux'} />
                  </span>
                  <span className="ob-dl-badge">AVAILABLE</span>
                </div>
                <div className="ob-dl-bottom">
                  <div className="ob-dl-title">{p.label}</div>
                  <div className="ob-dl-meta">{p.meta}</div>
                  <div className="ob-dl-cta">
                    Download for {p.label} <ArrowUpRight size={15} />
                  </div>
                </div>
              </a>
            ))}
          </div>
        </ScrollRevealSkel>
      </section>

      <section className="ob-mosaic-section">
        <div className="ob-mosaic-card">
          <h2 className="ob-h2">Meet your fastest<br />writing habit</h2>
          <p className="ob-lead" style={{ margin: '12px auto 22px' }}>
            Free, MIT open source, and ready in 30 seconds with Groq Cloud or local whisper.cpp.
          </p>
          <div className="landing-download-row">
            <a
              href="https://github.com/sraveshnandan/dicta/releases/latest"
              target="_blank"
              rel="noreferrer"
              className="ob-pill-white"
            >
              Download Dicta
            </a>
            <Link href="/changelog" className="ob-pill-dark">
              Changelog v1.5.0
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
