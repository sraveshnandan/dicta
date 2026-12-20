const CLEANUP_DEMOS = [
  {
    raw: `<span class="strike-red">Um,</span> let's meet at <span class="strike-red">two… actually, make that</span> three. Just a quick coffee?`,
    clean: `Let's meet at 3.<br />Just a quick coffee?`,
    chips: [['BACKTRACK 2 → 3', true], ['FILLER REMOVED', false], ['SENTENCE CASE', false]]
  },
  {
    raw: `<span class="strike-red">So, uh,</span> I wanted to <span class="strike-red">like</span> check if the build is ready <span class="strike-red">you know</span> for QA.`,
    clean: `I wanted to check if the build is ready for QA.`,
    chips: [['FILLER REMOVED', true], ['CLEAN PROSE', false]]
  },
  {
    raw: `Agenda for Friday <span class="strike-red">colon</span> hiring update, Q1 roadmap, then open Q and A.`,
    clean: `Agenda for Friday:<br />• Hiring update<br />• Q1 roadmap<br />• Open Q&amp;A`,
    chips: [['SMART LIST', true], ['PUNCTUATION', false]]
  },
  {
    raw: `Ping <span class="strike-red">sar vesh</span> about the <span class="strike-red">grok</span> whisper PR in <span class="strike-red">dictate</span>.`,
    clean: `Ping Sarvesh about the Groq Whisper PR in Dicta.`,
    chips: [['DICTIONARY HINT', true], ['PROPER NOUNS', false]]
  },
  {
    raw: `Hey can you refactor format duration in <span class="strike-red">v s code</span> and add a unit test`,
    clean: `Refactor <code>formatDuration</code> and add a unit test.`,
    chips: [['AUTO-TONE: CODE', true], ['ACTIVE APP DETECTED', false]]
  }
];

function renderCleanup(idx) {
  const item = CLEANUP_DEMOS[idx] || CLEANUP_DEMOS[0];
  document.getElementById('cleanupRaw').innerHTML = item.raw;
  document.getElementById('cleanupClean').innerHTML = item.clean;
  document.getElementById('cleanupChips').innerHTML = item.chips
    .map(([label, isOrange]) => `<span class="chip ${isOrange ? 'orange' : ''}">● ${label}</span>`)
    .join('');
}

const cleanupTabs = document.getElementById('cleanupTabs');
if (cleanupTabs) {
  cleanupTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.cleanup-tab');
    if (!btn) return;
    document.querySelectorAll('.cleanup-tab').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    renderCleanup(Number(btn.dataset.step));
  });
  renderCleanup(0);
}

const menuBtn = document.getElementById('menuBtn');
if (menuBtn) {
  menuBtn.addEventListener('click', () => {
    document.getElementById('mobileMenu').classList.toggle('hidden');
  });
}

function applySiteTheme(theme) {
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolved = theme || localStorage.getItem('dicta_theme') || (prefersDark ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', resolved);
  const tBtn = document.getElementById('themeToggleBtn');
  if (tBtn) tBtn.textContent = resolved === 'dark' ? '☀' : '☾';
}

const themeToggleBtn = document.getElementById('themeToggleBtn');
if (themeToggleBtn) {
  themeToggleBtn.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'light';
    const next = cur === 'dark' ? 'light' : 'dark';
    localStorage.setItem('dicta_theme', next);
    applySiteTheme(next);
  });
}
applySiteTheme();
