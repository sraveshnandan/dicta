'use client';
import { useRef, useState } from 'react';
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
  const [activeTab, setActiveTab] = useState<'t3code' | 'gmail' | 'messages'>('t3code');
  const DEMOS: Record<
    't3code' | 'gmail' | 'messages',
    {
      label: string;
      icon: typeof Terminal;
      tone: string;
      stats: string;
      rawParts: Array<{ text: string; removed?: boolean }>;
      cleaned: string;
      tags: string[];
    }
  > = {
    t3code: {
      label: 'T3 Code (Architect)',
      icon: Terminal,
      tone: 'Prompt Architect',
      stats: '340ms · 3 fillers swept',
      rawParts: [
        { text: 'hey so ' },
        { text: 'um', removed: true },
        { text: ' refactor the retry logic in groq ' },
        { text: 'dot js', removed: true },
        { text: ' to handle 429 rate limits and ' },
        { text: 'uh', removed: true },
        { text: ' fall back to whisper large v3 ' },
        { text: 'actually', removed: true },
        { text: ' keep the timeout at 15 seconds' },
      ],
      cleaned:
        'Goal: Refactor retry logic in groq.js to handle HTTP 429 rate limits.\nContext: Fall back to whisper-large-v3 on 429 or 5xx responses.\nConstraints: Preserve 15s request timeout.',
      tags: ['Filler sweep', 'Symbol casing', 'Architect format'],
    },
    gmail: {
      label: 'Gmail',
      icon: Mail,
      tone: 'Structured Email',
      stats: '310ms · 1 backtrack fixed',
      rawParts: [
        { text: 'hey hana ' },
        { text: 'um', removed: true },
        { text: ' three things for the offsite one book the bus for ' },
        { text: 'eight make that', removed: true },
        { text: ' nine am two send the menu three confirm dietary notes' },
      ],
      cleaned:
        'Hi Hana,\n\nThree updates for the offsite:\n1. Book the bus for 9:00 AM\n2. Send over the menu\n3. Confirm dietary notes',
      tags: ['Backtrack fix', 'Numbered list', 'Email tone'],
    },
    messages: {
      label: 'Messages',
      icon: MessageSquare,
      tone: 'Casual Chat',
      stats: '260ms · 2 fillers swept',
      rawParts: [
        { text: 'oh and no onions ' },
        { text: 'um', removed: true },
        { text: ' ' },
        { text: 'im like', removed: true },
        { text: ' ten minutes out' },
      ],
      cleaned: 'Oh, and no onions. I’m 10 minutes out.',
      tags: ['Filler sweep', 'Natural punctuation', 'Casual tone'],
    },
  };
  const current = DEMOS[activeTab];

  const TIERS = [
    {
      name: 'Built-in OS Dictation',
      tag: 'BASIC STT',
      price: '$0',
      period: 'OS built-in',
      featured: false,
      rows: [
        { ok: false, text: 'Live filler & backtrack removal' },
        { ok: false, text: 'Prompt Architect & Voice Actions' },
        { ok: false, text: 'Local whisper.cpp offline fallback' },
        { ok: false, text: 'Local MCP server for coding agents' },
      ],
    },
    {
      name: 'Closed-Source Tools',
      tag: 'SUBSCRIPTION',
      price: '$10-19',
      period: '/ month ($120-$228/yr)',
      featured: false,
      rows: [
        { ok: true, text: 'Filler removal & punctuation' },
        { ok: false, text: 'Prompt Architect & Voice Actions' },
        { ok: false, text: '100% offline local whisper.cpp' },
        { ok: false, text: 'Local MCP server (dicta mcp)' },
      ],
    },
    {
      name: 'Dicta',
      tag: 'MIT OPEN SOURCE',
      price: '$0',
      period: 'forever · BYOK or local',
      featured: true,
      rows: [
        { ok: true, text: 'Live filler & backtrack sweep' },
        { ok: true, text: 'Prompt Architect & Voice Actions' },
        { ok: true, text: '100% offline whisper.cpp GGUF' },
        { ok: true, text: 'Local MCP server (dicta mcp)' },
      ],
    },
  ];

  return (
    <section className="landing-section">
      <ScrollRevealSkel>
        <div className="ob-eyebrow">OS DICTATION VS. PAID TOOLS VS. DICTA</div>
        <h2 className="ob-h2">
          Built-in dictation types what it hears.<br />Dicta types what you meant.
        </h2>
        <p className="ob-lead">
          Compare raw OS speech-to-text, paid $19/mo subscriptions, and Dicta ($0 MIT open source).
        </p>

        <div className="ob-cmp-shell">
          <div className="ob-cmp-toolbar">
            <div className="ob-compare-tabs" role="tablist" aria-label="Comparison examples">
              {(Object.keys(DEMOS) as Array<keyof typeof DEMOS>).map((key) => {
                const TabIcon = DEMOS[key].icon;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === key}
                    onClick={() => setActiveTab(key)}
                    className={`ob-compare-tab ${activeTab === key ? 'is-active' : ''}`}
                  >
                    <TabIcon size={13} />
                    {DEMOS[key].label}
                  </button>
                );
              })}
            </div>
            <span className="ob-cmp-stats">{current.stats}</span>
          </div>

          <div className="ob-cmp-diff-grid">
            <div className="ob-cmp-pane ob-cmp-pane-raw">
              <div className="ob-cmp-pane-head">
                <span className="ob-cmp-pane-title">BUILT-IN OS DICTATION</span>
                <span className="ob-cmp-chip-bad">RAW STREAM</span>
              </div>
              <p className="ob-cmp-raw-text">
                {current.rawParts.map((part, i) =>
                  part.removed ? (
                    <span key={i} className="ob-cmp-del">
                      {part.text}
                    </span>
                  ) : (
                    <span key={i}>{part.text}</span>
                  )
                )}
              </p>
            </div>

            <div className="ob-cmp-pane ob-cmp-pane-clean">
              <div className="ob-cmp-pane-head">
                <span className="ob-cmp-pane-title is-dicta">DICTA · {current.tone.toUpperCase()}</span>
                <span className="ob-cmp-chip-good">PASTE READY</span>
              </div>
              <pre className="ob-compare-cleaned">{current.cleaned}</pre>
              <div className="ob-cmp-tags">
                {current.tags.map((tag) => (
                  <span key={tag} className="ob-cmp-tag">
                    <Check size={11} />
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="ob-cmp-tiers">
            {TIERS.map((tier) => (
              <div key={tier.name} className={`ob-cmp-tier${tier.featured ? ' is-featured' : ''}`}>
                <div className="ob-cmp-tier-top">
                  <span className="ob-cmp-tier-tag">{tier.tag}</span>
                  <div className="ob-cmp-tier-name">{tier.name}</div>
                  <div className="ob-cmp-tier-price-row">
                    <span className="ob-cmp-tier-price">{tier.price}</span>
                    <span className="ob-cmp-tier-period">{tier.period}</span>
                  </div>
                </div>
                <ul className="ob-cmp-tier-list">
                  {tier.rows.map((row) => (
                    <li key={row.text} className={row.ok ? 'is-ok' : 'is-no'}>
                      {row.ok ? <Check size={14} /> : <X size={14} />}
                      <span>{row.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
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
