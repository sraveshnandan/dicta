'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, useScroll, useTransform, useReducedMotion } from 'framer-motion';
import {
  Terminal,
  Code2,
  MessageSquare,
  Mail,
  FileText,
  Globe,
  Cpu,
  Layers,
  Command,
  Compass,
  FolderGit2,
  Sparkles,
  Check,
  Plus,
  X,
  ArrowRight,
  Download,
} from 'lucide-react';
import PixelGlowGrid from './PixelGlowGrid';
import { Reveal, CountUp } from './Reveal';
import GitHubStarButton from './GitHubStarButton';
import BorderGlow from './reactbits/BorderGlow';
import SpotlightCard from './reactbits/SpotlightCard';
import { ScrollRevealSkel } from './openbot/Canvases';

const WORKSPACE_LOGOS = [
  { name: 'VS Code', icon: Code2 },
  { name: 'T3 Code', icon: Terminal },
  { name: 'Slack', icon: MessageSquare },
  { name: 'Notion', icon: FileText },
  { name: 'Gmail', icon: Mail },
  { name: 'Hyprland', icon: Layers },
];

const APP_TILES_ROW_1 = [
  { name: 'T3 Code', icon: Terminal },
  { name: 'VS Code', icon: Code2 },
  { name: 'Slack', icon: MessageSquare },
  { name: 'Gmail', icon: Mail },
  { name: 'Notion', icon: FileText },
  { name: 'Linear', icon: Layers },
  { name: 'Chrome', icon: Globe },
  { name: 'GitHub', icon: FolderGit2 },
];

const APP_TILES_ROW_2 = [
  { name: 'Obsidian', icon: Sparkles },
  { name: 'Terminal', icon: Command },
  { name: 'Discord', icon: MessageSquare },
  { name: 'Figma', icon: Compass },
  { name: 'Wayland', icon: Cpu },
  { name: 'X11', icon: Layers },
  { name: 'Windows 11', icon: Globe },
  { name: 'macOS', icon: Command },
];

const TESTIMONIALS = [
  {
    quote:
      '“Dictating PR descriptions and T3 Code prompts at 150 WPM completely changed how fast I ship. Zero lag on Wayland.”',
    name: 'Aarav Mehta',
    role: 'Systems Engineer · Arch / Hyprland',
  },
  {
    quote:
      '“Whisper Mode picks me up late at night without waking anyone, and Active-App Tone Matching keeps Slack casual and Gmail sharp.”',
    name: 'Maya Lin',
    role: 'Product Designer · macOS',
  },
  {
    quote:
      '“I pasted my free Groq key once and got 8 hours of daily Whisper Large v3 Turbo transcription without a $15/mo subscription.”',
    name: 'Daniel Reyes',
    role: 'Indie Founder · Windows 11',
  },
  {
    quote:
      '“Custom dictionary biasing fixed every single Kubernetes and Rust crate name on the first try.”',
    name: 'Sofia Brandt',
    role: 'Backend Lead · Ubuntu Linux',
  },
  {
    quote:
      '“Always-Warm Mic means I never lose the first two words when I tap Ctrl+Space. It feels instant.”',
    name: 'Marcus Cole',
    role: 'Technical Writer · macOS',
  },
  {
    quote:
      '“Clean, minimal, and doesn’t send my audio to any third-party startup server. Just my machine and Groq.”',
    name: 'Priya Nair',
    role: 'Security Researcher · Fedora',
  },
];

const FAQS = [
  {
    q: 'Is Dicta completely free to use?',
    a: 'Yes. Dicta is 100% open source under the MIT license. You bring your own free Groq API key, which includes 28,800 seconds (8 hours) of Whisper audio transcription per day at zero cost.',
  },
  {
    q: 'How does auto-paste work on Linux Wayland, X11, Windows, and macOS?',
    a: 'On Linux Wayland (including Hyprland and Omarchy), Dicta uses wl-copy + wtype to paste directly at your cursor. On X11 it uses xdotool, on Windows it uses SendInput, and on macOS it uses AppleScript/Accessibility.',
  },
  {
    q: 'Why is Dicta so fast compared to local Whisper models?',
    a: 'Local large Whisper models take seconds on CPU and eat gigabytes of RAM. Dicta captures a lightweight 16kHz mono WAV in memory and streams it to Groq LPU inference, returning cleaned text in ~340ms.',
  },
  {
    q: 'Is my voice audio stored anywhere?',
    a: 'No. Audio is buffered in memory, sent directly over HTTPS from your machine to Groq’s API using your own key, and discarded immediately. Dictation history and notes stay locally on your device.',
  },
  {
    q: 'What is Whisper Mode and Always-Warm Mic?',
    a: 'Always-Warm Mic keeps your audio input stream primed so zero syllables are clipped when you press the hotkey. Whisper Mode applies soft-speech gain boosting so quiet dictation still transcribes accurately.',
  },
  {
    q: 'Can I disable AI cleanup and get raw transcripts?',
    a: 'Yes. Toggle Raw Mode in Settings (or per app) to paste the exact Whisper transcript without LLM punctuation or filler-word cleanup.',
  },
];

export function LogoStrip() {
  return (
    <div className="logo-strip-wrap">
      <div className="container">
        <div className="logo-strip">
          {WORKSPACE_LOGOS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.name} className="logo-strip-item">
                <Icon size={15} />
                <span>{item.name}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function IntegrationsSection() {
  return (
    <section className="section">
      <div className="container">
        <Reveal>
          <div className="section-head center">
            <h2 className="h2">Works in every app<br />you already use</h2>
            <p className="lead">
              No browser extensions or app plugins required. Wherever your cursor blinks, Dicta types—and automatically adapts its tone to the window in focus.
            </p>
          </div>
        </Reveal>

        <Reveal delay={60}>
          <div className="app-marquee-box">
            <div className="marquee-viewport">
              <div className="marquee-track">
                {[...APP_TILES_ROW_1, ...APP_TILES_ROW_1].map((tile, i) => {
                  const Icon = tile.icon;
                  return (
                    <div key={`r1-${tile.name}-${i}`} className="app-tile">
                      <Icon size={14} />
                      <span>{tile.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="marquee-viewport">
              <div className="marquee-track reverse">
                {[...APP_TILES_ROW_2, ...APP_TILES_ROW_2].map((tile, i) => {
                  const Icon = tile.icon;
                  return (
                    <div key={`r2-${tile.name}-${i}`} className="app-tile">
                      <Icon size={14} />
                      <span>{tile.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="app-tile-cta">
              <Link href="/docs" className="btn-pill-outline">
                See setup &amp; platform docs <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function ScrollDepthCard({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 92%', 'start 45%'],
  });
  const scale = useTransform(scrollYProgress, [0, 1], [0.96, 1]);
  const y = useTransform(scrollYProgress, [0, 1], [24, 0]);
  const opacity = useTransform(scrollYProgress, [0, 1], [0.7, 1]);

  return (
    <div ref={ref}>
      <motion.div
        style={
          prefersReduced
            ? undefined
            : { scale, y, opacity, transformOrigin: 'center center' }
        }
      >
        {children}
      </motion.div>
    </div>
  );
}

export function StatsImpactSection() {
  return (
    <section className="section-tight">
      <div className="container">
        <ScrollDepthCard>
          <div className="impact-card">
            <div className="impact-copy">
              <h2 className="h2-sm">What writers &amp; devs see in week one</h2>
              <p className="muted">
                Measured across Groq <code className="inline-code">whisper-large-v3-turbo</code> dictation sessions on Linux, Windows, and macOS.
              </p>
            </div>
            <div className="impact-stats">
              <div className="stat-item">
                <div className="stat-val"><CountUp target={400} prefix="<" suffix="ms" /></div>
                <div className="stat-label">average Groq LPU transcription latency</div>
              </div>
              <div className="stat-item">
                <div className="stat-val"><CountUp target={3.2} decimals={1} suffix="×" /></div>
                <div className="stat-label">faster draft output vs. typing</div>
              </div>
              <div className="stat-item">
                <div className="stat-val"><CountUp target={99} suffix="+" /></div>
                <div className="stat-label">spoken languages supported</div>
              </div>
              <div className="stat-item">
                <div className="stat-val"><CountUp target={28800} formatLocale suffix="s" /></div>
                <div className="stat-label">free daily Whisper audio quota on Groq</div>
              </div>
            </div>
          </div>
        </ScrollDepthCard>
      </div>
    </section>
  );
}

export function TestimonialsSection() {
  return (
    <section className="section">
      <div className="container">
        <Reveal>
          <div className="section-head center">
            <h2 className="h2">People who switch<br />rarely go back to typing</h2>
            <p className="lead">
              Engineers, writers, and founders use Dicta daily across Linux, Windows, and macOS.
            </p>
          </div>
        </Reveal>

        {/* Featured Testimonial */}
        <ScrollDepthCard>
        <div className="testi-featured">
          <div className="testi-avatar-panel" aria-hidden="true">
            <div className="testi-monogram">D</div>
            <span className="testi-badge-tag">Hyprland · Linux</span>
          </div>
          <div className="testi-featured-body">
            <blockquote className="testi-big-quote">
              “I stopped typing long prompts and Slack updates altogether. One tap of Ctrl+Space, speak naturally with half-finished thoughts, and Dicta drops clean, punctuated text right into T3 Code.”
            </blockquote>
            <div className="testi-author">
              <strong>Sarvesh Nandan</strong>
              <span>Creator of Dicta · Arch Linux</span>
            </div>
            <div className="testi-metrics">
              <div>
                <div className="tm-val">155</div>
                <div className="tm-lbl">average words per minute</div>
              </div>
              <div>
                <div className="tm-val">340ms</div>
                <div className="tm-lbl">median paste latency</div>
              </div>
              <div>
                <div className="tm-val">$0</div>
                <div className="tm-lbl">monthly subscription</div>
              </div>
            </div>
          </div>
        </div>
        </ScrollDepthCard>

        {/* 6-Card Grid */}
        <div className="testi-grid">
          {TESTIMONIALS.map((t, idx) => (
            <Reveal key={t.name} delay={idx * 45}>
            <div className="testi-card">
              <p className="testi-quote">{t.quote}</p>
              <div className="testi-card-foot">
                <div className="testi-mini-avatar">{t.name[0]}</div>
                <div>
                  <div className="testi-name">{t.name}</div>
                  <div className="testi-role">{t.role}</div>
                </div>
              </div>
            </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number>(0);

  return (
    <section id="faq" className="landing-section">
      <div className="landing-faq-layout">
        <div className="landing-faq-heading">
          <div className="ob-eyebrow">FAQ</div>
          <h2 className="ob-h2">Questions,<br />answered</h2>
          <p className="ob-lead" style={{ marginTop: 14 }}>
            Anything else? Open an issue or check the setup guide on GitHub.
          </p>
          <a
            href="https://github.com/sraveshnandan/dicta"
            target="_blank"
            rel="noreferrer"
            className="landing-faq-contact"
          >
            <span>github.com/sraveshnandan/dicta</span>
            <ArrowRight size={15} className="landing-faq-contact-icon" />
          </a>
        </div>

        <div className="landing-faq-body">
          <div className="compare-faq-list">
            {FAQS.map((item, idx) => {
              const isOpen = openIdx === idx;
              return (
                <div key={item.q} className={`compare-faq-item ${isOpen ? 'open' : ''}`}>
                  <button
                    type="button"
                    className="compare-faq-question"
                    onClick={() => setOpenIdx(isOpen ? -1 : idx)}
                    aria-expanded={isOpen}
                  >
                    <span>{item.q}</span>
                    <span className="faq-icon">
                      <motion.span
                        animate={{ rotate: isOpen ? 45 : 0 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <Plus size={14} />
                      </motion.span>
                    </span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key="content"
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        style={{ overflow: 'hidden' }}
                      >
                        <div className="compare-faq-answer">{item.a}</div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function DeveloperMcpSection() {
  const [copied, setCopied] = useState(false);
  const mcpJson = JSON.stringify(
    { mcpServers: { dicta: { command: 'npx', args: ['-y', 'dicta', 'mcp'] } } },
    null,
    2
  );

  const copyConfig = async () => {
    try {
      await navigator.clipboard.writeText(mcpJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  return (
    <section className="section">
      <div className="container">
        <Reveal>
          <ScrollDepthCard>
            <div className="doc-card" style={{ padding: 24 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 22, alignItems: 'center' }}>
                <div>
                  <div className="eyebrow">DEVELOPERS &amp; AI CODING AGENTS</div>
                  <h2 className="h2" style={{ marginTop: 8 }}>Give your coding agent<br />direct voice context</h2>
                  <p className="lead" style={{ marginTop: 10 }}>
                    Run <code>dicta mcp</code> to expose recent dictations, meeting summaries, and style rules to Claude Code, Cursor, or T3 Code over local stdio MCP.
                  </p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
                    <button
                      type="button"
                      onClick={copyConfig}
                      className="btn-hero-primary"
                      style={{ cursor: 'pointer' }}
                    >
                      {copied ? 'Copied MCP JSON ✓' : 'Copy MCP Config'}
                    </button>
                    <Link href="/docs" className="faq-link" style={{ alignSelf: 'center' }}>
                      Read CLI &amp; MCP Docs ↗
                    </Link>
                  </div>
                </div>
                <pre
                  style={{
                    margin: 0,
                    padding: 16,
                    borderRadius: 12,
                    border: '1px solid var(--border)',
                    background: 'rgba(17, 17, 16, 0.72)',
                    color: '#f5f5f3',
                    fontSize: 12.5,
                    lineHeight: 1.55,
                    overflowX: 'auto',
                  }}
                >
                  {mcpJson}
                </pre>
              </div>
            </div>
          </ScrollDepthCard>
        </Reveal>
      </div>
    </section>
  );
}

export function ComparisonSection() {
  const [splitPct, setSplitPct] = useState(52);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  // Subtle idle breathing glide until the user drags or uses arrow keys
  const reducedMotion = useReducedMotion();
  useRef<number>(0);

  // Gentle auto-sweep when untouched and visible
  const animRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const inViewRef = useRef<boolean>(true);
  const startAutoSweep = (el: HTMLDivElement | null) => {
    if (!el || hasInteracted || reducedMotion || animRef.current !== null) return;
    startRef.current = performance.now();
    const tick = (now: number) => {
      if (hasInteracted || !inViewRef.current || document.hidden) {
        animRef.current = null;
        return;
      }
      const t = (now - startRef.current) * 0.001;
      // Smoothly sweep between 22% and 78%
      const pct = 50 + Math.sin(t * 0.95) * 28;
      setSplitPct(pct);
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry?.isIntersecting ?? false;
        if (inViewRef.current && !hasInteracted && !reducedMotion && animRef.current === null) {
          startAutoSweep(el);
        }
      },
      { rootMargin: '80px 0px' }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (animRef.current !== null) {
        cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
    };
  }, [hasInteracted, reducedMotion]);

  const updateFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
    setSplitPct(Math.max(4, Math.min(96, pct)));
  };

  const stopAutoSweep = () => {
    setHasInteracted(true);
    if (animRef.current !== null) {
      cancelAnimationFrame(animRef.current);
      animRef.current = null;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    stopAutoSweep();
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    setIsDragging(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stopAutoSweep();
      setSplitPct((p) => Math.max(4, p - 5));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stopAutoSweep();
      setSplitPct((p) => Math.min(96, p + 5));
    }
  };

  const ROWS = [
    {
      title: 'T3 Code (Architect)',
      before: 'hey so um refactor retry dot js uh keep timeout 15s',
      after: 'Goal: Refactor retry in groq.js · HTTP 429 · 15s timeout',
    },
    {
      title: 'Gmail',
      before: 'three things um book bus for eight make that nine am',
      after: '1. Book bus 9:00 AM · 2. Send menu · 3. Confirm notes',
    },
    {
      title: 'Messages',
      before: 'oh and no onions um im like ten minutes out',
      after: 'Oh, and no onions. I’m 10 minutes out.',
    },
    {
      title: 'Dicta MCP',
      before: 'no shared voice context for Claude Code or Cursor',
      after: 'Live voice context exposed via npx -y dicta mcp',
    },
  ];

  return (
    <section className="landing-section ob-wipe-section" aria-labelledby="compare-title">
      <ScrollRevealSkel>
        <div className="ob-wipe-layout">
          <div className="ob-wipe-copy">
            <div className="ob-eyebrow">OS DICTATION VS. DICTA</div>
            <h2 id="compare-title" className="ob-h2">
              Drag the divider.<br />Watch your voice<br />clean itself up.
            </h2>
            <p className="ob-lead">
              Built-in dictation types raw filler and backtracks. Dicta sweeps them out, structures your intent, and pastes clean text in ~340ms.
            </p>

            <div className="ob-wipe-metrics">
              <div className="ob-wipe-metric-card">
                <div className="ob-wipe-metric-val">340 ms</div>
                <div className="ob-wipe-metric-sub">end-to-end polish &amp; paste</div>
              </div>
              <div className="ob-wipe-metric-card">
                <div className="ob-wipe-metric-val">$0 → MIT</div>
                <div className="ob-wipe-metric-sub">BYOK Groq or local whisper.cpp</div>
              </div>
            </div>
          </div>

          <div className="ob-wipe-stage-col">
            <div
              ref={(node) => {
                stageRef.current = node;
                if (node) startAutoSweep(node);
              }}
              className={`ob-wipe-stage${isDragging ? ' is-dragging' : ''}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            >
              {/* Underlay: Before Dicta (Dark) */}
              <div className="ob-wipe-layer ob-wipe-before" aria-hidden="true">
                <div className="ob-wipe-layer-head">
                  <span>Before Dicta</span>
                  <span className="ob-wipe-pill">RAW OS STT</span>
                </div>
                <div className="ob-wipe-rows">
                  {ROWS.map((row) => (
                    <div key={row.title} className="ob-wipe-row">
                      <span className="ob-wipe-dot-before" />
                      <div>
                        <div className="ob-wipe-row-title">{row.title}</div>
                        <div className="ob-wipe-row-sub">{row.before}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Overlay: After Dicta (Crisp Light Wipe) */}
              <div
                className="ob-wipe-layer ob-wipe-after"
                style={{ clipPath: `inset(0 ${(100 - splitPct).toFixed(2)}% 0 0)` }}
              >
                <div className="ob-wipe-layer-head">
                  <span>After Dicta</span>
                  <span className="ob-wipe-pill is-after">AI POLISHED</span>
                </div>
                <div className="ob-wipe-rows">
                  {ROWS.map((row) => (
                    <div key={row.title} className="ob-wipe-row">
                      <span className="ob-wipe-check-after">
                        <Check size={12} strokeWidth={2.8} />
                      </span>
                      <div>
                        <div className="ob-wipe-row-title">{row.title}</div>
                        <div className="ob-wipe-row-sub">{row.after}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Draggable Divider Line & Handle */}
              <div className="ob-wipe-divider" style={{ left: `${splitPct.toFixed(2)}%` }}>
                <button
                  type="button"
                  role="slider"
                  aria-label="Before and after Dicta comparison divider"
                  aria-valuemin={4}
                  aria-valuemax={96}
                  aria-valuenow={Math.round(splitPct)}
                  className="ob-wipe-handle"
                  onKeyDown={handleKeyDown}
                >
                  <span aria-hidden="true">↔</span>
                </button>
              </div>
            </div>

            <div className="ob-wipe-hint">
              ↔ Drag the divider, or focus it and use the arrow keys
            </div>
          </div>
        </div>
      </ScrollRevealSkel>
    </section>
  );
}

export function ProductScreenshotsSection() {
  const shots = [
    {
      src: '/screenshots/app-home-dark.png',
      title: 'Apple Glass Workspace',
      caption: 'Real-time speaking pace, Groq & Local engine status, and 28,800s/day quota tracker.',
    },
    {
      src: '/screenshots/app-style-architect.png',
      title: 'Prompt Architect & Voice Actions',
      caption: 'Structured coding-agent prompts, 1-click browser-tab presets, and spoken webhook triggers.',
    },
    {
      src: '/screenshots/app-pill-glass.png',
      title: 'Live Filler-Word Removal Pill',
      caption: 'Word-by-word streaming with sweeping strikethrough and collapse animation on spoken fillers.',
    },
    {
      src: '/screenshots/app-home-light.png',
      title: 'Warm Light & Responsive Snap UI',
      caption: 'Adapts cleanly from full desktop to quarter-screen Windows snap layouts.',
    },
  ];
  return (
    <section className="section">
      <div className="container">
        <div className="section-head center">
          <div className="eyebrow">INSIDE DICTA v1.3.4</div>
          <h2 className="h2">Built for speed, clarity, and zero friction</h2>
          <p className="lead">
            Fresh captures of the desktop app in dark Apple Glass, light mode, and live floating dictation.
          </p>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: 18,
            marginTop: 28,
          }}
        >
          {shots.map((s) => (
            <div
              key={s.src}
              className="doc-card"
              style={{ margin: 0, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <img
                src={s.src}
                alt={s.title}
                style={{
                  width: '100%',
                  height: 210,
                  objectFit: 'cover',
                  objectPosition: 'top center',
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                }}
              />
              <div>
                <div style={{ fontWeight: 650, fontSize: 14 }}>{s.title}</div>
                <div style={{ fontSize: 12.5, opacity: 0.78, marginTop: 2 }}>{s.caption}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function BottomCtaSection() {
  return (
    <section id="download" className="section">
      <div className="container">
        <ScrollDepthCard>
          <div className="bottom-cta-card">
          <PixelGlowGrid variant="cta" />
          <div className="bottom-cta-inner">
            <h2 className="h2">Give your voice a direct line<br />to every app</h2>
            <p className="lead" style={{ marginTop: 12, marginBottom: 26 }}>
              Download Dicta for Linux, Windows, or macOS in seconds. Free, MIT open source — star us on GitHub to support the project.
            </p>
            <div className="cta-btn-row">
              <a
                href="https://github.com/sraveshnandan/dicta/releases"
                target="_blank"
                rel="noreferrer"
                className="btn-hero-primary"
              >
                Download for free <ArrowRight size={15} />
              </a>
              <GitHubStarButton variant="hero" label="Star on GitHub" />
            </div>
          </div>
        </div>
        </ScrollDepthCard>
      </div>
    </section>
  );
}
