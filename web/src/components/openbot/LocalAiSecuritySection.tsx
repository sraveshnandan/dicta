'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Globe, Lock, ShieldCheck, Terminal } from 'lucide-react';
import { DictaMark } from '../Navbar';
import BorderGlow from '../reactbits/BorderGlow';
import SpotlightCard from '../reactbits/SpotlightCard';
import { LocalAi3DCanvas } from './LocalAi3DCanvas';

const PIPELINE_STEPS = [
  {
    step: '01 · MIC',
    name: 'AudioWorklet',
    sub: '16kHz PCM in RAM',
    log: 'Step 1/4: AudioWorklet buffering 16kHz mono PCM in RAM (0 network calls)...',
  },
  {
    step: '02 · WASM AI',
    name: 'tinyasr.wasm',
    sub: 'VAD + Streaming ASR',
    log: 'Step 2/4: tinyasr.wasm running neural VAD + streaming ASR on local CPU...',
  },
  {
    step: '03 · POLISH',
    name: 'Local Cleanup',
    sub: 'Punctuation + Dict',
    log: 'Step 3/4: deterministicClean() + Custom Dictionary formatting locally...',
  },
  {
    step: '04 · PASTE',
    name: 'Cursor Insert',
    sub: 'Clipboard restored',
    log: 'Done: Pasted at cursor! Total uploaded: 0.0 KB · Cloud requests: 0.',
  },
];

const TINYASR_PACKS = [
  { id: 'en-ru-uk', label: 'en-ru-uk', info: 'en-ru-uk · 33.4 MB · English, Russian, Ukrainian' },
  { id: 'hi-mr-ur', label: 'hi-mr-ur', info: 'hi-mr-ur · 33.4 MB · Hindi, Marathi, Urdu' },
  { id: 'en-es-it-pt', label: 'es-it-pt', info: 'en-es-it-pt · 34.1 MB · Spanish, Italian, Portuguese' },
  { id: 'zh', label: 'zh', info: 'zh · 35.8 MB · Mandarin Chinese' },
  { id: 'ja', label: 'ja', info: 'ja · 34.2 MB · Japanese' },
  { id: 'more', label: '+32 packs', info: 'ar, de, fr, ko, nl, pl, tr, vi & 30 more · ~33 MB each' },
];

export function LocalAiSecuritySection() {
  const [activeStep, setActiveStep] = useState(0);
  const [isSimulating, setIsSimulating] = useState(false);
  const [selectedPack, setSelectedPack] = useState(TINYASR_PACKS[0]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const runSimulation = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setIsSimulating(true);
    setActiveStep(0);
    let idx = 0;
    timerRef.current = setInterval(() => {
      idx += 1;
      if (idx >= PIPELINE_STEPS.length) {
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = null;
        setIsSimulating(false);
        return;
      }
      setActiveStep(idx);
    }, 750);
  };

  return (
    <section id="local-ai" className="landing-section ob-local-ai-section">
      <div className="ob-local-hero-split">
        <div className="ob-local-ai-header">
          <div className="ob-local-ai-eyebrow">
            <span className="ob-local-ai-pulse" />
            ON-DEVICE AI · ZERO DATA LEAVES YOUR MACHINE
          </div>
          <h2 className="ob-h2">Full neural speech AI, running 100% locally.</h2>
          <p className="ob-lead">
            Skip the cloud completely. Dicta runs Telegram&apos;s Apache-2.0 <strong>TinyASR</strong> inside a local
            WebAssembly worker—neural VAD, streaming speech recognition, and punctuation with 0 bytes uploaded.
          </p>
        </div>
        <LocalAi3DCanvas active={isSimulating} />
      </div>

      <div className="ob-local-bento">
        <div className="ob-local-span-12">
          <BorderGlow
            edgeSensitivity={30}
            glowColor="142 70 58"
            backgroundColor="#111114"
            borderRadius={16}
            glowRadius={36}
            glowIntensity={0.85}
            coneSpread={25}
            animated
            colors={['#4ade80', '#38bdf8', '#e85535']}
            className="ob-local-border-card"
          >
            <div className="ob-local-card-inner">
              <div className="ob-local-card-top">
                <div className="ob-local-card-title">
                  <DictaMark size={20} />
                  <span>Air-Gapped Wasm Pipeline</span>
                  <span className="ob-local-badge ok">0.0 KB UPLOADED</span>
                </div>
                <button
                  type="button"
                  className="ob-local-sim-btn"
                  onClick={runSimulation}
                >
                  {isSimulating ? 'Running Locally…' : 'Simulate Local Dictation →'}
                </button>
              </div>

              <div className="ob-local-pipeline">
                {PIPELINE_STEPS.map((stage, i) => {
                  const active = i === activeStep;
                  return (
                    <motion.div
                      key={stage.step}
                      className={`ob-local-stage ${active ? 'active' : ''}`}
                      animate={{
                        y: active ? -2 : 0,
                        borderColor: active ? 'rgba(74, 222, 128, 0.7)' : 'rgba(255, 255, 255, 0.09)',
                      }}
                      transition={{ duration: 0.2 }}
                    >
                      <span className="ob-local-stage-step">{stage.step}</span>
                      <span className="ob-local-stage-name">{stage.name}</span>
                      <span className="ob-local-stage-sub">{stage.sub}</span>
                    </motion.div>
                  );
                })}
              </div>

              <div className="ob-local-telemetry">
                <span className="ob-local-telemetry-log">{PIPELINE_STEPS[activeStep].log}</span>
                <div className="ob-local-telemetry-metrics">
                  <span>
                    UPLOAD: <strong>0.0 KB</strong>
                  </span>
                  <span>
                    CLOUD CALLS: <strong>0</strong>
                  </span>
                  <span>
                    ENGINE: <strong>CPU WASM</strong>
                  </span>
                </div>
              </div>
            </div>
          </BorderGlow>
        </div>

        <div className="ob-local-span-7">
          <SpotlightCard
            spotlightColor="#e85535"
            intensity={0.35}
            borderGlow={0.8}
            className="ob-local-spotlight"
          >
            <div className="ob-local-card-inner">
              <div className="ob-local-card-top">
                <div className="ob-local-card-title">
                  <Globe size={16} />
                  <span>37 Packs · 75+ Languages</span>
                </div>
                <span className="ob-local-badge">~33 MB / pack</span>
              </div>

              <div className="ob-local-pack-pills">
                {TINYASR_PACKS.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    className={`ob-local-pack-pill ${selectedPack.id === pack.id ? 'selected' : ''}`}
                    onClick={() => setSelectedPack(pack)}
                  >
                    {pack.label}
                  </button>
                ))}
              </div>

              <div className="ob-local-pack-info">{selectedPack.info}</div>
            </div>
          </SpotlightCard>
        </div>

        <div className="ob-local-span-5">
          <SpotlightCard
            spotlightColor="#4ade80"
            intensity={0.35}
            borderGlow={0.8}
            className="ob-local-spotlight"
          >
            <div className="ob-local-card-inner">
              <div className="ob-local-card-top">
                <div className="ob-local-card-title">
                  <Lock size={16} />
                  <span>Zero-Disk &amp; SafeStorage</span>
                </div>
                <span className="ob-local-badge ok">AIR-GAPPED</span>
              </div>

              <ul className="ob-local-shield-list">
                <li>
                  <span>Incognito Mode</span>
                  <strong>RAM-only · 0 history</strong>
                </li>
                <li>
                  <span>OS Keychain</span>
                  <strong>DPAPI / Keychain / libsecret</strong>
                </li>
                <li>
                  <span>Accounts / Proxy</span>
                  <strong>None · Direct / Local</strong>
                </li>
              </ul>
            </div>
          </SpotlightCard>
        </div>

        <div className="ob-local-span-12">
          <SpotlightCard
            spotlightColor="#38bdf8"
            intensity={0.3}
            borderGlow={0.75}
            className="ob-local-spotlight"
          >
            <div className="ob-local-card-inner">
              <div className="ob-local-card-top">
                <div className="ob-local-card-title">
                  <ShieldCheck size={16} />
                  <span>Auditable MIT + Apache-2.0 Source</span>
                </div>
                <span className="ob-local-badge">
                  <Terminal size={11} style={{ display: 'inline', marginRight: 5, verticalAlign: '-1px' }} />
                  Inspect Every Line
                </span>
              </div>
              <div className="ob-local-code-ref">
                Worker: <strong>src/renderer/tinyasr-worker.js</strong> · Catalog: <strong>src/main/offline.js</strong>
                <br />
                No telemetry SDKs · No hidden relay servers · Verify air-gapped behavior in DevTools Network tab.
              </div>
            </div>
          </SpotlightCard>
        </div>
      </div>
    </section>
  );
}
