'use client';
import { useState } from 'react';
import {
  Search,
  Home,
  BookOpen,
  FileText,
  Sparkles,
  Mic,
  CheckCircle2,
  Hash,
  Terminal,
  Mail,
  MessageSquare,
  Cpu,
  Clock,
} from 'lucide-react';
import { DictaMark } from '../Navbar';

interface SessionItem {
  id: string;
  label: string;
  app: string;
  tone: string;
  latency: string;
  wpm: string;
  about: string;
  badge?: number;
  entries: {
    time: string;
    raw: string;
    clean: string;
    tag: string;
  }[];
  pinnedTerms: string[];
}

const SESSIONS: SessionItem[] = [
  {
    id: 't3-code',
    label: 't3-code',
    app: 'T3 Code · Editor',
    tone: 'Technical',
    latency: '340ms',
    wpm: '148 WPM',
    about: 'Strips filler words, formats camelCase symbols, and preserves CLI flags verbatim.',
    badge: 3,
    entries: [
      {
        time: '20:14',
        raw: 'uh refactor the audio pipeline to use, actually make that a 16 kilohertz mono WAV buffer',
        clean: 'Refactor the audio pipeline to use a 16kHz mono WAV buffer.',
        tag: 'BACKTRACK FIXED',
      },
      {
        time: '20:16',
        raw: 'run pnpm test and um verify Hyprland global shortcut binding works on Wayland',
        clean: 'Run pnpm test and verify Hyprland global shortcut binding works on Wayland.',
        tag: 'PROMPT BIASED',
      },
      {
        time: '20:18',
        raw: 'check if whisper large v3 turbo returns under four hundred milliseconds',
        clean: 'Check if whisper-large-v3-turbo returns under 400ms.',
        tag: 'TECHNICAL TONE',
      },
    ],
    pinnedTerms: ['Hyprland', 'whisper-large-v3-turbo', 'pnpm', 'Wayland'],
  },
  {
    id: 'slack-team',
    label: 'slack-team',
    app: 'Slack · #engineering',
    tone: 'Casual',
    latency: '310ms',
    wpm: '156 WPM',
    about: 'Keeps conversational warmth while removing "um", "like", and mid-sentence restarts.',
    badge: 2,
    entries: [
      {
        time: '19:42',
        raw: 'hey team, uh the Linux AppImage build is ready for testing, let me know if anything breaks',
        clean: 'Hey team, the Linux AppImage build is ready for testing. Let me know if anything breaks!',
        tag: 'FILLER REMOVED',
      },
      {
        time: '19:45',
        raw: 'we can ship the macOS notarized build tomorrow morning instead of tonight',
        clean: 'We can ship the macOS notarized build tomorrow morning instead of tonight.',
        tag: 'CASUAL TONE',
      },
    ],
    pinnedTerms: ['AppImage', 'macOS', 'Groq', 'Dicta'],
  },
  {
    id: 'gmail-drafts',
    label: 'gmail-drafts',
    app: 'Gmail · Compose',
    tone: 'Formal',
    latency: '390ms',
    wpm: '139 WPM',
    about: 'Structures spoken thoughts into crisp paragraphs with proper punctuation and sign-offs.',
    entries: [
      {
        time: '18:20',
        raw: 'hi Sarah, uh thanks for sending over the beta feedback, we patched the hotkey issue today',
        clean: 'Hi Sarah, thank you for sending over the beta feedback. We patched the hotkey issue today.',
        tag: 'FORMAL TONE',
      },
      {
        time: '18:21',
        raw: 'let us schedule a quick call Thursday at two, actually make that three PM',
        clean: 'Let us schedule a quick call on Thursday at 3:00 PM.',
        tag: 'BACKTRACK 2 → 3',
      },
    ],
    pinnedTerms: ['Thursday', 'Sarah', 'Beta', 'Hotkeys'],
  },
  {
    id: 'obsidian-notes',
    label: 'obsidian-notes',
    app: 'Obsidian · Daily Note',
    tone: 'Concise',
    latency: '295ms',
    wpm: '162 WPM',
    about: 'Turns rambling voice memos into scannable bullet points and action items.',
    entries: [
      {
        time: '17:05',
        raw: 'three things for tomorrow: first test whisper mode, second check quota bar, third push release',
        clean: '• Test Whisper Mode sensitivity\n• Verify 28,800s daily quota progress bar\n• Push v1.0 release builds',
        tag: 'LIST FORMATTED',
      },
    ],
    pinnedTerms: ['Whisper Mode', '28,800s', 'v1.0'],
  },
];

export default function HeroAppStage() {
  const [activeId, setActiveId] = useState<string>('t3-code');
  const [isListening, setIsListening] = useState(false);

  const session = SESSIONS.find((s) => s.id === activeId) || SESSIONS[0];

  const triggerPulse = () => {
    setIsListening(true);
    setTimeout(() => setIsListening(false), 1600);
  };

  return (
    <div className="hero-stage-outer">
      <div className="hero-stage-glow" aria-hidden="true" />
      <div className="hero-stage-window" role="region" aria-label="Interactive Dicta app preview">
        {/* Left Sidebar */}
        <aside className="hs-sidebar">
          <div className="hs-ws-head">
            <div className="hs-ws-brand">
              <DictaMark size={20} />
              <span>Dicta</span>
            </div>
            <span className="hs-status-pill">
              <span className="hs-dot-live" />
              Warm
            </span>
          </div>

          <div className="hs-search">
            <Search size={12} />
            <span>Search</span>
            <kbd>⌘K</kbd>
          </div>

          <div className="hs-nav-group">
            <div className="hs-nav-row active">
              <Home size={13} />
              <span>Home</span>
            </div>
            <div className="hs-nav-row">
              <BookOpen size={13} />
              <span>Dictionary</span>
            </div>
            <div className="hs-nav-row">
              <FileText size={13} />
              <span>Notes</span>
            </div>
            <div className="hs-nav-row">
              <Sparkles size={13} />
              <span>Snippets</span>
            </div>
          </div>

          <div className="hs-section-label">Active App Modes</div>
          <div className="hs-channel-list">
            {SESSIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveId(item.id)}
                className={`hs-channel-btn ${item.id === activeId ? 'active' : ''}`}
              >
                <span className="hs-ch-left">
                  <Hash size={12} />
                  <span>{item.label}</span>
                </span>
                {item.badge && <span className="hs-ch-badge">{item.badge}</span>}
              </button>
            ))}
          </div>

          <div className="hs-mic-footer">
            <button type="button" className="hs-sim-btn" onClick={triggerPulse}>
              <Mic size={12} />
              <span>{isListening ? 'Listening…' : 'Simulate Ctrl+Space'}</span>
            </button>
          </div>
        </aside>

        {/* Center Stream */}
        <div className="hs-main">
          <div className="hs-main-head">
            <div>
              <div className="hs-main-title">
                <Hash size={14} />
                <span>{session.label}</span>
                <span className="hs-tone-chip">{session.tone}</span>
              </div>
              <p className="hs-main-sub">{session.app} · Auto-matched active window</p>
            </div>
            <div className={`hs-pill-hud ${isListening ? 'listening' : ''}`}>
              <span className="hs-hud-dot" />
              <span>{isListening ? 'Listening 00:02' : 'Ready · Always-Warm'}</span>
            </div>
          </div>

          <div className="hs-feed">
            {session.entries.map((entry, idx) => (
              <div key={`${session.id}-${idx}`} className="hs-entry">
                <div className="hs-entry-meta">
                  <span className="hs-entry-app">{session.app.split(' · ')[0]}</span>
                  <span className="hs-entry-time">{entry.time}</span>
                  <span className="hs-entry-tag">{entry.tag}</span>
                </div>
                <div className="hs-entry-raw">“{entry.raw}”</div>
                <div className="hs-entry-clean">
                  <CheckCircle2 size={13} className="hs-check-icon" />
                  <span>{entry.clean}</span>
                </div>
              </div>
            ))}
          </div>

          {isListening && (
            <div
              style={{
                marginTop: 12,
                padding: '10px 14px',
                borderRadius: 14,
                background: 'linear-gradient(180deg, rgba(36, 36, 38, 0.9) 0%, rgba(20, 20, 22, 0.94) 100%)',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                boxShadow: '0 14px 32px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.16)',
                color: '#f5f5f3',
                fontSize: 12.5,
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.06em', color: '#e85535', marginBottom: 4 }}>
                LIVE · APPLE GLASS PILL
              </div>
              <div>
                hey team <span style={{ textDecoration: 'line-through', opacity: 0.45 }}>um</span> the Linux AppImage build is <span style={{ textDecoration: 'line-through', opacity: 0.45 }}>uh</span> ready for testing
              </div>
            </div>
          )}
        </div>

        {/* Right Details Inspector */}
        <aside className="hs-details">
          <div className="hs-details-title">Details</div>
          <div className="hs-details-block">
            <div className="hs-details-label">Tone Rule</div>
            <p className="hs-details-copy">{session.about}</p>
          </div>

          <div className="hs-details-block">
            <div className="hs-details-label">Pipeline</div>
            <div className="hs-meta-card">
              <Cpu size={13} />
              <div>
                <div className="hs-meta-val">16kHz PCM · whisper-v3-turbo</div>
                <div className="hs-meta-sub">Groq STT + Local Fallback · {session.latency}</div>
              </div>
            </div>
            <div className="hs-meta-card">
              <Clock size={13} />
              <div>
                <div className="hs-meta-val">{session.wpm}</div>
                <div className="hs-meta-sub">28,800s/day free quota</div>
              </div>
            </div>
          </div>

          <div className="hs-details-block">
            <div className="hs-details-label">Whisper Prompt Bias</div>
            <div className="hs-term-list">
              {session.pinnedTerms.map((term) => (
                <div key={term} className="hs-term-row">
                  <span className="hs-term-dot" />
                  <span>{term}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
