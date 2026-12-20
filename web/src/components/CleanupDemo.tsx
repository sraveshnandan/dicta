'use client';
import { useState, type ReactNode } from 'react';

interface CleanupStep {
  num: string;
  label: string;
  raw: ReactNode;
  clean: ReactNode;
  chips: Array<[string, boolean]>;
}

const STEPS: CleanupStep[] = [
  {
    num: '01',
    label: 'Change your mind',
    raw: (
      <>
        <span className="strike-red">Um,</span> let&apos;s meet at <span className="strike-red">two… actually, make that</span> three. Just a quick coffee?
      </>
    ),
    clean: (
      <>
        Let&apos;s meet at 3.<br />Just a quick coffee?
      </>
    ),
    chips: [['BACKTRACK 2 → 3', true], ['FILLER REMOVED', false], ['SENTENCE CASE', false]]
  },
  {
    num: '02',
    label: 'Drop the ums',
    raw: (
      <>
        <span className="strike-red">So, uh,</span> I wanted to <span className="strike-red">like</span> check if the build is ready <span className="strike-red">you know</span> for QA.
      </>
    ),
    clean: <>I wanted to check if the build is ready for QA.</>,
    chips: [['FILLER REMOVED', true], ['CLEAN PROSE', false]]
  },
  {
    num: '03',
    label: 'Make a list',
    raw: (
      <>
        Agenda for Friday <span className="strike-red">colon</span> hiring update, Q1 roadmap, then open Q and A.
      </>
    ),
    clean: (
      <>
        Agenda for Friday:<br />• Hiring update<br />• Q1 roadmap<br />• Open Q&amp;A
      </>
    ),
    chips: [['SMART LIST', true], ['PUNCTUATION', false]]
  },
  {
    num: '04',
    label: 'Spell the names',
    raw: (
      <>
        Ping <span className="strike-red">sar vesh</span> about the <span className="strike-red">grok</span> whisper PR in <span className="strike-red">dictate</span>.
      </>
    ),
    clean: <>Ping Sarvesh about the Groq Whisper PR in Dicta.</>,
    chips: [['DICTIONARY HINT', true], ['PROPER NOUNS', false]]
  },
  {
    num: '05',
    label: 'Match the app',
    raw: (
      <>
        Hey can you refactor format duration in <span className="strike-red">v s code</span> and add a unit test
      </>
    ),
    clean: (
      <>
        Refactor <code>formatDuration</code> and add a unit test.
      </>
    ),
    chips: [['AUTO-TONE: CODE', true], ['ACTIVE APP DETECTED', false]]
  }
];

export default function CleanupDemo() {
  const [idx, setIdx] = useState<number>(0);
  const cur = STEPS[idx];

  return (
    <div className="cleanup-grid">
      <div className="cleanup-tabs">
        {STEPS.map((s, i) => (
          <button
            key={s.num}
            type="button"
            className={`cleanup-tab ${i === idx ? 'active' : ''}`}
            onClick={() => setIdx(i)}
          >
            <span className="tab-num">{s.num}</span> {s.label} <span className="tab-dot" />
          </button>
        ))}
      </div>

      <div className="cleanup-card">
        <div className="cleanup-card-top">
          <span className="eyebrow">RAW — WHAT YOU SAID</span>
          <span className="eyebrow">RAW MODE · OFF</span>
        </div>
        <div className="cleanup-raw">{cur.raw}</div>
        <div className="cleanup-divider"><span>↓ POLISHED VIA GROQ</span></div>
        <div className="eyebrow" style={{ marginBottom: '8px' }}>CLEAN — WHAT YOU GET</div>
        <div className="cleanup-clean">{cur.clean}</div>
        <div className="chips-row">
          {cur.chips.map(([label, orange]) => (
            <span key={label} className={`chip ${orange ? 'orange' : ''}`}>● {label}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
