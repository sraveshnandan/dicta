'use client';
import { useRef, useState } from 'react';
import { motion, useScroll, useTransform, useReducedMotion, type MotionValue } from 'framer-motion';
import { Check, KeyRound, Mic, Sparkles, Terminal } from 'lucide-react';
import { Reveal } from '../Reveal';

interface StickyStepProps {
  index: number;
  progress: MotionValue<number>;
  range: [number, number];
  targetScale: number;
  children: React.ReactNode;
}

function StickyStepCard({
  index,
  progress,
  range,
  targetScale,
  children,
}: StickyStepProps) {
  const prefersReduced = useReducedMotion();
  const scale = useTransform(progress, range, [1, targetScale]);

  return (
    <div
      className="step-sticky-slot"
      style={{
        top: `${88 + index * 20}px`,
        zIndex: index + 1,
      }}
    >
      <motion.div
        className="step-card"
        style={
          prefersReduced
            ? undefined
            : {
                scale,
                transformOrigin: 'top center',
              }
        }
      >
        {children}
      </motion.div>
    </div>
  );
}

export function SetupStepsSection() {
  const [osTab, setOsTab] = useState<'linux' | 'windows' | 'macos'>('linux');
  const [keyTested, setKeyTested] = useState(true);
  const stackRef = useRef<HTMLDivElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: stackRef,
    offset: ['start 120px', 'end end'],
  });

  const osShortcuts = {
    linux: { keys: ['Ctrl', 'Space'], note: 'Works on Hyprland (Wayland) & X11' },
    windows: { keys: ['Ctrl', 'Win'], note: 'Global low-level hook + SendInput' },
    macos: { keys: ['⌥ Opt', 'Space'], note: 'Universal Accessibility paste' },
  };

  return (
    <section id="how-it-works" className="section">
      <div className="container">
        <Reveal>
          <div className="section-head center">
            <h2 className="h2">Up and running in<br />thirty seconds</h2>
            <p className="lead">
              No account creation, no credit card, and no heavy local GPU weights. Download the binary, paste your free Groq key, and start dictating.
            </p>
          </div>
        </Reveal>

        <div ref={stackRef} className="steps-stack-scroll">
          {/* Step 01 */}
          <StickyStepCard
            index={0}
            progress={scrollYProgress}
            range={[0, 0.72]}
            targetScale={0.93}
          >
            <div className="step-copy">
              <div className="step-num">01</div>
              <h3 className="h3-lg">Drop in your Groq API key</h3>
              <p className="muted">
                Create a free API key in your Groq Console and paste it once. Dicta persists it locally and tracks your 28,800s daily free audio quota.
              </p>
              <ul className="step-bullets">
                <li><Check size={14} /> Free tier gives 8 hours of Whisper audio per day</li>
                <li><Check size={14} /> Saved locally in your machine&apos;s storage</li>
                <li><Check size={14} /> Auto-fetches available Groq cleanup models</li>
              </ul>
            </div>

            <div className="step-stage">
              <div className="st-modal">
                <div className="st-modal-head">
                  <span className="st-modal-title">Connect Groq Engine</span>
                  <span className="st-pill-ok">28,800s/day free</span>
                </div>
                <div className="st-key-box">
                  <KeyRound size={14} />
                  <code>gsk_live_dicta_9f28••••••••••••7c4a</code>
                </div>
                <button
                  type="button"
                  onClick={() => setKeyTested((v) => !v)}
                  className="st-action-btn"
                >
                  {keyTested ? '✓ Connected · whisper-large-v3-turbo' : 'Test Groq Connection'}
                </button>
                <div className="st-quota-wrap">
                  <div className="st-quota-labels">
                    <span>Daily Groq Audio Quota</span>
                    <span>28,420s left</span>
                  </div>
                  <div className="st-quota-track">
                    <div className="st-quota-fill" style={{ width: '96%' }} />
                  </div>
                </div>
              </div>
            </div>
          </StickyStepCard>

          {/* Step 02 */}
          <StickyStepCard
            index={1}
            progress={scrollYProgress}
            range={[0.36, 1]}
            targetScale={0.965}
          >
            <div className="step-copy">
              <div className="step-num">02</div>
              <h3 className="h3-lg">Press your global hotkey anywhere</h3>
              <p className="muted">
                Whether you&apos;re inside T3 Code, a terminal, Slack, or a browser tab, press your shortcut to open the floating pill HUD without leaving your window.
              </p>
              <ul className="step-bullets">
                <li><Check size={14} /> Native Hyprland Wayland &amp; X11 keybind integration</li>
                <li><Check size={14} /> Push-to-talk or tap-to-toggle modes</li>
                <li><Check size={14} /> Always-Warm Mic captures the very first syllable</li>
              </ul>
            </div>

            <div className="step-stage">
              <div className="st-hotkey-card">
                <div className="st-os-tabs">
                  {(['linux', 'windows', 'macos'] as const).map((os) => (
                    <button
                      key={os}
                      type="button"
                      onClick={() => setOsTab(os)}
                      className={`st-os-tab ${osTab === os ? 'active' : ''}`}
                    >
                      {os === 'linux' ? 'Linux' : os === 'windows' ? 'Windows' : 'macOS'}
                    </button>
                  ))}
                </div>
                <div className="st-keycaps">
                  <kbd className="st-kbd">{osShortcuts[osTab].keys[0]}</kbd>
                  <span className="st-plus">+</span>
                  <kbd className="st-kbd">{osShortcuts[osTab].keys[1]}</kbd>
                </div>
                <div className="st-hud-mini">
                  <span className="st-hud-dot" />
                  <Mic size={12} />
                  <span>Listening…</span>
                </div>
                <div className="st-os-note">{osShortcuts[osTab].note}</div>
              </div>
            </div>
          </StickyStepCard>

          {/* Step 03 */}
          <StickyStepCard
            index={2}
            progress={scrollYProgress}
            range={[0.7, 1]}
            targetScale={1}
          >
            <div className="step-copy">
              <div className="step-num">03</div>
              <h3 className="h3-lg">Speak messy, paste polished</h3>
              <p className="muted">
                Stop talking and Dicta transcribes, cleans hesitations, matches the tone of your active app, and pastes directly into your cursor.
              </p>
              <ul className="step-bullets">
                <li><Check size={14} /> Wayland (<code className="inline-code">wl-copy</code> + <code className="inline-code">wtype</code>), X11, Win &amp; macOS paste</li>
                <li><Check size={14} /> Backtrack &amp; filler-word removal in ~340ms</li>
                <li><Check size={14} /> Automatic clipboard restore after pasting</li>
              </ul>
            </div>

            <div className="step-stage">
              <div className="st-paste-card">
                <div className="st-paste-head">
                  <span className="st-paste-badge"><Sparkles size={11} /> Target: T3 Code</span>
                  <span className="st-paste-lat">340ms</span>
                </div>
                <div className="st-paste-raw">
                  “uh create a new branch called feat slash voice hud, no wait, feat slash fluid ui”
                </div>
                <div className="st-paste-arrow">↓ Cleaned &amp; auto-pasted</div>
                <div className="st-paste-editor">
                  <Terminal size={13} />
                  <span>git checkout -b feat/fluid-ui</span>
                  <span className="st-cursor" />
                </div>
              </div>
            </div>
          </StickyStepCard>
        </div>
      </div>
    </section>
  );
}
