let state = null;
let platformInfo = { platform: 'linux', isWayland: false, hasEnvKey: false };
let recording = false;
let starting = false;
let cancelPendingStart = false;
let processing = false;
let noteDictateMode = false;
let autoNoteMode = false;
let noteViewMode = 'edit';
let activeNoteId = null;

let audioCtx = null;
let mediaStream = null;
let warmStream = null;
let mediaRecorder = null;
let recordedBlobs = [];
let pcmChunks = [];
let pcmProcessor = null;
let pcmMuteGain = null;
let pcmSampleRate = 48000;
let analyser = null;
let recStartTime = 0;
let rafId = 0;
let lastPillPush = 0;

let selectedHistId = null;
let histDetailTab = 'changes'; // 'cleaned' | 'raw' | 'changes'
let histPage = 0;
const HIST_PAGE_SIZE = 24;

let draftShortcuts = null;
let recordingActionKey = null;
let wizardStep = 0;

const LANGUAGES = [
  { code: 'en', native: 'English', en: 'ENGLISH' },
  { code: 'bn', native: 'বাংলা', en: 'BENGALI' },
  { code: 'es', native: 'Español', en: 'SPANISH' },
  { code: 'fr', native: 'Français', en: 'FRENCH' },
  { code: 'de', native: 'Deutsch', en: 'GERMAN' },
  { code: 'pt', native: 'Português', en: 'PORTUGUESE' },
  { code: 'hi', native: 'हिन्दी', en: 'HINDI' },
  { code: 'ar', native: 'العربية', en: 'ARABIC' },
  { code: 'zh', native: '中文', en: 'CHINESE' },
  { code: 'ja', native: '日本語', en: 'JAPANESE' },
  { code: 'ko', native: '한국어', en: 'KOREAN' },
  { code: 'th', native: 'ไทย', en: 'THAI' }
];

const SHORTCUT_ACTIONS = [
  { key: 'dictate', label: 'Dictate (Toggle)' },
  { key: 'pasteLast', label: 'Paste last dictation' },
  { key: 'openNotes', label: 'Open Notes / Scratchpad' },
  { key: 'showLastChanges', label: 'Show last changes' },
  { key: 'commandMode', label: 'Ask about selected text', labs: true },
  { key: 'cancel', label: 'Cancel', fixed: true }
];

const $ = (id) => document.getElementById(id);

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function log(msg) {
  const box = $('diagLog');
  if (!box) return;
  const ts = new Date().toLocaleTimeString();
  box.textContent = `[${ts}] ${msg}\n` + box.textContent.split('\n').slice(0, 60).join('\n');
}

let bannerActionHandler = null;

function showBanner(text, isError = false, actionLabel = 'Settings', onAction = null) {
  const b = $('banner');
  $('bannerText').textContent = text;
  $('bannerAction').textContent = actionLabel;
  bannerActionHandler = typeof onAction === 'function' ? onAction : null;
  b.classList.toggle('error', isError);
  b.classList.remove('hidden');
}

function hideBanner() {
  $('banner').classList.add('hidden');
}

const VIEW_TITLES = {
  home: 'Home',
  history: 'History',
  notes: 'Notes',
  dict: 'Dictionary',
  snips: 'Snippets',
  style: 'Style',
  settings: 'Settings'
};

function switchView(name) {
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === name);
  });
  document.querySelectorAll('.view').forEach((v) => {
    v.classList.toggle('active', v.id === `v-${name}`);
  });
  const titleEl = $('topbarViewTitle');
  if (titleEl) titleEl.textContent = VIEW_TITLES[name] || 'Dicta';
  const shell = $('appShell');
  if (shell) shell.classList.remove('mobile-nav-open');
}

function renderKeycaps(acc) {
  if (!acc) return '<span class="kbd">Unset</span>';
  const cmdLabel = platformInfo.platform === 'darwin' ? '⌘' : 'Ctrl';
  return acc
    .replace('CommandOrControl', cmdLabel)
    .split('+')
    .map((k) => `<span class="kbd">${escapeHtml(k)}</span>`)
    .join(' ');
}

function timeAgo(ts) {
  const sec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (sec < 60) return 'just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} h ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/* Word-level diff for History 'Changes' tab */
function computeWordDiffHtml(raw, cleaned) {
  const a = (raw || '').trim().split(/\s+/).filter(Boolean);
  const b = (cleaned || '').trim().split(/\s+/).filter(Boolean);
  if (!a.length) return escapeHtml(cleaned || '');
  if (raw === cleaned) return escapeHtml(cleaned);

  const m = a.length;
  const n = b.length;
  if (m * n > 4000) {
    return `<span class="diff-del">${escapeHtml(raw)}</span> <span class="diff-add">${escapeHtml(cleaned)}</span>`;
  }

  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i].toLowerCase() === b[j].toLowerCase()
        ? dp[i + 1][j + 1] + 1
        : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const out = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i].toLowerCase() === b[j].toLowerCase()) {
      out.push(escapeHtml(b[j]));
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push(`<span class="diff-del">${escapeHtml(a[i])}</span>`);
      i++;
    } else {
      out.push(`<span class="diff-add">${escapeHtml(b[j])}</span>`);
      j++;
    }
  }
  while (i < m) out.push(`<span class="diff-del">${escapeHtml(a[i++])}</span>`);
  while (j < n) out.push(`<span class="diff-add">${escapeHtml(b[j++])}</span>`);
  return out.join(' ');
}

function buildWhyReasons(raw, cleaned) {
  const reasons = [];
  if (!raw || raw.trim() === cleaned.trim()) {
    reasons.push(['No edits needed', 'Transcript was already clean and punctuated.']);
    return reasons;
  }
  const fillers = raw.match(/\b(um|uh|like|you know)\b/gi);
  if (fillers && fillers.length) {
    reasons.push(['Removed filler', `Removed ${fillers.slice(0, 3).map((f) => `"${f}"`).join(', ')}`]);
  }
  if (/\b(actually|no,|sorry)\b/i.test(raw)) {
    reasons.push(['Kept your correction', 'Applied your spoken self-correction']);
  }
  if (raw !== cleaned) {
    reasons.push(['Casing and punctuation', 'Formatted capitalization, spacing, and punctuation']);
  }
  return reasons;
}

/* Audio Encoding (16 kHz Mono PCM WAV with Silence Trim) */
function encodeWav16k(chunks, inputSampleRate) {
  let totalLen = 0;
  for (const c of chunks) totalLen += c.length;
  const merged = new Float32Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  const targetRate = 16000;
  const ratio = inputSampleRate / targetRate;
  const outLen = Math.max(1, Math.floor(merged.length / ratio));

  const pad = Math.floor(targetRate * 0.12);
  let start = 0;
  let end = outLen - 1;
  const thresh = 0.0015;
  while (start < end && Math.abs(merged[Math.floor(start * ratio)] || 0) < thresh) start++;
  while (end > start && Math.abs(merged[Math.floor(end * ratio)] || 0) < thresh) end--;
  if (end - start < targetRate * 0.15) {
    start = 0;
    end = outLen - 1;
  } else {
    start = Math.max(0, start - pad);
    end = Math.min(outLen - 1, end + pad);
  }

  const trimmedLen = Math.max(1, end - start + 1);
  // Reject only dead/muted mics (peak < 0.0005) or ultra-short clips (< 0.3s = 4800 samples at 16kHz)
  let peak = 0;
  const pcm = new Int16Array(trimmedLen);
  for (let i = 0; i < trimmedLen; i++) {
    const idx = Math.min(merged.length - 1, Math.floor((start + i) * ratio));
    const raw = merged[idx] || 0;
    const abs = Math.abs(raw);
    if (abs > peak) peak = abs;
    const s = Math.max(-1, Math.min(1, raw));
    pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }

  if (trimmedLen < 4800 || peak < 0.0005) {
    return null;
  }

  const buf = new ArrayBuffer(44 + pcm.length * 2);
  const view = new DataView(buf);
  const writeStr = (off, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + pcm.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, targetRate, true);
  view.setUint32(28, targetRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, pcm.length * 2, true);

  let p = 44;
  for (let i = 0; i < pcm.length; i++, p += 2) {
    view.setInt16(p, pcm[i], true);
  }
  return new Uint8Array(buf);
}

function drawIdleWave() {
  const canvas = $('wave');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#d2cfc6';
  const mid = canvas.height / 2;
  for (let x = 4; x < canvas.width; x += 8) {
    ctx.fillRect(x, mid - 1.5, 3, 3);
  }
}

let heardSpeech = false;
let lastSpeechAt = 0;

function drawLiveWave() {
  if (!recording || !analyser) return;
  const canvas = $('wave');
  const ctx = canvas.getContext('2d');
  const data = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(data);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const bars = Math.floor(canvas.width / 8);
  const mid = canvas.height / 2;
  let sum = 0;

  for (let i = 0; i < bars; i++) {
    const val = data[Math.min(data.length - 1, Math.floor((i / bars) * (data.length * 0.6)))] / 255;
    sum += val;
    const h = Math.max(3, val * (canvas.height - 4));
    ctx.fillStyle = val > 0.22 ? '#e85535' : '#52524e';
    ctx.fillRect(i * 8 + 2, mid - h / 2, 3, h);
  }

  const now = performance.now();
  const avgLevel = sum / Math.max(1, bars);
  if (avgLevel > 0.045) {
    heardSpeech = true;
    lastSpeechAt = now;
  } else if (
    state?.cfg?.autoStopSilence &&
    heardSpeech &&
    !noteDictateMode &&
    now - recStartTime > 1500 &&
    now - lastSpeechAt > 1200
  ) {
    stopRecording();
    return;
  }

  if (now - lastPillPush > 45) {
    lastPillPush = now;
    const level = Math.min(1, avgLevel * 2.2);
    const elapsedSec = (now - recStartTime) / 1000;
    window.voxa.setPillState({ visible: true, status: 'listening', level, elapsedSec, liveText: livePreviewText });
  }

  rafId = requestAnimationFrame(drawLiveWave);
}

async function populateMics() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const mics = devices.filter((d) => d.kind === 'audioinput');
    const sel = $('micSelect');
    const cur = state?.cfg?.micId || 'default';
    sel.innerHTML = '<option value="default">System Default</option>';
    mics.forEach((m, idx) => {
      const opt = document.createElement('option');
      opt.value = m.deviceId;
      opt.textContent = m.label || `Microphone ${idx + 1}`;
      sel.appendChild(opt);
    });
    sel.value = cur;
    const btTip = $('btMicTip');
    if (btTip) {
      const hasBt = mics.some((m) => /airpods|bluetooth|hands-free|hfp|buds|wh-\d+/i.test(m.label || ''));
      btTip.classList.toggle('hidden', !hasBt);
    }
  } catch (err) {
    log(`Mic enumeration failed: ${err.message}`);
  }
}

async function getMicStream() {
  const micId = state?.cfg?.micId;
  const constraints = {
    audio: {
      deviceId: micId && micId !== 'default' ? { exact: micId } : undefined,
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true
    }
  };
  if (state?.cfg?.warmMic && warmStream) {
    const tracks = warmStream.getAudioTracks();
    if (tracks.length && tracks[0].readyState === 'live') {
      tracks.forEach((t) => (t.enabled = true));
      return warmStream;
    }
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
    if (state?.cfg?.warmMic) warmStream = stream;
    return stream;
  } catch (err) {
    if (micId && micId !== 'default' && (err.name === 'OverconstrainedError' || err.name === 'NotFoundError')) {
      log(`Saved mic unavailable (${err.name}); falling back to default microphone.`);
      const fallback = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      if (state?.cfg?.warmMic) warmStream = fallback;
      return fallback;
    }
    throw err;
  }
}

async function syncWarmMic() {
  if (state?.cfg?.warmMic) {
    if (!warmStream || warmStream.getAudioTracks().every((t) => t.readyState !== 'live')) {
      try {
        const s = await getMicStream();
        if (!recording) s.getAudioTracks().forEach((t) => (t.enabled = false));
      } catch (err) {
        log(`Warm mic init failed: ${err.message}`);
      }
    }
  } else if (warmStream && !recording) {
    warmStream.getTracks().forEach((t) => t.stop());
    warmStream = null;
  }
}

let livePreviewText = '';
let meetingLoopbackStream = null;
let tinyAsrWorker = null;
let tinyAsrLoadedPack = null;
let tinyAsrActive = false;
let tinyAsrStopResolver = null;
let tinyAsrReadyCache = false;
let tinyAsrPackLabelCache = 'en-ru-uk';

async function refreshTinyAsrReadiness({ render = true } = {}) {
  const cfg = state?.cfg;
  if (!cfg || !window.voxa?.getTinyAsrStatus) return false;
  const pinned = Array.isArray(cfg.pinnedLangs) ? cfg.pinnedLangs : ['en'];
  const desiredLang = (cfg.lang || '').trim() || pinned[0] || 'en';
  try {
    const s = await window.voxa.getTinyAsrStatus({ packId: cfg.tinyasrPackId, lang: desiredLang });
    const nextReady = Boolean(s?.ready);
    const nextLabel = s?.pack?.id || cfg.tinyasrPackId || 'en-ru-uk';
    const changed = nextReady !== tinyAsrReadyCache || nextLabel !== tinyAsrPackLabelCache;
    tinyAsrReadyCache = nextReady;
    tinyAsrPackLabelCache = nextLabel;
    if (render && changed) renderAll();
    return nextReady;
  } catch {
    return tinyAsrReadyCache;
  }
}

function getEngineStatusInfo() {
  const cfg = state?.cfg || {};
  const engineMode = cfg.engineMode || 'auto';
  const hasKey = Boolean(cfg.groqKey || platformInfo.hasEnvKey);
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
  const allowLocal = Boolean(cfg.offlineFallback || engineMode === 'local');
  const tinyEnabled = Boolean(allowLocal && (cfg.offlineEngine || 'tinyasr') === 'tinyasr' && tinyAsrReadyCache);
  const whisperEnabled = Boolean(allowLocal && cfg.whisperModelPath);
  const hasLocal = tinyEnabled || whisperEnabled;
  const preferLocal = engineMode === 'local' || (engineMode === 'auto' && (!hasKey || (!isOnline && hasLocal)));
  const isReady = engineMode === 'local' ? hasLocal : (engineMode === 'groq' ? hasKey : (hasKey || hasLocal));
  const activeEngine = preferLocal
    ? (tinyEnabled ? 'tinyasr' : (whisperEnabled ? 'whisper' : 'none'))
    : (hasKey ? 'groq' : 'none');
  return { hasKey, isOnline, engineMode, preferLocal, tinyEnabled, whisperEnabled, hasLocal, isReady, activeEngine };
}

function formatEngineChip(engine) {
  if (engine === 'tinyasr') return '<span class="engine-chip local">On-Device · TinyASR</span>';
  if (engine === 'whisper') return '<span class="engine-chip local">Local · whisper.cpp</span>';
  if (engine === 'groq') return '<span class="engine-chip">Groq</span>';
  return '';
}

function downsampleTo16k(float32Chunk, inputRate) {
  if (!inputRate || inputRate === 16000) return new Float32Array(float32Chunk);
  const ratio = inputRate / 16000;
  const outLen = Math.max(1, Math.floor(float32Chunk.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    out[i] = float32Chunk[Math.min(float32Chunk.length - 1, Math.floor(i * ratio))];
  }
  return out;
}

async function ensureTinyAsrWorker(packId) {
  if (!tinyAsrWorker) {
    tinyAsrWorker = new Worker('tinyasr-worker.js');
    tinyAsrWorker.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.type === 'partial' && recording && tinyAsrActive) {
        livePreviewText = m.text || '';
        window.voxa.setPillState({
          visible: true,
          status: 'listening',
          level: 0.25,
          elapsedSec: (performance.now() - recStartTime) / 1000,
          engine: 'tinyasr',
          liveText: livePreviewText
        });
      } else if (m.type === 'final' && tinyAsrStopResolver) {
        const resolve = tinyAsrStopResolver;
        tinyAsrStopResolver = null;
        resolve(m.text || '');
      } else if (m.type === 'error') {
        log(`TinyASR note: ${m.text}`);
        if (tinyAsrStopResolver) {
          const resolve = tinyAsrStopResolver;
          tinyAsrStopResolver = null;
          resolve('');
        }
      }
    };
  }
  if (tinyAsrLoadedPack === packId) return true;
  const bufs = await window.voxa.loadTinyAsrBuffers(packId);
  await new Promise((resolve, reject) => {
    const onMsg = (ev) => {
      if (ev.data?.type === 'ready') {
        tinyAsrWorker.removeEventListener('message', onMsg);
        tinyAsrLoadedPack = bufs.file;
        resolve(true);
      } else if (ev.data?.type === 'error') {
        tinyAsrWorker.removeEventListener('message', onMsg);
        reject(new Error(ev.data.text));
      }
    };
    tinyAsrWorker.addEventListener('message', onMsg);
    tinyAsrWorker.postMessage(
      { type: 'init', vad: bufs.vad.buffer, para: bufs.para ? bufs.para.buffer : null, file: bufs.file, modelBuf: bufs.model.buffer },
      [bufs.vad.buffer, bufs.model.buffer, ...(bufs.para ? [bufs.para.buffer] : [])]
    );
  });
  return true;
}

async function startRecording(forNote = false, withSystemAudio = false, autoNote = false) {
  if (recording || starting || processing) return;
  const hasKey = Boolean(state?.cfg?.groqKey || platformInfo.hasEnvKey);
  const pinned = Array.isArray(state?.cfg?.pinnedLangs) ? state.cfg.pinnedLangs : ['en'];
  const desiredLang = (state?.cfg?.lang || '').trim() || pinned[0] || 'en';
  const engineMode = state?.cfg?.engineMode || 'auto';
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
  const wantLocal = engineMode === 'local' || (engineMode === 'auto' && (!hasKey || !isOnline));
  let tinyStatus = null;
  if (wantLocal && (state?.cfg?.offlineFallback || engineMode === 'local') && (state?.cfg?.offlineEngine || 'tinyasr') === 'tinyasr') {
    tinyStatus = await window.voxa.getTinyAsrStatus?.({ packId: state?.cfg?.tinyasrPackId, lang: desiredLang }).catch(() => null);
    tinyAsrReadyCache = Boolean(tinyStatus?.ready);
  }
  const hasTinyAsr = Boolean(tinyStatus?.ready);
  const hasLocal = Boolean((state?.cfg?.offlineFallback || engineMode === 'local') && (state?.cfg?.whisperModelPath || hasTinyAsr));
  const canRun = engineMode === 'local' ? hasLocal : (engineMode === 'groq' ? hasKey : (hasKey || hasLocal));
  if (!canRun) {
    const missingHint = engineMode === 'groq'
      ? 'Groq Only mode is active, but no Groq API key is configured. Add one in Settings.'
      : (tinyStatus?.pack
        ? `Download the "${tinyStatus.pack.label}" TinyASR pack (~${tinyStatus.pack.sizeMB} MB) in Settings -> Offline, or switch to Groq.`
        : 'Add your Groq API key or install a local offline model in Settings before dictating.');
    showBanner(missingHint, false, 'Open Settings');
    switchView('settings');
    return;
  }

  starting = true;
  cancelPendingStart = false;
  noteDictateMode = forNote;
  autoNoteMode = Boolean(forNote && autoNote);
  livePreviewText = '';
  tinyAsrActive = false;
  if (!wantLocal && hasKey) window.voxa.prewarm?.();
  if (wantLocal && hasTinyAsr && tinyStatus?.pack) {
    try {
      const packId = tinyStatus.pack.id;
      await ensureTinyAsrWorker(packId);
      const lang = tinyStatus.resolvedLang || desiredLang;
      tinyAsrWorker.postMessage({ type: 'start', file: tinyStatus.pack.file, lang });
      tinyAsrActive = true;
    } catch (err) {
      log(`TinyASR init fallback: ${err.message}`);
      tinyAsrActive = false;
    }
  }
  hideBanner();
  $('talkBtn').classList.add('recording');
  $('talkLbl').textContent = 'Stop';
  if (forNote) {
    const btn = autoNote ? $('noteAutoBtn') : (withSystemAudio ? $('noteMeetingBtn') : $('noteDictateBtn'));
    if (btn) {
      btn.textContent = autoNote ? 'Stop & Structure' : (withSystemAudio ? 'Stop Meeting' : 'Stop Dictating');
      btn.style.background = 'var(--accent)';
      btn.style.borderColor = 'var(--accent)';
    }
  }
  const activePillEngine = tinyAsrActive ? 'tinyasr' : (wantLocal && hasLocal ? 'whisper' : 'groq');
  $('stateLbl').textContent = state?.cfg?.whisperMode ? 'Listening (Whisper Mode)…' : (withSystemAudio ? 'Recording Meeting…' : 'Listening…');
  window.voxa.setPillState({ visible: true, status: 'listening', level: 0.1, elapsedSec: 0, engine: activePillEngine });

  try {
    mediaStream = await getMicStream();
    if (cancelPendingStart) {
      await cleanupAudio();
      resetMicUI('Cancelled');
      return;
    }
    audioCtx = new AudioContext();
    const source = audioCtx.createMediaStreamSource(mediaStream);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;

    let recordStream = mediaStream;
    if (withSystemAudio && navigator.mediaDevices?.getDisplayMedia) {
      try {
        meetingLoopbackStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        meetingLoopbackStream.getVideoTracks().forEach((t) => t.stop());
        const sysAudioTracks = meetingLoopbackStream.getAudioTracks();
        if (sysAudioTracks.length) {
          const mixedDest = audioCtx.createMediaStreamDestination();
          source.connect(mixedDest);
          const sysSrc = audioCtx.createMediaStreamSource(new MediaStream(sysAudioTracks));
          sysSrc.connect(mixedDest);
          source.connect(analyser);
          sysSrc.connect(analyser);
          recordStream = mixedDest.stream;
        }
      } catch (err) {
        log(`System audio loopback unavailable (${err.message}); recording mic only.`);
      }
    }
    if (state?.cfg?.whisperMode && recordStream === mediaStream) {
      const gain = audioCtx.createGain();
      gain.gain.value = 3.0;
      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -24;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(gain);
      gain.connect(comp);
      comp.connect(analyser);
      comp.connect(dest);
      recordStream = dest.stream;
    } else {
      source.connect(analyser);
    }

    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    pcmChunks = [];
    pcmSampleRate = audioCtx.sampleRate || 48000;
    try {
      if (audioCtx.audioWorklet) {
        await audioCtx.audioWorklet.addModule('pcm-worklet.js');
        pcmProcessor = new AudioWorkletNode(audioCtx, 'dicta-pcm-processor');
        pcmProcessor.port.onmessage = (ev) => {
          if (!recording) return;
          if (ev.data && ev.data.length) {
            pcmChunks.push(ev.data);
            if (tinyAsrActive && tinyAsrWorker) {
              const down = downsampleTo16k(ev.data, pcmSampleRate);
              tinyAsrWorker.postMessage({ type: 'audio', pcm: down }, [down.buffer]);
            }
          }
        };
      } else {
        pcmProcessor = audioCtx.createScriptProcessor(4096, 1, 1);
        pcmProcessor.onaudioprocess = (ev) => {
          if (!recording) return;
          const ch = ev.inputBuffer.getChannelData(0);
          if (ch && ch.length) pcmChunks.push(new Float32Array(ch));
        };
      }
      pcmMuteGain = audioCtx.createGain();
      pcmMuteGain.gain.value = 0;
      analyser.connect(pcmProcessor);
      pcmProcessor.connect(pcmMuteGain);
      pcmMuteGain.connect(audioCtx.destination);
    } catch {
      pcmProcessor = null;
      pcmMuteGain = null;
    }

    if (cancelPendingStart) {
      await cleanupAudio();
      resetMicUI('Cancelled');
      return;
    }

    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm';
    recordedBlobs = [];
    mediaRecorder = new MediaRecorder(recordStream, { mimeType });
    mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) recordedBlobs.push(e.data);
    };
    mediaRecorder.start(100);

    starting = false;
    recording = true;
    recStartTime = performance.now();
    heardSpeech = false;
    lastSpeechAt = recStartTime;
    if (window.__pillTimerId) clearInterval(window.__pillTimerId);
    window.__pillTimerId = setInterval(() => {
      if (!recording || !analyser) return;
      const buf = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      const avgLevel = Math.sqrt(sum / buf.length);
      const now = performance.now();
      if (avgLevel > 0.045) {
        heardSpeech = true;
        lastSpeechAt = now;
      } else if (
        state?.cfg?.autoStopSilence &&
        heardSpeech &&
        !noteDictateMode &&
        now - recStartTime > 1500 &&
        now - lastSpeechAt > 1200
      ) {
        stopRecording();
        return;
      }
      const level = Math.min(1, avgLevel * 2.2);
      const elapsedSec = (now - recStartTime) / 1000;
      const curEngine = tinyAsrActive ? 'tinyasr' : (!(state?.cfg?.groqKey || platformInfo.hasEnvKey) && state?.cfg?.offlineFallback ? 'whisper' : 'groq');
      window.voxa.setPillState({ visible: true, status: 'listening', level, elapsedSec, engine: curEngine, liveText: livePreviewText });
    }, 90);

    if (window.__previewTimerId) clearInterval(window.__previewTimerId);
    let previewInFlight = false;
    let previewCount = 0;
    let previewPaused = false;
    window.__previewTimerId = setInterval(async () => {
      if (!recording || tinyAsrActive || previewInFlight || previewPaused || !window.voxa.previewDictationChunk) return;
      if (state?.cfg?.livePreview === false || !recordedBlobs.length || previewCount >= 7) return;
      previewInFlight = true;
      previewCount += 1;
      try {
        const snap = new Blob(recordedBlobs, { type: mediaRecorder?.mimeType || 'audio/webm' });
        if (snap.size < 2500) return;
        const wavBytes = new Uint8Array(await snap.arrayBuffer());
        const res = await window.voxa.previewDictationChunk({ wavBytes, mimeType: snap.type || 'audio/webm' });
        if (recording && res?.ok && res.text) {
          livePreviewText = res.text;
          window.voxa.setPillState({
            visible: true,
            status: 'listening',
            level: 0.25,
            elapsedSec: (performance.now() - recStartTime) / 1000,
            liveText: livePreviewText
          });
        } else if (res && res.ok === false && res.rateLimited) {
          previewPaused = true;
        }
      } catch {
      } finally {
        previewInFlight = false;
      }
    }, 2800);
    drawLiveWave();
  } catch (err) {
    starting = false;
    cancelPendingStart = false;
    resetMicUI('Ready');
    window.voxa.setPillState({ visible: true, status: 'error', text: 'No microphone found' });
    setTimeout(() => window.voxa.setPillState({ visible: false }), 2200);
    log(`Recording start error: ${err.message}`);
    showBanner(`Microphone error: ${err.message}`, true);
    await cleanupAudio();
  }
}

function resetMicUI(label = 'Ready') {
  starting = false;
  cancelPendingStart = false;
  $('talkBtn').classList.remove('recording');
  $('talkLbl').textContent = 'Dictate';
  $('noteDictateBtn').textContent = 'Dictate Note';
  $('noteDictateBtn').style.background = '';
  $('noteDictateBtn').style.borderColor = '';
  if ($('noteAutoBtn')) {
    $('noteAutoBtn').textContent = 'Auto Note';
    $('noteAutoBtn').style.background = '';
    $('noteAutoBtn').style.borderColor = '';
  }
  if ($('noteMeetingBtn')) {
    $('noteMeetingBtn').textContent = 'Record Meeting';
    $('noteMeetingBtn').style.background = '';
    $('noteMeetingBtn').style.borderColor = '';
  }
  $('stateLbl').textContent = label;
  window.voxa.setPillState({ visible: false });
}

async function cleanupAudio() {
  cancelAnimationFrame(rafId);
  if (window.__pillTimerId) {
    clearInterval(window.__pillTimerId);
    window.__pillTimerId = null;
  }
  if (window.__previewTimerId) {
    clearInterval(window.__previewTimerId);
    window.__previewTimerId = null;
  }
  livePreviewText = '';
  if (meetingLoopbackStream) {
    meetingLoopbackStream.getTracks().forEach((t) => t.stop());
    meetingLoopbackStream = null;
  }
  if (pcmProcessor) {
    try { pcmProcessor.disconnect(); } catch {}
    if (pcmProcessor.port) pcmProcessor.port.onmessage = null;
    pcmProcessor.onaudioprocess = null;
    pcmProcessor = null;
  }
  if (pcmMuteGain) {
    try { pcmMuteGain.disconnect(); } catch {}
    pcmMuteGain = null;
  }
  if (audioCtx) {
    const ctxToClose = audioCtx;
    audioCtx = null;
    // Do not block stopRecording if PipeWire/PulseAudio takes time closing AudioContext
    Promise.race([
      ctxToClose.close().catch(() => {}),
      new Promise((r) => setTimeout(r, 250))
    ]).catch(() => {});
  }
  if (mediaStream) {
    if (state?.cfg?.warmMic && mediaStream === warmStream) {
      mediaStream.getAudioTracks().forEach((t) => (t.enabled = false));
    } else {
      mediaStream.getTracks().forEach((t) => t.stop());
    }
    mediaStream = null;
  }
}

async function stopRecording() {
  if (!recording) {
    console.log('[dicta] stopRecording ignored (not recording)');
    return;
  }
  recording = false;
  const durationSec = (performance.now() - recStartTime) / 1000;
  console.log(`[dicta] stopRecording: duration=${durationSec.toFixed(2)}s, pcmChunks=${pcmChunks.length}, blobs=${recordedBlobs.length}`);
  try {

  const capturedPcm = pcmChunks;
  const capturedRate = pcmSampleRate;
  pcmChunks = [];

  // Synchronous 16kHz PCM WAV path skips MediaRecorder container finalization delay
  const fastWav = capturedPcm.length ? encodeWav16k(capturedPcm, capturedRate) : null;

  let blob = null;
  if (fastWav) {
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      try { mediaRecorder.stop(); } catch {}
    }
  } else if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    blob = await new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve(new Blob(recordedBlobs, { type: mediaRecorder?.mimeType || 'audio/webm' }));
      };
      mediaRecorder.onstop = done;
      setTimeout(done, 600);
      try { mediaRecorder.stop(); } catch { done(); }
    });
  }
  mediaRecorder = null;
  recordedBlobs = [];
  await cleanupAudio();

  const wasTinyAsr = tinyAsrActive;
  tinyAsrActive = false;
  let preTranscribedText = '';
  if (wasTinyAsr && tinyAsrWorker) {
    preTranscribedText = await new Promise((resolve) => {
      const timer = setTimeout(() => {
        tinyAsrStopResolver = null;
        resolve(livePreviewText || '');
      }, 3000);
      tinyAsrStopResolver = (txt) => {
        clearTimeout(timer);
        resolve(txt || livePreviewText || '');
      };
      tinyAsrWorker.postMessage({ type: 'stop' });
    });
  }

  $('talkBtn').classList.remove('recording');
  $('noteDictateBtn').textContent = 'Dictate Note';
  $('noteDictateBtn').style.background = '';
  $('noteDictateBtn').style.borderColor = '';
  if ($('noteAutoBtn')) {
    $('noteAutoBtn').textContent = 'Auto Note';
    $('noteAutoBtn').style.background = '';
    $('noteAutoBtn').style.borderColor = '';
  }
  if ($('noteAutoBtn')) {
    $('noteAutoBtn').textContent = 'Auto Note';
    $('noteAutoBtn').style.background = '';
    $('noteAutoBtn').style.borderColor = '';
  }
  drawIdleWave();

  if (preTranscribedText && preTranscribedText.trim() && durationSec >= 0.35) {
    const wavBytes = fastWav ? new Uint8Array(fastWav) : new Uint8Array(0);
    await processCapturedAudio({ wavBytes, filename: 'audio.wav', mimeType: 'audio/wav', durationSec, preTranscribedText: preTranscribedText.trim() });
    return;
  }

  if (fastWav && durationSec >= 0.35) {
    const wavBytes = new Uint8Array(fastWav);
    console.log(`[dicta] Uploading 16kHz PCM WAV: duration=${durationSec.toFixed(2)}s, wavBytes=${wavBytes.byteLength}`);
    await processCapturedAudio({ wavBytes, filename: 'audio.wav', mimeType: 'audio/wav', durationSec });
    return;
  }

  if (durationSec < 0.35 || !blob || blob.size < 1000) {
    console.log(`[dicta] Too short/empty: duration=${durationSec.toFixed(2)}s, fastWav=${Boolean(fastWav)}, blobSize=${blob ? blob.size : 0}`);
    $('talkLbl').textContent = 'Dictate';
    $('stateLbl').textContent = 'Too short. Hold or speak longer';
    window.voxa.setPillState({ visible: false });
    return;
  }

  const wavBytes = new Uint8Array(await blob.arrayBuffer());
  console.log(`[dicta] Uploading webm: duration=${durationSec.toFixed(2)}s, webmBytes=${wavBytes.byteLength}`);
  await processCapturedAudio({ wavBytes, filename: 'audio.webm', mimeType: 'audio/webm', durationSec });
  } catch (err) {
    console.error('[dicta] stopRecording error:', err);
    resetMicUI('Error');
    showBanner(`Stop recording error: ${err.message}`, true);
  }
}

function formatPillError(msg = '') {
  const m = String(msg || '');
  if (/Missing Groq API key/i.test(m)) return 'Add Groq key';
  if (/\(401\)|invalid_api_key|unauthorized/i.test(m)) return 'Invalid API key';
  if (/\(429\)|rate.?limit/i.test(m)) return 'Rate limit - wait';
  if (/Network error|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|ECONNRESET/i.test(m)) return 'No internet';
  if (/\(413\)|too large/i.test(m)) return 'Audio too large';
  return 'Groq error';
}

let lastFailedAudio = null;

async function processCapturedAudio(audioPayload) {
  const { wavBytes, filename, mimeType, durationSec, preTranscribedText } = audioPayload;
  processing = true;
  $('talkBtn').classList.add('processing');
  $('talkLbl').textContent = 'Writing…';
  $('stateLbl').textContent = 'Writing it down…';
  const pendingEngine = preTranscribedText ? 'tinyasr' : (getEngineStatusInfo().activeEngine);
  window.voxa.setPillState({ visible: true, status: 'transcribing', text: 'Writing it down', engine: pendingEngine });

  const wasAutoNote = autoNoteMode;
  const wasNoteDictate = noteDictateMode;
  try {
    const res = await window.voxa.processDictation({
      wavBytes,
      filename,
      mimeType,
      durationSec,
      preTranscribedText,
      skipPaste: Boolean(wasAutoNote || wasNoteDictate)
    });

    lastFailedAudio = null;
    window.voxa.clearFailedAudio?.().catch(() => {});
    if (res.empty) {
      noteDictateMode = false;
      autoNoteMode = false;
      $('stateLbl').textContent = 'No speech detected';
      if (res.reason) log(res.reason);
      window.voxa.setPillState({ visible: false });
    } else {
      state = res.state;
      selectedHistId = res.entry.id;

      if (wasAutoNote) {
        autoNoteMode = false;
        noteDictateMode = false;
        $('stateLbl').textContent = 'Structuring note…';
        window.voxa.setPillState({ visible: true, status: 'tidying', text: 'Structuring note', engine: res.usedEngine || pendingEngine });
        try {
          const structured = await window.voxa.autoStructureNote(res.entry.text);
          const title = (structured?.title || res.entry.text.slice(0, 40)).trim();
          const body = (structured?.body || res.entry.text).trim();
          $('noteTitleInput').value = title;
          $('noteBodyInput').value = body;
          const note = { id: `${Date.now()}`, ts: Date.now(), title, text: body };
          activeNoteId = note.id;
          const nextNotes = [note, ...(state.notes || [])];
          state = await window.voxa.saveState({ notes: nextNotes });
          renderNotes();
          setNoteViewMode('view');
        } catch (structErr) {
          log(`Auto-note structure fallback: ${structErr.message}`);
          $('noteTitleInput').value = res.entry.text.slice(0, 40);
          $('noteBodyInput').value = res.entry.text;
        }
      } else if (wasNoteDictate) {
        const cur = $('noteBodyInput').value;
        $('noteBodyInput').value = cur ? `${cur}\n${res.entry.text}` : res.entry.text;
        noteDictateMode = false;
      }

      const ms = res.timings ? ` · ${res.timings.totalMs}ms` : '';
      const didPaste = Boolean(res.pasteResult?.pasted);
      $('stateLbl').textContent = (didPaste ? 'Inserted' : 'Copied to clipboard') + ms;

      window.voxa.setPillState({
        visible: true,
        status: 'delivered',
        text: didPaste ? 'Inserted' : 'Copied',
        engine: res.usedEngine || res.entry?.engine || pendingEngine,
        meta: `${res.entry.words} WORDS`
      });
      setTimeout(() => {
        if (!recording && !processing) window.voxa.setPillState({ visible: false });
      }, 1500);

      if (res.timings) {
        const pasteInfo = res.pasteResult?.method ? ` · Paste: ${res.pasteResult.method}` : '';
        log(`Timings: Whisper ${res.timings.whisperMs}ms · LLM ${res.timings.llmMs}ms · Paste ${res.timings.pasteMs}ms · Total ${res.timings.totalMs}ms${pasteInfo}`);
      }
      if (!didPaste && res.pasteResult?.note) {
        log(`Paste note: ${res.pasteResult.note}`);
      }
      if (res.cleanupWarning) {
        log(`Fallback note: ${res.cleanupWarning}`);
      }
      renderAll();
    }
  } catch (err) {
    if (!state?.cfg?.incognitoMode) {
      lastFailedAudio = audioPayload;
      window.voxa.saveFailedAudio?.(audioPayload).catch(() => {});
    }
    const pillMsg = formatPillError(err.message);
    log(`Processing error: ${err.message}`);
    const retryNote = !state?.cfg?.incognitoMode ? ` (Your ${durationSec.toFixed(1)}s recording is saved - click Retry)` : '';
    showBanner(`${err.message}${retryNote}`, true, state?.cfg?.incognitoMode ? null : 'Retry Audio', () => {
      if (!lastFailedAudio || processing) return;
      hideBanner();
      processCapturedAudio(lastFailedAudio);
    });
    $('stateLbl').textContent = pillMsg;
    window.voxa.setPillState({ visible: true, status: 'error', text: pillMsg });
    setTimeout(() => window.voxa.setPillState({ visible: false }), 2600);
  } finally {
    processing = false;
    $('talkBtn').classList.remove('processing');
    $('talkLbl').textContent = 'Dictate';
  }
}

let lastToggleAt = 0;
function toggleRecording(forNote = false, autoNote = false) {
  const now = performance.now();
  if (now - lastToggleAt < 220) return;
  lastToggleAt = now;
  if (starting) {
    cancelPendingStart = true;
    return;
  }
  if (recording) stopRecording();
  else startRecording(forNote, false, autoNote);
}

/* Renderers */
function updateGreeting() {
  if (!state) return;
  const { cfg } = state;
  const hr = new Date().getHours();
  const part = hr >= 5 && hr < 12 ? 'Good morning' : hr >= 12 && hr < 17 ? 'Good afternoon' : 'Good evening';
  const el = $('greeting');
  if (el) el.textContent = cfg.userName ? `${part}, ${cfg.userName}` : part;
}

function renderHome() {
  const { cfg, hist } = state;
  updateGreeting();

  const hk = cfg.shortcuts?.dictate || cfg.hotkey || 'CommandOrControl+Shift+Space';
  $('homeKeys').innerHTML = renderKeycaps(hk);
  $('sideKeys').innerHTML = `<span>Press</span> ${renderKeycaps(hk)}`;

  const { hasKey, engineMode, preferLocal, tinyEnabled, isReady } = getEngineStatusInfo();
  const topLabel = !isReady
    ? 'SETUP NEEDED'
    : (preferLocal
      ? (tinyEnabled ? `ON-DEVICE AI · ${tinyAsrPackLabelCache.toUpperCase()}` : 'LOCAL READY')
      : (engineMode === 'auto' ? 'AUTO · GROQ' : 'GROQ READY'));
  const badgeLabel = !isReady
    ? 'SETUP'
    : (preferLocal
      ? (tinyEnabled ? 'ON-DEVICE · TINYASR' : 'LOCAL')
      : (engineMode === 'auto' ? 'AUTO · GROQ' : 'GROQ'));
  $('topStatusPill').className = `status-pill ${isReady ? '' : 'warn'}`;
  $('topStatusPill').innerHTML = `<span class="dot ${isReady ? 'ok' : 'warn'}"></span> ${topLabel}`;
  $('engineBadge').className = `status-pill ${isReady ? '' : 'warn'}`;
  $('engineBadge').innerHTML = `<span class="dot ${isReady ? 'ok' : 'warn'}"></span> ${badgeLabel}`;
  if ($('homeEngineModeSel')) {
    $('homeEngineModeSel').querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.emode === engineMode));
  }
  if ($('engSpeechModel')) {
    $('engSpeechModel').textContent = preferLocal ? (tinyEnabled ? 'TinyASR Wasm' : 'whisper.cpp GGML') : 'Whisper v3 Turbo';
  }
  if ($('engTier')) {
    $('engTier').textContent = preferLocal ? '100% On-Device' : (engineMode === 'auto' ? 'Auto (Groq Cloud)' : 'Groq Cloud');
  }

  const totalWords = hist.reduce((s, h) => s + (h.words || 0), 0);
  const totalSec = hist.reduce((s, h) => s + (h.durationSec || 0), 0);
  const wpm = totalSec > 0 ? Math.round((totalWords / totalSec) * 60) : 0;
  const savedMin = Math.max(0, Math.round(totalWords / 40 - totalSec / 60));
  const savedFmt = savedMin >= 60 ? `${Math.floor(savedMin / 60)}h ${savedMin % 60}m` : `${savedMin}m`;

  $('sWords').textContent = totalWords.toLocaleString();
  $('sWordsSub').textContent = `Across ${hist.length} dictation${hist.length === 1 ? '' : 's'}`;
  $('sWpm').textContent = String(wpm);
  $('sSaved').textContent = savedFmt;

  const modeLabel = (cfg.mode || 'clean').charAt(0).toUpperCase() + (cfg.mode || 'clean').slice(1);
  if (preferLocal && tinyEnabled) {
    const polishTag = cfg.localLlmEnabled ? `TinyASR + ${cfg.localLlmModel || 'Local LLM'}` : 'TinyASR (Local)';
    $('engCleanup').textContent = (cfg.aiClean !== false && cfg.mode !== 'raw')
      ? `${modeLabel} · ${polishTag}`
      : 'Raw · TinyASR (Local)';
  } else {
    $('engCleanup').textContent = (cfg.aiClean !== false && cfg.mode !== 'raw')
      ? `${modeLabel} · ${!preferLocal && hasKey ? 'Groq' : (cfg.localLlmEnabled ? (cfg.localLlmModel || 'Local LLM') : 'Local')}`
      : 'Raw (off)';
  }
  const pinned = cfg.pinnedLangs || ['en'];
  $('engLangs').textContent = cfg.translateToEnglish
    ? 'Translate → EN'
    : (pinned.length === 1 ? `${pinned[0].toUpperCase()} · Pinned` : `Auto · ${pinned.length} pinned`);

  const DAILY_QUOTA_SEC = 28000;
  const usedSec = (state.use || []).reduce((s, u) => s + (u.s || 0), 0);
  const leftSec = Math.max(0, DAILY_QUOTA_SEC - usedSec);
  const pct = Math.min(100, (usedSec / DAILY_QUOTA_SEC) * 100);
  $('usageLeftTxt').textContent = `${leftSec.toLocaleString()}s left`;
  $('usageBar').style.width = `${pct.toFixed(1)}%`;
  $('usageBar').classList.toggle('high', pct >= 85);
  $('usageSubTxt').textContent = `${usedSec.toLocaleString()}s used of ${DAILY_QUOTA_SEC.toLocaleString()}s today (${pct.toFixed(1)}%)`;

  const recentBox = $('recentList');
  const recent = hist.slice(0, 4);
  if (!recent.length) {
    recentBox.innerHTML = '<div class="empty-state">No dictations yet. Press your shortcut to start.</div>';
    return;
  }
  recentBox.innerHTML = '';
  for (const item of recent) {
    const row = document.createElement('div');
    row.className = 'recent-row';
    row.innerHTML = `
      <div class="mode-icon-box">
        <svg class="pi-icon"><use href="#pi-mic-on"></use></svg>
      </div>
      <div class="recent-body">
        <div class="recent-text">${escapeHtml(item.text)}</div>
        <div class="recent-meta">${escapeHtml(item.appName || item.mode)} · ${escapeHtml(timeAgo(item.ts))} · ${item.words} words ${formatEngineChip(item.engine)}</div>
      </div>
      <button class="btn icon-only" title="Copy">
        <svg class="pi-icon"><use href="#pi-copy-default"></use></svg>
      </button>
    `;
    row.querySelector('.recent-body').onclick = () => {
      selectedHistId = item.id;
      switchView('history');
      renderHistory();
    };
    const copyBtn = row.querySelector('button');
    copyBtn.onclick = async () => {
      await window.voxa.writeClipboard(item.text);
      copyBtn.style.color = 'var(--ok-ink)';
      setTimeout(() => (copyBtn.style.color = ''), 1000);
    };
    recentBox.appendChild(row);
  }
}

function formatDateGroup(ts) {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'TODAY';
  if (d.toDateString() === yesterday.toDateString()) return 'YESTERDAY';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).toUpperCase();
}

function renderHistory() {
  const q = ($('histSearch').value || '').trim().toLowerCase();
  const filtered = q ? state.hist.filter((h) => h.text.toLowerCase().includes(q) || (h.raw || '').toLowerCase().includes(q)) : state.hist;

  const totalPages = Math.max(1, Math.ceil(filtered.length / HIST_PAGE_SIZE));
  if (histPage >= totalPages) histPage = totalPages - 1;
  const startIdx = histPage * HIST_PAGE_SIZE;
  const pageItems = filtered.slice(startIdx, startIdx + HIST_PAGE_SIZE);

  $('histRange').textContent = filtered.length
    ? `${startIdx + 1}–${Math.min(startIdx + HIST_PAGE_SIZE, filtered.length)} of ${filtered.length}`
    : '0 of 0';

  const listEl = $('histList');
  if (!pageItems.length) {
    listEl.innerHTML = '<div class="empty-state">No matching dictations.</div>';
    $('histDetail').innerHTML = '<div class="empty-state">No dictation selected.</div>';
    return;
  }

  if (!selectedHistId || !filtered.some((h) => h.id === selectedHistId)) {
    selectedHistId = pageItems[0].id;
  }

  listEl.innerHTML = '';
  let lastGrp = '';
  for (const item of pageItems) {
    const grp = formatDateGroup(item.ts);
    if (grp !== lastGrp) {
      lastGrp = grp;
      const lbl = document.createElement('div');
      lbl.className = 'date-lbl';
      lbl.textContent = grp;
      listEl.appendChild(lbl);
    }

    const row = document.createElement('div');
    row.className = `hist-item ${item.id === selectedHistId ? 'selected' : ''}`;
    const t = new Date(item.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    row.innerHTML = `
      <div class="hist-item-meta">${escapeHtml(item.mode)} · ${escapeHtml(t)} · ${item.words} words ${formatEngineChip(item.engine)}</div>
      <div class="hist-item-preview">${escapeHtml(item.text)}</div>
    `;
    row.onclick = () => {
      selectedHistId = item.id;
      renderHistory();
    };
    listEl.appendChild(row);
  }

  const sel = filtered.find((h) => h.id === selectedHistId) || pageItems[0];
  renderHistoryDetail(sel);
}

function renderHistoryDetail(item) {
  const box = $('histDetail');
  if (!item) {
    box.innerHTML = '<div class="empty-state">Select a dictation.</div>';
    return;
  }

  const t = new Date(item.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const raw = item.raw || item.text;
  let bodyHtml = '';
  if (histDetailTab === 'raw') {
    bodyHtml = escapeHtml(raw);
  } else if (histDetailTab === 'cleaned') {
    bodyHtml = escapeHtml(item.text);
  } else {
    bodyHtml = computeWordDiffHtml(raw, item.text);
  }

  const reasons = buildWhyReasons(raw, item.text);
  const reasonsHtml = reasons
    .map(([k, v]) => `<div class="why-row"><div class="why-label">${escapeHtml(k)}</div><div class="why-desc">${escapeHtml(v)}</div></div>`)
    .join('');

  box.innerHTML = `
    <div class="card-header" style="margin-bottom:8px;">
      <div>
        <div style="font-weight:600;font-size:14px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">${escapeHtml(item.mode)} ${formatEngineChip(item.engine)}</div>
        <div class="recent-meta">${escapeHtml(formatDateGroup(item.ts))} ${escapeHtml(t)} · ${item.words} words</div>
      </div>
      <div class="segmented" id="detailTabs">
        <button class="seg-btn ${histDetailTab === 'cleaned' ? 'active' : ''}" data-dtab="cleaned">Cleaned</button>
        <button class="seg-btn ${histDetailTab === 'raw' ? 'active' : ''}" data-dtab="raw">Raw</button>
        <button class="seg-btn ${histDetailTab === 'changes' ? 'active' : ''}" data-dtab="changes">Changes</button>
      </div>
    </div>

    <div class="diff-display">${bodyHtml}</div>

    <div class="why-box">
      <div class="eyebrow" style="margin-bottom:6px;">Why This Result</div>
      ${reasonsHtml}
    </div>

    <div class="detail-footer">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
        <button id="detPasteBtn" class="btn primary">Paste</button>
        <button id="detCopyBtn" class="btn">Copy</button>
        <button id="detAddWordBtn" class="btn">Add a word</button>
        <select id="detRerunSel" style="width:auto;height:32px;font-size:12px;">
          <option value="">Re-run as…</option>
          <option value="clean">Clean</option>
          <option value="email">Email</option>
          <option value="code">Code</option>
          <option value="notes">Notes</option>
          <option value="architect">Architect</option>
        </select>
      </div>
      <button id="detDelBtn" class="btn danger">Delete</button>
    </div>

    <div id="detLearnBar" class="learn-word-bar hidden">
      <input id="detLearnFrom" type="text" placeholder="Spoken / misheard" />
      <span style="color:var(--mute);">→</span>
      <input id="detLearnTo" type="text" placeholder="Correct spelling" />
      <button id="detLearnSaveBtn" class="btn primary" type="button">Save to Dictionary</button>
    </div>
  `;

  box.querySelectorAll('#detailTabs .seg-btn').forEach((b) => {
    b.onclick = () => {
      histDetailTab = b.dataset.dtab;
      renderHistoryDetail(item);
    };
  });

  $('detPasteBtn').onclick = () => window.voxa.pasteText(item.text);
  $('detCopyBtn').onclick = async () => {
    await window.voxa.writeClipboard(item.text);
    $('detCopyBtn').textContent = 'Copied';
    setTimeout(() => ($('detCopyBtn').textContent = 'Copy'), 1200);
  };
  $('detAddWordBtn').onclick = () => {
    const bar = $('detLearnBar');
    if (!bar) return;
    const rawWords = (item.raw || '').trim().split(/\s+/).filter(Boolean);
    const cleanWords = (item.text || '').trim().split(/\s+/).filter(Boolean);
    const diffIdx = rawWords.findIndex((w, i) => cleanWords[i] && w.toLowerCase() !== cleanWords[i].toLowerCase());
    $('detLearnFrom').value = diffIdx >= 0 ? rawWords[diffIdx].replace(/[.,!?]+$/g, '') : (rawWords[0] || '');
    $('detLearnTo').value = diffIdx >= 0 ? cleanWords[diffIdx].replace(/[.,!?]+$/g, '') : (cleanWords[0] || '');
    bar.classList.toggle('hidden');
  };
  $('detLearnSaveBtn').onclick = async () => {
    const from = $('detLearnFrom').value.trim();
    const to = $('detLearnTo').value.trim();
    if (!from || !to) return;
    state = await window.voxa.saveState({ dict: [...(state.dict || []), { from, to }] });
    $('detLearnSaveBtn').textContent = 'Saved ✓';
    renderAll();
    setTimeout(() => {
      const bar = $('detLearnBar');
      if (bar) bar.classList.add('hidden');
      if ($('detLearnSaveBtn')) $('detLearnSaveBtn').textContent = 'Save to Dictionary';
    }, 900);
  };
  $('detRerunSel').onchange = async (e) => {
    const targetMode = e.target.value;
    if (!targetMode) return;
    e.target.disabled = true;
    try {
      const res = await window.voxa.reprocessHistory({ id: item.id, mode: targetMode });
      if (res?.ok && res.state) {
        state = res.state;
        renderAll();
      }
    } catch (err) {
      showBanner(err.message || 'Could not re-process entry.', true);
    } finally {
      e.target.value = '';
      e.target.disabled = false;
    }
  };
  $('detDelBtn').onclick = async () => {
    state = await window.voxa.saveState({ hist: state.hist.filter((h) => h.id !== item.id) });
    selectedHistId = null;
    renderAll();
  };
}

function formatInlineMarkdown(escapedLine) {
  return escapedLine
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')
    .replace(/(\*\*|__)([^*_]+?)\1/g, '<strong>$2</strong>')
    .replace(/(\*|_)([^*_]+?)\1/g, '<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
}

function renderMarkdownToHtml(md) {
  const raw = String(md || '').replace(/\r\n/g, '\n');
  if (!raw.trim()) {
    return '<div class="empty-state" style="padding:28px 12px;">Nothing here yet. Switch to <strong>Edit</strong> (and type <code>/</code> for blocks) or click <strong>Auto Note</strong> to speak a structured note.</div>';
  }
  const lines = raw.split('\n');
  const out = [];
  let inCode = false;
  let listType = null;
  const closeList = () => {
    if (listType) {
      out.push(`</${listType}>`);
      listType = null;
    }
  };
  const parseTableCells = (row) => row.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
  const isTableSep = (row) => /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(row);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (/^```/.test(line.trim())) {
      closeList();
      if (!inCode) {
        inCode = true;
        const lang = line.trim().slice(3).trim();
        out.push(`<div class="note-code-wrap">${lang ? `<span class="note-code-lang">${escapeHtml(lang)}</span>` : ''}<pre><code>`);
      } else {
        inCode = false;
        out.push('</code></pre></div>');
      }
      continue;
    }
    if (inCode) {
      out.push(`${escapeHtml(line)}\n`);
      continue;
    }
    const trimmed = line.trim();
    if (!trimmed) {
      closeList();
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      closeList();
      out.push('<hr />');
      continue;
    }
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      closeList();
      const headers = parseTableCells(trimmed);
      out.push('<table><thead><tr>');
      for (const h of headers) out.push(`<th>${formatInlineMarkdown(escapeHtml(h))}</th>`);
      out.push('</tr></thead><tbody>');
      i += 1;
      while (i + 1 < lines.length && lines[i + 1].trim().includes('|')) {
        i += 1;
        const cells = parseTableCells(lines[i]);
        out.push('<tr>');
        for (let c = 0; c < headers.length; c += 1) {
          out.push(`<td>${formatInlineMarkdown(escapeHtml(cells[c] || ''))}</td>`);
        }
        out.push('</tr>');
      }
      out.push('</tbody></table>');
      continue;
    }
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      closeList();
      const lvl = hMatch[1].length;
      out.push(`<h${lvl}>${formatInlineMarkdown(escapeHtml(hMatch[2]))}</h${lvl}>`);
      continue;
    }
    const calloutMatch = trimmed.match(/^>\s+\[!(NOTE|TIP|WARNING|IMPORTANT)\]\s*(.*)$/i);
    if (calloutMatch) {
      closeList();
      const kind = calloutMatch[1].toLowerCase();
      const cls = kind === 'tip' ? ' tip' : kind === 'warning' ? ' warn' : '';
      const icon = kind === 'warning' ? 'pi-alert-triangle' : kind === 'tip' ? 'pi-sparkle-ai-01' : 'pi-information-circle';
      const bodyParts = [calloutMatch[2] || calloutMatch[1].toUpperCase()];
      while (i + 1 < lines.length && lines[i + 1].trim().startsWith('> ')) {
        i += 1;
        bodyParts.push(lines[i].trim().slice(2));
      }
      out.push(`<div class="note-callout${cls}"><svg class="pi-icon"><use href="#${icon}"></use></svg><div>${formatInlineMarkdown(escapeHtml(bodyParts.join(' ')))}</div></div>`);
      continue;
    }
    if (trimmed.startsWith('> ')) {
      closeList();
      out.push(`<blockquote>${formatInlineMarkdown(escapeHtml(trimmed.slice(2)))}</blockquote>`);
      continue;
    }
    const indentSpaces = (line.match(/^(\s*)/)?.[1] || '').length;
    const indentPx = Math.min(48, Math.floor(indentSpaces / 2) * 18);
    const taskMatch = trimmed.match(/^(?:[-*]|\d+\.)\s+\[([ xX])\]\s+(.*)$/);
    if (taskMatch) {
      if (listType !== 'ul') {
        closeList();
        listType = 'ul';
        out.push('<ul>');
      }
      const checked = taskMatch[1].toLowerCase() === 'x';
      const indentStyle = indentPx ? ` style="margin-left:${indentPx - 16}px;"` : '';
      out.push(`<li class="note-md-task${checked ? ' done' : ''}"${indentStyle}><input type="checkbox" data-line-idx="${i}" ${checked ? 'checked' : ''} /><span>${formatInlineMarkdown(escapeHtml(taskMatch[2]))}</span></li>`);
      continue;
    }
    const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
    if (ulMatch) {
      if (listType !== 'ul') {
        closeList();
        listType = 'ul';
        out.push('<ul>');
      }
      const indentStyle = indentPx ? ` style="margin-left:${indentPx}px;"` : '';
      out.push(`<li${indentStyle}>${formatInlineMarkdown(escapeHtml(ulMatch[1]))}</li>`);
      continue;
    }
    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (listType !== 'ol') {
        closeList();
        listType = 'ol';
        out.push('<ol>');
      }
      const indentStyle = indentPx ? ` style="margin-left:${indentPx}px;"` : '';
      out.push(`<li${indentStyle}>${formatInlineMarkdown(escapeHtml(olMatch[1]))}</li>`);
      continue;
    }
    closeList();
    out.push(`<p>${formatInlineMarkdown(escapeHtml(trimmed))}</p>`);
  }
  closeList();
  if (inCode) out.push('</code></pre></div>');
  return out.join('');
}

function setNoteViewMode(mode) {
  noteViewMode = mode === 'view' ? 'view' : 'edit';
  const viewEl = $('noteMarkdownView');
  const editEl = $('noteBodyInput');
  const tbEl = $('noteMdToolbar');
  const selEl = $('noteViewModeSel');
  $('noteSlashMenu')?.classList.add('hidden');
  if (selEl) {
    selEl.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.nmode === noteViewMode));
  }
  if (noteViewMode === 'view') {
    if (viewEl) {
      viewEl.innerHTML = renderMarkdownToHtml(editEl ? editEl.value : '');
      viewEl.classList.remove('hidden');
    }
    if (editEl) editEl.classList.add('hidden');
    if (tbEl) tbEl.classList.add('hidden');
  } else {
    if (viewEl) viewEl.classList.add('hidden');
    if (editEl) editEl.classList.remove('hidden');
    if (tbEl) tbEl.classList.remove('hidden');
  }
}

function updateNoteDocMeta(note) {
  const titleEl = $('noteTitleInput');
  const bodyEl = $('noteBodyInput');
  const metaEl = $('noteDocMeta');
  const statsEl = $('noteStats');
  const delBtn = $('noteDeleteBtn');
  if (delBtn) delBtn.classList.toggle('hidden', !activeNoteId);

  const text = (bodyEl?.value || '').trim();
  const words = text ? text.split(/\s+/).length : 0;
  const tasks = text.match(/^\s*[-*]\s+\[([ xX])\]/gm) || [];
  const doneTasks = tasks.filter((t) => /\[[xX]\]/.test(t)).length;

  if (metaEl) {
    const parts = [];
    parts.push(note?.ts ? `Updated ${timeAgo(note.ts)}` : 'New draft');
    parts.push(`${words} word${words === 1 ? '' : 's'}`);
    if (tasks.length) parts.push(`${doneTasks}/${tasks.length} tasks`);
    metaEl.textContent = parts.join(' · ');
  }
  if (statsEl) {
    statsEl.textContent = tasks.length
      ? `${words} words · ${doneTasks}/${tasks.length} tasks`
      : `${words} word${words === 1 ? '' : 's'}`;
  }
  if (!activeNoteId && titleEl && !titleEl.value && !text && metaEl) {
    metaEl.textContent = 'New draft · 0 words';
  }
}

function renderNotes() {
  const list = $('notesList');
  if (!list) return;
  const notes = state.notes || [];
  const query = ($('noteSearchInput')?.value || '').trim().toLowerCase();
  const filtered = query
    ? notes.filter((n) => `${n.title || ''} ${n.text || ''}`.toLowerCase().includes(query))
    : notes;

  const activeNote = notes.find((n) => n.id === activeNoteId) || null;
  updateNoteDocMeta(activeNote);

  if (!filtered.length) {
    list.innerHTML = `<div class="empty-state">${notes.length ? 'No matching notes.' : 'No saved notes yet.'}</div>`;
    return;
  }

  list.innerHTML = '';
  let currentGroup = '';
  for (const n of filtered) {
    const grp = formatDateGroup(n.ts || Date.now());
    if (grp !== currentGroup) {
      currentGroup = grp;
      const lbl = document.createElement('div');
      lbl.className = 'date-lbl';
      lbl.textContent = grp;
      list.appendChild(lbl);
    }

    const bodyText = (n.text || '').trim();
    const words = bodyText ? bodyText.split(/\s+/).length : 0;
    const tasks = bodyText.match(/^\s*[-*]\s+\[([ xX])\]/gm) || [];
    const doneTasks = tasks.filter((t) => /\[[xX]\]/.test(t)).length;
    const snippet = bodyText.replace(/[#*_`>\-\[\]]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 72);

    const item = document.createElement('div');
    item.className = `hist-item${n.id === activeNoteId ? ' selected' : ''}`;
    item.innerHTML = `
      <div class="hist-title-row">
        <div class="hist-title">${escapeHtml(n.title || 'Untitled note')}</div>
        ${tasks.length ? `<span class="note-task-pill">${doneTasks}/${tasks.length}</span>` : ''}
      </div>
      ${snippet ? `<div class="hist-text">${escapeHtml(snippet)}</div>` : ''}
      <div class="hist-meta">
        <span>${escapeHtml(timeAgo(n.ts))}</span>
        <span>${words}w</span>
      </div>
    `;
    item.onclick = () => {
      activeNoteId = n.id;
      $('noteTitleInput').value = n.title || '';
      $('noteBodyInput').value = n.text || '';
      setNoteViewMode('view');
      renderNotes();
    };
    list.appendChild(item);
  }
}

function renderShortcuts() {
  const current = draftShortcuts || { ...(state.cfg.shortcuts || {}) };
  const list = $('actionsList');
  list.innerHTML = '';

  for (const act of SHORTCUT_ACTIONS) {
    const row = document.createElement('div');
    row.className = 'action-row';
    const isRec = recordingActionKey === act.key;
    const badge = act.labs ? `<span class="status-pill labs" style="margin-left:8px;"><span class="dot warn"></span> LABS</span>` : '';
    row.innerHTML = `
      <div style="font-weight:500;">${escapeHtml(act.label)}${badge}</div>
      <div class="action-right">
        ${isRec
          ? `<span class="recording-pill">● Press the new keys…</span><button class="link-btn">Cancel</button>`
          : `<div>${renderKeycaps(current[act.key])}</div>${act.fixed ? '' : '<button class="btn">Change</button>'}`}
      </div>
    `;
    const btn = row.querySelector('button');
    if (btn) {
      btn.onclick = () => {
        recordingActionKey = isRec ? null : act.key;
        renderShortcuts();
      };
    }
    list.appendChild(row);
  }

  const saved = state.cfg.shortcuts || {};
  let diffCount = 0;
  if (draftShortcuts) {
    for (const act of SHORTCUT_ACTIONS) {
      if (draftShortcuts[act.key] !== saved[act.key]) diffCount++;
    }
  }
  const bar = $('unsavedBar');
  if (diffCount > 0) {
    $('unsavedText').textContent = `${diffCount} unsaved change${diffCount === 1 ? '' : 's'}`;
    bar.classList.remove('hidden');
  } else {
    bar.classList.add('hidden');
  }
}

function renderLanguages() {
  const pinned = state.cfg.pinnedLangs || ['en'];
  $('langPinnedHeader').textContent = `Your Languages · ${pinned.length} of 3 Pinned`;
  const grid = $('langGrid');
  grid.innerHTML = '';

  for (const lang of LANGUAGES) {
    const isPinned = pinned.includes(lang.code);
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `lang-tile ${isPinned ? 'pinned' : ''}`;
    tile.innerHTML = `
      <div class="lang-check">✓</div>
      <div class="lang-native">${escapeHtml(lang.native)}</div>
      <div class="lang-en">${escapeHtml(lang.en)}</div>
    `;
    tile.onclick = async () => {
      let next;
      if (isPinned) {
        if (pinned.length === 1) return; // keep at least 1
        next = pinned.filter((c) => c !== lang.code);
      } else {
        next = pinned.length >= 3 ? [...pinned.slice(1), lang.code] : [...pinned, lang.code];
      }
      state = await window.voxa.saveState({ cfg: { pinnedLangs: next } });
      renderLanguages();
      renderHome();
    };
    grid.appendChild(tile);
  }
  $('englishBoostChk').checked = state.cfg.englishBoost !== false;
}

function renderKeyValueRows(container, rows, keyName, valName, emptyMsg, onDelete) {
  if (!rows.length) {
    container.innerHTML = `<div class="empty-state">${escapeHtml(emptyMsg)}</div>`;
    return;
  }
  container.innerHTML = '';
  for (const r of rows) {
    const row = document.createElement('div');
    row.className = 'recent-row';
    row.innerHTML = `
      <div class="recent-body">
        <span style="font-weight:600;">${escapeHtml(r[keyName])}</span>
        <span style="color:var(--mute);margin:0 6px;">→</span>
        <span>${escapeHtml(r[valName])}</span>
      </div>
      <button class="btn danger">Remove</button>
    `;
    row.querySelector('button').onclick = () => onDelete(r);
    container.appendChild(row);
  }
}

function applyTheme(theme = 'system') {
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolved = theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;
  document.documentElement.setAttribute('data-theme', resolved);
  document.querySelectorAll('#themeSelector .seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.themeVal === theme);
  });
  const iconUse = document.querySelector('#quickThemeIcon use');
  if (iconUse) {
    iconUse.setAttribute('href', resolved === 'dark' ? '#pi-sun' : '#pi-moon');
  }
}

function renderAll() {
  if (!state) return;
  const { cfg, dict, snips } = state;
  applyTheme(cfg.theme || 'system');

  const { hasKey, preferLocal, tinyEnabled, isReady, engineMode } = getEngineStatusInfo();
  $('keyDot').className = `dot ${isReady ? 'ok' : 'warn'}`;
  $('keyStatus').textContent = !isReady
    ? 'Setup needed'
    : (preferLocal ? (tinyEnabled ? 'Ready (TinyASR Local)' : 'Ready (Local)') : (engineMode === 'auto' ? 'Ready (Auto · Groq)' : 'Ready to dictate'));
  if ($('settingsEngineModeSel')) {
    $('settingsEngineModeSel').querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.emode === engineMode));
  }

  document.querySelectorAll('#modeChips .seg-btn').forEach((c) => {
    c.classList.toggle('active', c.dataset.mode === cfg.mode);
  });

  $('userNameInput').value = cfg.userName || '';
  $('customPromptInput').value = cfg.customPrompt || '';
  $('wakeWordInput').value = cfg.wakeWord || 'Dicta';
  $('groqKeyInput').value = cfg.groqKey || '';
  $('aiCleanChk').checked = cfg.aiClean !== false;
  $('autoToneChk').checked = cfg.autoTone !== false;
  if ($('contextAwareChk')) $('contextAwareChk').checked = cfg.contextAware !== false;
  if ($('voiceEditChk')) $('voiceEditChk').checked = cfg.voiceEditSelected !== false;
  if ($('livePreviewChk')) $('livePreviewChk').checked = cfg.livePreview !== false;
  if ($('incognitoChk')) $('incognitoChk').checked = Boolean(cfg.incognitoMode);
  if ($('incognitoBadge')) $('incognitoBadge').classList.toggle('hidden', !cfg.incognitoMode);
  if ($('translateEnChk')) $('translateEnChk').checked = Boolean(cfg.translateToEnglish);
  if ($('codeSwitchChk')) $('codeSwitchChk').checked = cfg.codeSwitchPreserve !== false;
  if ($('adaptiveStyleChk')) $('adaptiveStyleChk').checked = cfg.adaptiveStyle !== false;
  $('whisperModeChk').checked = Boolean(cfg.whisperMode);
  $('warmMicChk').checked = Boolean(cfg.warmMic);
  $('autoPasteChk').checked = cfg.autoPaste !== false;
  if ($('restoreClipboardChk')) $('restoreClipboardChk').checked = cfg.restoreClipboard !== false;
  if ($('autoStopSilenceChk')) $('autoStopSilenceChk').checked = Boolean(cfg.autoStopSilence);
  $('showPillChk').checked = cfg.showPill !== false;
  $('notifyChk').checked = cfg.notify !== false;
  if ($('holdToTalkChk')) $('holdToTalkChk').checked = Boolean(cfg.holdToTalk);
  if ($('localLlmChk')) $('localLlmChk').checked = Boolean(cfg.localLlmEnabled);
  if ($('localLlmUrlInput')) $('localLlmUrlInput').value = cfg.localLlmUrl || 'http://127.0.0.1:11434';
  if ($('localLlmModelSelect') && cfg.localLlmModel) {
    const sel = $('localLlmModelSelect');
    if (![...sel.options].some((o) => o.value === cfg.localLlmModel)) {
      const opt = document.createElement('option');
      opt.value = cfg.localLlmModel;
      opt.textContent = cfg.localLlmModel;
      sel.appendChild(opt);
    }
    sel.value = cfg.localLlmModel;
  }
  if ($('cleanupIntensitySelector')) {
    const curInt = cfg.cleanupIntensity || 'balanced';
    document.querySelectorAll('#cleanupIntensitySelector .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.intensity === curInt);
    });
  }
  if ($('offlineFallbackChk')) $('offlineFallbackChk').checked = Boolean(cfg.offlineFallback);
  if ($('whisperCliPathInput')) $('whisperCliPathInput').value = cfg.whisperCppPath || 'whisper-cli';
  if ($('whisperModelPathInput')) $('whisperModelPathInput').value = cfg.whisperModelPath || '';

  const dq = ($('dictSearch').value || '').trim().toLowerCase();
  const fDict = dq ? dict.filter((d) => d.from.toLowerCase().includes(dq) || d.to.toLowerCase().includes(dq)) : dict;
  renderKeyValueRows($('dictList'), fDict, 'from', 'to', 'No dictionary words yet.', async (row) => {
    state = await window.voxa.saveState({ dict: dict.filter((d) => d !== row) });
    renderAll();
  });

  const sq = ($('snipSearch').value || '').trim().toLowerCase();
  const fSnips = sq ? snips.filter((s) => s.trigger.toLowerCase().includes(sq) || s.text.toLowerCase().includes(sq)) : snips;
  renderKeyValueRows($('snipList'), fSnips, 'trigger', 'text', 'No snippets yet.', async (row) => {
    state = await window.voxa.saveState({ snips: snips.filter((s) => s !== row) });
    renderAll();
  });

  renderHome();
  renderHistory();
  renderNotes();
  renderShortcuts();
  renderLanguages();
  renderCustomModes();
  renderVoiceActions();
  renderStyleMemory();
}

function renderCustomModes() {
  const box = $('customModeList');
  if (!box || !state) return;
  const modes = Array.isArray(state.customModes) ? state.customModes : [];
  if (!modes.length) {
    box.innerHTML = '<div class="empty-state">No custom modes yet. Add one above to reuse or auto-match by app.</div>';
    return;
  }
  box.innerHTML = '';
  const activeId = state.cfg?.activeCustomModeId || '';
  for (const m of modes) {
    const row = document.createElement('div');
    row.className = 'recent-item';
    const badge = m.appMatch ? ` · App: ${escapeHtml(m.appMatch)}` : '';
    const isAct = activeId === m.id && state.cfg?.mode === 'custom';
    row.innerHTML = `
      <div class="recent-body" style="cursor:pointer;">
        <div class="recent-text">${escapeHtml(m.name)}${isAct ? ' <span class="badge" style="margin-left:6px;">ACTIVE</span>' : ''}</div>
        <div class="recent-meta">${escapeHtml(m.prompt)}${badge}</div>
      </div>
      <button class="btn danger" style="height:28px;padding:0 10px;font-size:12px;">Delete</button>
    `;
    row.querySelector('.recent-body').onclick = async () => {
      state = await window.voxa.saveState({ cfg: { mode: 'custom', activeCustomModeId: m.id } });
      renderAll();
    };
    row.querySelector('button').onclick = async () => {
      const nextModes = modes.filter((x) => x.id !== m.id);
      const nextCfg = state.cfg?.activeCustomModeId === m.id ? { activeCustomModeId: '' } : {};
      state = await window.voxa.saveState({ customModes: nextModes, cfg: nextCfg });
      renderAll();
    };
    box.appendChild(row);
  }
}

function renderVoiceActions() {
  const box = $('voiceActionList');
  if (!box || !state) return;
  const actions = Array.isArray(state.voiceActions) ? state.voiceActions : [];
  if (!actions.length) {
    box.innerHTML = '<div class="empty-state">No voice actions yet. Add a spoken trigger above to append notes or trigger webhooks.</div>';
    return;
  }
  box.innerHTML = '';
  for (const a of actions) {
    const row = document.createElement('div');
    row.className = 'recent-item';
    const typeLabel = a.type === 'webhook' ? 'Webhook' : (a.type === 'shell' ? 'Command' : 'Append File');
    row.innerHTML = `
      <div class="recent-body">
        <div class="recent-text">${escapeHtml(a.trigger)} <span class="badge" style="margin-left:6px;">${typeLabel}</span></div>
        <div class="recent-meta">${escapeHtml(a.target)}</div>
      </div>
      <button class="btn danger" style="height:28px;padding:0 10px;font-size:12px;">Delete</button>
    `;
    row.querySelector('button').onclick = async () => {
      state = await window.voxa.saveState({ voiceActions: actions.filter((x) => x.id !== a.id) });
      renderAll();
    };
    box.appendChild(row);
  }
}

function renderStyleMemory() {
  const box = $('styleMemoryList');
  if (!box || !state) return;
  const rules = Array.isArray(state.styleMemory) ? state.styleMemory : [];
  if (!rules.length) {
    box.textContent = 'No learned style rules yet. Switch modes in History to teach Dicta your preferences.';
    return;
  }
  box.innerHTML = rules.slice(0, 5).map((r) => `<span class="badge" style="margin-right:6px;">${escapeHtml(r.rule || String(r))}</span>`).join('');
}

/* Setup Wizard (06 / 06) */
const WIZARD_STEPS = ['Welcome', 'Microphone', 'Groq Key', 'Shortcut', 'Try it', 'Style'];

function openWizard() {
  wizardStep = 0;
  $('wizardBackdrop').classList.remove('hidden');
  renderWizard();
}

function renderWizard() {
  const stepsEl = $('wizardSteps');
  stepsEl.innerHTML = WIZARD_STEPS.map((name, i) => `
    <div class="w-step ${i === wizardStep ? 'active' : ''}">
      <span class="w-step-num">${i < wizardStep ? '✓' : `0${i + 1}`}</span>
      <span>${name}</span>
    </div>
  `).join('');

  $('wizardStepCounter').textContent = `STEP ${wizardStep + 1} OF 6`;
  $('wizBackBtn').style.visibility = wizardStep === 0 ? 'hidden' : 'visible';
  $('wizNextBtn').textContent = wizardStep === 5 ? 'Finish' : 'Continue';

  const body = $('wizardContent');
  if (wizardStep === 0) {
    body.innerHTML = `
      <div>
        <h1 style="margin-bottom:8px;">Welcome to Dicta</h1>
        <p class="subtitle">Speak naturally in any app. Dicta transcribes via Groq Whisper v3 Turbo and cleans up filler words, self-corrections, and punctuation.</p>
        <div class="card" style="margin-top:20px;">
          <div class="field" style="margin-bottom:0;">
            <label for="wizName">Your first name (optional)</label>
            <input id="wizName" type="text" value="${escapeHtml(state.cfg.userName || '')}" placeholder="e.g. Sarvesh" />
          </div>
        </div>
      </div>
    `;
    $('wizName').onchange = async (e) => {
      state = await window.voxa.saveState({ cfg: { userName: e.target.value.trim() } });
    };
  } else if (wizardStep === 1) {
    body.innerHTML = `
      <div>
        <h1 style="margin-bottom:8px;">Microphone &amp; OS Readiness</h1>
        <p class="subtitle">Verify your audio input and confirm Dicta can auto-paste into your apps.</p>
        <div class="card" style="margin-top:16px;">
          <div class="field" style="margin-bottom:12px;">
            <label for="wizMic">Input device</label>
            <select id="wizMic">${$('micSelect').innerHTML}</select>
          </div>
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <button id="wizTestMicBtn" class="btn" type="button">Test Microphone (3s)</button>
            <span id="wizMicStatus" class="subtitle" style="margin:0;">Click to verify live audio input</span>
          </div>
        </div>
        <div class="card" style="margin-top:10px;">
          <div style="font-weight:600;font-size:13px;margin-bottom:4px;">OS Auto-Paste &amp; Permissions</div>
          <div id="wizPasteStatus" class="subtitle" style="margin:0;">Checking system capabilities…</div>
        </div>
      </div>
    `;
    window.voxa.getPlatformCaps?.().then((caps) => {
      const pEl = $('wizPasteStatus');
      if (!pEl || !caps) return;
      if (caps.platform === 'linux') {
        if (caps.canAutoPaste) {
          pEl.textContent = `Linux auto-paste ready ✓ (${[caps.hyprctl && 'hyprctl', caps.wtype && 'wtype', caps.ydotool && 'ydotool', caps.xdotool && 'xdotool'].filter(Boolean).join(', ')})`;
        } else {
          pEl.innerHTML = 'Clipboard-only right now. For auto-paste on Wayland/X11, install <code>wtype</code> + <code>wl-clipboard</code> (or <code>xdotool</code> on X11).';
        }
      } else if (caps.platform === 'darwin') {
        pEl.textContent = caps.canAutoPaste
          ? 'macOS Accessibility auto-paste ready ✓'
          : 'Enable Dicta in System Settings -> Privacy & Security -> Accessibility for auto-paste.';
      } else {
        pEl.textContent = 'Windows auto-paste ready ✓';
      }
    }).catch(() => {});
    $('wizMic').value = state.cfg.micId || 'default';
    $('wizMic').onchange = async (e) => {
      state = await window.voxa.saveState({ cfg: { micId: e.target.value } });
    };
    $('wizTestMicBtn')?.addEventListener('click', async () => {
      const statusEl = $('wizMicStatus');
      const btn = $('wizTestMicBtn');
      if (!statusEl || !btn) return;
      btn.disabled = true;
      statusEl.textContent = 'Listening for 3s… speak a few words';
      try {
        const stream = await getMicStream();
        const ctx = new AudioContext();
        const src = ctx.createMediaStreamSource(stream);
        const an = ctx.createAnalyser();
        an.fftSize = 256;
        src.connect(an);
        const buf = new Uint8Array(an.fftSize);
        let maxPeak = 0;
        const tEnd = performance.now() + 2600;
        await new Promise((resolve) => {
          const id = setInterval(() => {
            an.getByteTimeDomainData(buf);
            for (let i = 0; i < buf.length; i++) {
              const v = Math.abs((buf[i] - 128) / 128);
              if (v > maxPeak) maxPeak = v;
            }
            if (performance.now() >= tEnd) {
              clearInterval(id);
              resolve();
            }
          }, 80);
        });
        await ctx.close();
        if (!state?.cfg?.warmMic || stream !== warmStream) {
          stream.getTracks().forEach((t) => t.stop());
        } else {
          stream.getAudioTracks().forEach((t) => (t.enabled = false));
        }
        statusEl.textContent = maxPeak > 0.02
          ? `Mic working! Peak level ${(maxPeak * 100).toFixed(0)}%`
          : 'Mic connected, but very quiet — check input volume';
      } catch (err) {
        statusEl.textContent = `Mic error: ${err.message}. Check OS microphone permissions or switch Input device to Default.`;
      } finally {
        btn.disabled = false;
      }
    });
  } else if (wizardStep === 2) {
    const hasTinyReady = Boolean(state.cfg?.offlineFallback && (state.cfg?.offlineEngine || 'tinyasr') === 'tinyasr');
    const hasLocalReady = Boolean(state.cfg?.offlineFallback && (state.cfg?.whisperModelPath || hasTinyReady));
    body.innerHTML = `
      <div>
        <h1 style="margin-bottom:8px;">Connect Groq or On-Device TinyASR</h1>
        <p class="subtitle">Use a free Groq API key for sub-400ms cloud speed, or install Telegram TinyASR (~33 MB, 75 languages) to run 100% on-device with zero API key.</p>
        <div class="card" style="margin-top:14px;">
          <div class="field" style="margin-bottom:10px;">
            <label for="wizKey">Option 1: Groq Cloud API Key (Optional)</label>
            <div class="inline-form" style="margin-bottom:6px;">
              <input id="wizKey" type="password" value="${escapeHtml(state.cfg.groqKey || '')}" placeholder="gsk_..." />
              <button id="wizVerify" class="btn primary" type="button">Verify</button>
            </div>
            <div id="wizKeyMsg" class="subtitle" style="margin:0;"></div>
          </div>
          <button id="wizGetKey" class="btn" type="button">Get a free key at console.groq.com</button>
        </div>
        <div class="card" style="margin-top:10px;">
          <div style="font-weight:600;font-size:13px;margin-bottom:4px;">Option 2: Run 100% On-Device (TinyASR · No API Key Needed)</div>
          <p class="subtitle" style="margin:0 0 10px;">Downloads a compact ~33 MB INT4 Zipformer pack + Silero VAD + punctuation engine. Streams live offline on CPU across 75 languages.</p>
          <div class="inline-form" style="margin-bottom:6px;">
            <select id="wizOfflineModel"></select>
            <button id="wizSetupLocalBtn" class="btn primary" type="button">Install On-Device Pack</button>
          </div>
          <div id="wizLocalMsg" class="subtitle" style="margin:0;">${hasLocalReady ? 'On-device offline engine is enabled ✓' : ''}</div>
        </div>
      </div>
    `;
    $('wizGetKey').onclick = () => window.voxa.openExternal('https://console.groq.com/keys');
    $('wizVerify').onclick = async () => {
      const k = $('wizKey').value.trim();
      state = await window.voxa.saveState({ cfg: { groqKey: k } });
      const res = await window.voxa.verifyGroqKey(k);
      $('wizKeyMsg').textContent = res.ok ? `Valid ✓ (${res.chatModelsCount} chat models + Whisper)` : res.error;
      renderAll();
    };
    const pinned = Array.isArray(state?.cfg?.pinnedLangs) ? state.cfg.pinnedLangs : ['en'];
    const desiredLang = (state?.cfg?.lang || '').trim() || pinned[0] || 'en';
    window.voxa.getTinyAsrStatus?.({ packId: state?.cfg?.tinyasrPackId || 'en-ru-uk', lang: desiredLang }).then((s) => {
      const sel = $('wizOfflineModel');
      const models = s?.models;
      if (!sel || !Array.isArray(models)) return;
      sel.innerHTML = models.map((m) =>
        `<option value="${escapeHtml(m.id)}">${escapeHtml(m.label)} (~${m.sizeMB} MB)${m.installed ? ' ✓' : ''}</option>`
      ).join('');
      sel.value = s.pack?.id || 'en-ru-uk';
      if (s.ready && $('wizLocalMsg')) {
        $('wizLocalMsg').textContent = `On-device TinyASR (${s.pack?.label}) is ready ✓`;
        $('wizSetupLocalBtn').textContent = 'Ready ✓';
      }
    }).catch(() => {});
    $('wizSetupLocalBtn').onclick = async () => {
      const btn = $('wizSetupLocalBtn');
      const msg = $('wizLocalMsg');
      const packId = $('wizOfflineModel')?.value || 'en-ru-uk';
      btn.disabled = true;
      msg.textContent = 'Downloading TinyASR on-device pack (VAD + Punctuation + Language)…';
      try {
        const res = await window.voxa.downloadTinyAsrPack(packId);
        if (res?.ok && res.state) {
          state = res.state;
          msg.textContent = `On-device TinyASR (${packId}) installed and enabled ✓`;
          btn.textContent = 'Installed ✓';
          await refreshTinyAsrReadiness({ render: false });
          renderAll();
        } else {
          msg.textContent = res?.error || 'Download failed. You can retry anytime in Settings -> Offline.';
        }
      } catch (err) {
        msg.textContent = `${err.message || 'Local setup failed.'} (Check connection or retry in Settings -> Offline)`;
      } finally {
        btn.disabled = false;
      }
    };
  } else if (wizardStep === 3) {
    const hk = state.cfg.shortcuts?.dictate || 'CommandOrControl+Shift+Space';
    body.innerHTML = `
      <div>
        <h1 style="margin-bottom:8px;">Your dictation shortcut</h1>
        <p class="subtitle">Press this shortcut from any app to start and stop recording.</p>
        <div class="card" style="margin-top:20px;display:flex;align-items:center;justify-content:space-between;">
          <div>${renderKeycaps(hk)}</div>
          <button id="wizChangeHk" class="btn" type="button">Change in Settings</button>
        </div>
      </div>
    `;
    $('wizChangeHk').onclick = () => {
      $('wizardBackdrop').classList.add('hidden');
      switchView('settings');
      document.querySelector('[data-stab="shortcuts"]').click();
    };
  } else if (wizardStep === 4) {
    body.innerHTML = `
      <div>
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <h1>Try it once</h1>
          <div class="segmented" id="wizTryMode">
            <button class="seg-btn active" data-pm="clean">Chat</button>
            <button class="seg-btn" data-pm="email">Email</button>
          </div>
        </div>
        <p class="subtitle">Practice right here. Nothing leaves or saves to History.</p>
        <div class="card" style="margin-top:16px;">
          <input id="wizTryIn" type="text" value="Um, let's meet Tuesday, no, Thursday at three." />
          <div style="margin-top:10px;display:flex;justify-content:flex-end;">
            <button id="wizRunTry" class="btn primary" type="button">${(state?.cfg?.groqKey || platformInfo.hasEnvKey) ? 'Polish with Groq →' : 'Test Offline Cleanup →'}</button>
          </div>
          <div id="wizTryOut" class="diff-display" style="font-size:14px;padding:12px 0 4px;">Let's meet Thursday at three.</div>
        </div>
      </div>
    `;
    let pm = 'clean';
    body.querySelectorAll('#wizTryMode .seg-btn').forEach((b) => {
      b.onclick = () => {
        body.querySelectorAll('#wizTryMode .seg-btn').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        pm = b.dataset.pm;
      };
    });
    $('wizRunTry').onclick = async () => {
      $('wizTryOut').textContent = 'Polishing…';
      const r = await window.voxa.practiceCleanup({ rawText: $('wizTryIn').value, mode: pm });
      $('wizTryOut').textContent = r.ok ? r.cleaned : r.error;
    };
  } else {
    body.innerHTML = `
      <div>
        <h1 style="margin-bottom:8px;">Default style</h1>
        <p class="subtitle">Pick your default tone. You can switch anytime from Style.</p>
        <div class="card" style="margin-top:20px;">
          <div class="segmented" id="wizStyleSel">
            <button class="seg-btn ${state.cfg.mode === 'clean' ? 'active' : ''}" data-m="clean">Clean</button>
            <button class="seg-btn ${state.cfg.mode === 'email' ? 'active' : ''}" data-m="email">Email</button>
            <button class="seg-btn ${state.cfg.mode === 'code' ? 'active' : ''}" data-m="code">Code</button>
            <button class="seg-btn ${state.cfg.mode === 'notes' ? 'active' : ''}" data-m="notes">Notes</button>
            <button class="seg-btn ${state.cfg.mode === 'architect' ? 'active' : ''}" data-m="architect">Architect</button>
          </div>
        </div>
        <div class="card" style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <div style="font-weight:600;font-size:13px;">Built by Sravesh Nandan · MIT Open Source</div>
            <div class="subtitle" style="margin:2px 0 0;">Enjoying Dicta? Star the repo or follow on GitHub.</div>
          </div>
          <div style="display:flex;gap:8px;">
            <button id="wizStarBtn" type="button" class="btn primary">★ Star on GitHub</button>
            <button id="wizProfileBtn" type="button" class="btn">GitHub Profile</button>
          </div>
        </div>
      </div>
    `;
    $('wizStarBtn')?.addEventListener('click', () => window.voxa.openExternal('https://github.com/sraveshnandan/dicta'));
    $('wizProfileBtn')?.addEventListener('click', () => window.voxa.openExternal('https://github.com/sraveshnandan'));
    body.querySelectorAll('#wizStyleSel .seg-btn').forEach((b) => {
      b.onclick = async () => {
        state = await window.voxa.saveState({ cfg: { mode: b.dataset.m } });
        renderWizard();
      };
    });
  }
}

async function renderSystemCaps() {
  const el = $('sysCaps');
  if (!el) return;
  try {
    const caps = await window.voxa.getPlatformCaps();
    if (caps.platform === 'linux') {
      const pasteStatus = caps.canAutoPaste
        ? `Auto-paste ready (${[caps.hyprctl && 'hyprctl', caps.wtype && 'wtype', caps.ydotool && 'ydotool', caps.xdotool && 'xdotool'].filter(Boolean).join(', ')})`
        : 'Clipboard-only (install wtype, ydotool, or xdotool for automatic Ctrl+V)';
      const clipStatus = caps.wlCopy ? 'wl-copy available' : 'Electron clipboard';
      el.innerHTML = `Linux${caps.isWayland ? ' (Wayland + XWayland)' : ' (X11)'} · ${clipStatus} · <strong>${escapeHtml(pasteStatus)}</strong>`;
    } else if (caps.platform === 'darwin') {
      el.textContent = caps.canAutoPaste
        ? 'macOS · Accessibility auto-paste ready'
        : 'macOS · Enable Accessibility in System Settings -> Privacy & Security for auto-paste';
    } else {
      el.textContent = `${caps.platform} · Auto-paste ready`;
    }
  } catch (err) {
    el.textContent = `Could not inspect system capabilities: ${err.message}`;
  }
}

function keyEventToAccelerator(e) {
  const mods = [];
  if (e.ctrlKey || e.metaKey) mods.push('CommandOrControl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');

  const ignore = new Set(['Control', 'Shift', 'Alt', 'Meta']);
  if (ignore.has(e.key)) return null;

  let key = e.key;
  if (key === ' ') key = 'Space';
  else if (key.length === 1) key = key.toUpperCase();
  else if (key.startsWith('Arrow')) key = key.replace('Arrow', '');

  return [...mods, key].join('+');
}

async function init() {
  state = await window.voxa.loadState();
  // Restore persisted Groq key / theme from localStorage if userData store was reset or keyring failed
  const lsKey = (localStorage.getItem('dicta_groq_key') || '').trim();
  const lsTheme = localStorage.getItem('dicta_theme');
  const patchCfg = {};
  if (!state.cfg.groqKey && lsKey) patchCfg.groqKey = lsKey;
  if (lsTheme && state.cfg.theme !== lsTheme) patchCfg.theme = lsTheme;
  if (Object.keys(patchCfg).length) {
    state = await window.voxa.saveState({ cfg: patchCfg });
  } else if (state.cfg.groqKey && !lsKey) {
    localStorage.setItem('dicta_groq_key', state.cfg.groqKey);
  }
  platformInfo = await window.voxa.getPlatformInfo();
  const platClass = platformInfo.platform === 'darwin' ? 'platform-mac'
    : (platformInfo.platform === 'win32' ? 'platform-win' : 'platform-linux');
  document.body.classList.add(platClass);
  const cmdHint = $('cmdShortcutHint');
  if (cmdHint) cmdHint.textContent = platformInfo.platform === 'darwin' ? '⌘K' : 'Ctrl K';
  drawIdleWave();
  await populateMics();
  await refreshTinyAsrReadiness({ render: false });
  renderAll();
  syncWarmMic();
  renderSystemCaps();
  log(`Platform: ${platformInfo.platform} (Wayland: ${platformInfo.isWayland})`);

  if (!state.cfg.onboarded && !state.cfg.groqKey && !platformInfo.hasEnvKey) {
    openWizard();
  }

  window.voxa.loadFailedAudio?.().then((savedAudio) => {
    if (savedAudio && savedAudio.wavBytes) {
      lastFailedAudio = savedAudio;
      showBanner(
        `Recovered unsent ${Number(savedAudio.durationSec || 0).toFixed(1)}s recording from previous session.`,
        true,
        'Retry Audio',
        () => {
          if (!lastFailedAudio || processing) return;
          hideBanner();
          processCapturedAudio(lastFailedAudio);
        }
      );
    }
  }).catch(() => {});

  if (localStorage.getItem('voxa_sidebar_collapsed') === '1') {
    $('appShell').classList.add('sidebar-collapsed');
  }
  $('sidebarToggleBtn').addEventListener('click', () => {
    const collapsed = $('appShell').classList.toggle('sidebar-collapsed');
    localStorage.setItem('voxa_sidebar_collapsed', collapsed ? '1' : '0');
  });

  if ($('mobileMenuBtn')) {
    $('mobileMenuBtn').addEventListener('click', () => {
      $('appShell').classList.toggle('mobile-nav-open');
    });
  }
  if ($('mobileBackdrop')) {
    $('mobileBackdrop').addEventListener('click', () => {
      $('appShell').classList.remove('mobile-nav-open');
    });
  }
  if ($('quickThemeBtn')) {
    $('quickThemeBtn').addEventListener('click', async () => {
      const cur = document.documentElement.getAttribute('data-theme') || 'light';
      const next = cur === 'dark' ? 'light' : 'dark';
      state = await window.voxa.saveState({ cfg: { theme: next } });
      applyTheme(next);
    });
  }

  initCommandPalette();

  $('nav').addEventListener('click', (e) => {
    const btn = e.target.closest('.nav-btn');
    if (btn) switchView(btn.dataset.view);
  });
  $('settingsNavBtn').addEventListener('click', () => switchView('settings'));
  if ($('quitAppBtn')) {
    $('quitAppBtn').addEventListener('click', () => window.voxa.quitApp());
  }
  $('viewAllHistBtn').addEventListener('click', () => switchView('history'));
  $('tryNotesBtn').addEventListener('click', () => switchView('notes'));
  $('bannerAction').addEventListener('click', () => {
    if (bannerActionHandler) {
      bannerActionHandler();
    } else {
      switchView('settings');
    }
  });
  $('bannerClose').addEventListener('click', hideBanner);

  const bindHoldOrToggleButton = (btn, forNote, autoNote = false) => {
    if (!btn) return;
    let holdActive = false;
    let suppressNextClick = false;

    btn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !state?.cfg?.holdToTalk) return;
      if (recording || starting || processing) return;
      holdActive = true;
      suppressNextClick = true;
      try { btn.setPointerCapture(e.pointerId); } catch {}
      startRecording(forNote, false, autoNote);
    });

    const releaseHold = () => {
      if (!holdActive) return;
      holdActive = false;
      if (recording) stopRecording();
      else if (starting) cancelPendingStart = true;
    };

    btn.addEventListener('pointerup', releaseHold);
    btn.addEventListener('pointercancel', releaseHold);
    btn.addEventListener('click', () => {
      if (suppressNextClick) {
        suppressNextClick = false;
        return;
      }
      toggleRecording(forNote, autoNote);
    });
  };

  bindHoldOrToggleButton($('talkBtn'), false);
  bindHoldOrToggleButton($('noteAutoBtn'), true, true);
  bindHoldOrToggleButton($('noteDictateBtn'), true);
  if ($('noteMeetingBtn')) {
    $('noteMeetingBtn').addEventListener('click', () => {
      if (recording) stopRecording();
      else if (!starting && !processing) startRecording(true, true);
    });
  }

  $('modeChips').addEventListener('click', async (e) => {
    const chip = e.target.closest('.seg-btn');
    if (!chip) return;
    state = await window.voxa.saveState({ cfg: { mode: chip.dataset.mode } });
    renderAll();
  });

  $('histSearch').addEventListener('input', () => { histPage = 0; renderHistory(); });
  $('histPrevBtn').addEventListener('click', () => { if (histPage > 0) { histPage--; renderHistory(); } });
  $('histNextBtn').addEventListener('click', () => { histPage++; renderHistory(); });
  $('exportHistBtn').addEventListener('click', () => window.voxa.exportHistory());

  $('dictSearch').addEventListener('input', renderAll);
  $('snipSearch').addEventListener('input', renderAll);

  $('newNoteBtn').addEventListener('click', () => {
    activeNoteId = null;
    $('noteTitleInput').value = '';
    $('noteBodyInput').value = '';
    setNoteViewMode('edit');
    renderNotes();
  });
  $('noteSearchInput')?.addEventListener('input', renderNotes);
  $('noteBodyInput')?.addEventListener('input', () => {
    const activeNote = (state.notes || []).find((x) => x.id === activeNoteId) || null;
    updateNoteDocMeta(activeNote);
  });
  $('noteDeleteBtn')?.addEventListener('click', async () => {
    if (!activeNoteId) return;
    const notes = state.notes || [];
    const next = notes.filter((x) => x.id !== activeNoteId);
    activeNoteId = null;
    $('noteTitleInput').value = '';
    $('noteBodyInput').value = '';
    state = await window.voxa.saveState({ notes: next });
    setNoteViewMode('edit');
    renderNotes();
  });
  if ($('noteViewModeSel')) {
    $('noteViewModeSel').querySelectorAll('.seg-btn').forEach((b) => {
      b.addEventListener('click', () => setNoteViewMode(b.dataset.nmode || 'edit'));
    });
  }
  if ($('noteMdToolbar')) {
    $('noteMdToolbar').addEventListener('click', (e) => {
      const btn = e.target.closest('.note-md-btn');
      const ta = $('noteBodyInput');
      if (!btn || !ta) return;
      const kind = btn.dataset.md;
      const start = ta.selectionStart || 0;
      const end = ta.selectionEnd || 0;
      const val = ta.value;
      const sel = val.slice(start, end);
      let insert = sel;
      if (kind === 'h1') insert = `# ${sel || 'Heading'}`;
      else if (kind === 'h2') insert = `## ${sel || 'Section'}`;
      else if (kind === 'bold') insert = `**${sel || 'bold'}**`;
      else if (kind === 'italic') insert = `*${sel || 'italic'}*`;
      else if (kind === 'bullet') insert = `- ${sel || 'List item'}`;
      else if (kind === 'todo') insert = `- [ ] ${sel || 'Action item'}`;
      else if (kind === 'code') insert = `\`${sel || 'code'}\``;
      ta.value = `${val.slice(0, start)}${insert}${val.slice(end)}`;
      ta.focus();
      ta.selectionStart = ta.selectionEnd = start + insert.length;
      ta.dispatchEvent(new Event('input'));
    });
  }

  // Notion-Style Slash Command (/) IntelliSense & Smart Markdown Editor
  const NOTE_SLASH_COMMANDS = [
    { id: 'h1', group: 'Basic blocks', icon: 'H1', title: 'Heading 1', desc: 'Large section heading', cmd: '/h1', aliases: ['h1', 'heading1', 'title'], insert: '# ', cursorOffset: 2 },
    { id: 'h2', group: 'Basic blocks', icon: 'H2', title: 'Heading 2', desc: 'Medium section heading', cmd: '/h2', aliases: ['h2', 'heading2', 'sub'], insert: '## ', cursorOffset: 3 },
    { id: 'h3', group: 'Basic blocks', icon: 'H3', title: 'Heading 3', desc: 'Small section heading', cmd: '/h3', aliases: ['h3', 'heading3'], insert: '### ', cursorOffset: 4 },
    { id: 'todo', group: 'Basic blocks', icon: '☑', title: 'To-do list', desc: 'Track tasks with interactive checkboxes', cmd: '/todo', aliases: ['todo', 'task', 'check', 'checkbox'], insert: '- [ ] ', cursorOffset: 6 },
    { id: 'bullet', group: 'Basic blocks', icon: '•', title: 'Bulleted list', desc: 'Simple unordered bullet list', cmd: '/bullet', aliases: ['bullet', 'list', 'ul'], insert: '- ', cursorOffset: 2 },
    { id: 'numbered', group: 'Basic blocks', icon: '1.', title: 'Numbered list', desc: 'Ordered step-by-step list', cmd: '/numbered', aliases: ['numbered', 'ol', 'num', '1'], insert: '1. ', cursorOffset: 3 },
    { id: 'quote', group: 'Basic blocks', icon: '❝', title: 'Quote', desc: 'Highlight a quote or excerpt', cmd: '/quote', aliases: ['quote', 'blockquote'], insert: '> ', cursorOffset: 2 },
    { id: 'callout', group: 'Basic blocks', icon: '!', title: 'Callout', desc: 'Highlighted note callout block', cmd: '/callout', aliases: ['callout', 'note', 'tip', 'info'], insert: '> [!NOTE] ', cursorOffset: 10 },
    { id: 'code', group: 'Basic blocks', icon: '</>', title: 'Code block', desc: 'Fenced syntax block', cmd: '/code', aliases: ['code', 'fence', 'snippet'], insert: '```\n\n```', cursorOffset: 4 },
    { id: 'table', group: 'Basic blocks', icon: '⊞', title: 'Table', desc: '2-column Markdown data table', cmd: '/table', aliases: ['table', 'grid'], insert: '| Column 1 | Column 2 |\n| --- | --- |\n|  |  |', cursorOffset: 44 },
    { id: 'divider', group: 'Basic blocks', icon: '—', title: 'Divider', desc: 'Visual horizontal separator', cmd: '/divider', aliases: ['divider', 'hr', 'line'], insert: '---\n', cursorOffset: 4 },
    { id: 'date', group: 'Templates', icon: '◷', title: "Today's date", desc: 'Insert ISO date stamp', cmd: '/date', aliases: ['date', 'today'], getInsert: () => new Date().toISOString().slice(0, 10) },
    { id: 'meeting', group: 'Templates', icon: '✦', title: 'Meeting notes', desc: 'Agenda, Notes & Action Items template', cmd: '/meeting', aliases: ['meeting', 'sync', 'template'], insert: '## Agenda\n- \n\n## Notes\n- \n\n## Action Items\n- [ ] ', cursorOffset: 12 }
  ];

  const slashMenu = $('noteSlashMenu');
  const noteTa = $('noteBodyInput');
  let slashState = { open: false, start: 0, items: [], activeIdx: 0 };

  function getTextareaCaretCoords(textarea, pos) {
    const div = document.createElement('div');
    const cs = getComputedStyle(textarea);
    const props = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderLeftWidth', 'boxSizing', 'whiteSpace', 'wordWrap'];
    for (const p of props) div.style[p] = cs[p];
    div.style.position = 'absolute';
    div.style.visibility = 'hidden';
    div.style.width = `${textarea.clientWidth}px`;
    div.style.whiteSpace = 'pre-wrap';
    div.textContent = textarea.value.slice(0, pos);
    const span = document.createElement('span');
    span.textContent = textarea.value.slice(pos) || '.';
    div.appendChild(span);
    document.body.appendChild(div);
    const top = span.offsetTop - textarea.scrollTop;
    const left = span.offsetLeft - textarea.scrollLeft;
    document.body.removeChild(div);
    return { top, left };
  }

  function closeSlashMenu() {
    slashState = { open: false, start: 0, items: [], activeIdx: 0 };
    if (slashMenu) slashMenu.classList.add('hidden');
  }

  function applySlashCommand(cmd) {
    if (!noteTa || !cmd) return;
    const val = noteTa.value;
    const caret = noteTa.selectionStart || 0;
    const text = cmd.getInsert ? cmd.getInsert() : cmd.insert;
    const nextVal = `${val.slice(0, slashState.start)}${text}${val.slice(caret)}`;
    const nextPos = slashState.start + (cmd.cursorOffset !== undefined ? cmd.cursorOffset : text.length);
    noteTa.value = nextVal;
    noteTa.focus();
    noteTa.selectionStart = noteTa.selectionEnd = nextPos;
    closeSlashMenu();
    noteTa.dispatchEvent(new Event('input'));
  }

  function renderSlashMenu() {
    if (!slashMenu) return;
    if (!slashState.items.length) {
      slashMenu.innerHTML = '<div class="empty-state" style="padding:12px;font-size:12px;">No matching blocks</div>';
      return;
    }
    slashMenu.innerHTML = '';
    let lastGroup = '';
    slashState.items.forEach((cmd, idx) => {
      if (cmd.group !== lastGroup) {
        lastGroup = cmd.group;
        const grp = document.createElement('div');
        grp.className = 'note-slash-group';
        grp.textContent = cmd.group;
        slashMenu.appendChild(grp);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `note-slash-item${idx === slashState.activeIdx ? ' active' : ''}`;
      btn.setAttribute('role', 'option');
      btn.innerHTML = `
        <span class="note-slash-icon">${escapeHtml(cmd.icon)}</span>
        <span class="note-slash-copy">
          <div class="note-slash-title">${escapeHtml(cmd.title)}</div>
          <div class="note-slash-desc">${escapeHtml(cmd.desc)}</div>
        </span>
        <span class="note-slash-cmd">${escapeHtml(cmd.cmd)}</span>
      `;
      btn.onmouseenter = () => {
        slashState.activeIdx = idx;
        slashMenu.querySelectorAll('.note-slash-item').forEach((el, i) => el.classList.toggle('active', i === idx));
      };
      btn.onmousedown = (e) => {
        e.preventDefault();
        applySlashCommand(cmd);
      };
      slashMenu.appendChild(btn);
    });
    const activeEl = slashMenu.querySelector('.note-slash-item.active');
    if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
  }

  if (noteTa && slashMenu) {
    noteTa.addEventListener('input', () => {
      const pos = noteTa.selectionStart || 0;
      const before = noteTa.value.slice(0, pos);
      const match = before.match(/(^|[\s\n])\/([a-zA-Z0-9_-]*)$/);
      if (!match) {
        closeSlashMenu();
        return;
      }
      const slashStart = pos - match[2].length - 1;
      const q = match[2].toLowerCase();
      const filtered = q
        ? NOTE_SLASH_COMMANDS.filter((c) => c.title.toLowerCase().includes(q) || c.cmd.includes(q) || c.aliases.some((a) => a.includes(q)))
        : NOTE_SLASH_COMMANDS;
      slashState = { open: true, start: slashStart, items: filtered, activeIdx: 0 };
      renderSlashMenu();
      slashMenu.classList.remove('hidden');
      const coords = getTextareaCaretCoords(noteTa, slashStart);
      const maxLeft = Math.max(8, noteTa.clientWidth - 324);
      slashMenu.style.left = `${Math.min(Math.max(8, coords.left), maxLeft)}px`;
      const belowTop = coords.top + 24;
      const menuH = Math.min(280, slashMenu.scrollHeight || 220);
      slashMenu.style.top = (belowTop + menuH > noteTa.clientHeight && coords.top > menuH)
        ? `${Math.max(8, coords.top - menuH - 6)}px`
        : `${Math.min(belowTop, Math.max(8, noteTa.clientHeight - 60))}px`;
    });

    noteTa.addEventListener('keydown', (e) => {
      if (slashState.open && slashState.items.length) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          slashState.activeIdx = (slashState.activeIdx + 1) % slashState.items.length;
          renderSlashMenu();
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          slashState.activeIdx = (slashState.activeIdx - 1 + slashState.items.length) % slashState.items.length;
          renderSlashMenu();
          return;
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          applySlashCommand(slashState.items[slashState.activeIdx]);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          closeSlashMenu();
          return;
        }
      }

      // Keyboard formatting shortcuts: Ctrl/Cmd + B / I / E
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        if (k === 'b' || k === 'i' || k === 'e') {
          e.preventDefault();
          const wrap = k === 'b' ? '**' : k === 'i' ? '*' : '`';
          const s = noteTa.selectionStart || 0;
          const end = noteTa.selectionEnd || 0;
          const sel = noteTa.value.slice(s, end) || (k === 'b' ? 'bold' : k === 'i' ? 'italic' : 'code');
          noteTa.value = `${noteTa.value.slice(0, s)}${wrap}${sel}${wrap}${noteTa.value.slice(end)}`;
          noteTa.selectionStart = s + wrap.length;
          noteTa.selectionEnd = s + wrap.length + sel.length;
          noteTa.dispatchEvent(new Event('input'));
          return;
        }
      }

      // Smart Enter continuation for checklists, bullets, and numbered lists
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
        const s = noteTa.selectionStart || 0;
        const end = noteTa.selectionEnd || 0;
        if (s !== end) return;
        const lineStart = noteTa.value.lastIndexOf('\n', s - 1) + 1;
        const curLine = noteTa.value.slice(lineStart, s);
        const m = curLine.match(/^(\s*)(- \[[ xX]\] |[-*] |\d+\. )(.*)$/);
        if (m) {
          e.preventDefault();
          const [, indent, prefix, content] = m;
          if (!content.trim()) {
            noteTa.value = `${noteTa.value.slice(0, lineStart)}${noteTa.value.slice(s)}`;
            noteTa.selectionStart = noteTa.selectionEnd = lineStart;
          } else {
            const numMatch = prefix.match(/^(\d+)\. $/);
            const nextPrefix = numMatch ? `${Number(numMatch[1]) + 1}. ` : prefix.replace(/\[[xX]\]/, '[ ]');
            const insert = `\n${indent}${nextPrefix}`;
            noteTa.value = `${noteTa.value.slice(0, s)}${insert}${noteTa.value.slice(s)}`;
            noteTa.selectionStart = noteTa.selectionEnd = s + insert.length;
          }
          noteTa.dispatchEvent(new Event('input'));
          return;
        }
      }

      // Tab / Shift+Tab indent on list lines
      if (e.key === 'Tab') {
        const s = noteTa.selectionStart || 0;
        const lineStart = noteTa.value.lastIndexOf('\n', s - 1) + 1;
        const curLine = noteTa.value.slice(lineStart, s);
        if (/^\s*([-*]|\d+\.)\s/.test(curLine)) {
          e.preventDefault();
          if (e.shiftKey) {
            if (noteTa.value.slice(lineStart, lineStart + 2) === '  ') {
              noteTa.value = `${noteTa.value.slice(0, lineStart)}${noteTa.value.slice(lineStart + 2)}`;
              noteTa.selectionStart = noteTa.selectionEnd = Math.max(lineStart, s - 2);
            }
          } else {
            noteTa.value = `${noteTa.value.slice(0, lineStart)}  ${noteTa.value.slice(lineStart)}`;
            noteTa.selectionStart = noteTa.selectionEnd = s + 2;
          }
          noteTa.dispatchEvent(new Event('input'));
        }
      }
    });

    document.addEventListener('click', (e) => {
      if (slashState.open && e.target !== noteTa && !slashMenu.contains(e.target)) {
        closeSlashMenu();
      }
    });
  }
  if ($('noteMarkdownView')) {
    $('noteMarkdownView').addEventListener('change', async (e) => {
      const cb = e.target.closest('input[type="checkbox"][data-line-idx]');
      if (!cb) return;
      const idx = Number(cb.dataset.lineIdx);
      const ta = $('noteBodyInput');
      const lines = (ta.value || '').split('\n');
      if (Number.isInteger(idx) && lines[idx] !== undefined) {
        lines[idx] = lines[idx].replace(/^(\s*[-*]\s+)\[[ xX]\]/, `$1[${cb.checked ? 'x' : ' '}]`);
        ta.value = lines.join('\n');
        $('noteMarkdownView').innerHTML = renderMarkdownToHtml(ta.value);
        if (activeNoteId) {
          const next = (state.notes || []).map((x) => (x.id === activeNoteId ? { ...x, text: ta.value, ts: Date.now() } : x));
          state = await window.voxa.saveState({ notes: next });
          renderNotes();
        }
      }
    });
  }
  $('copyNoteBtn').addEventListener('click', () => window.voxa.writeClipboard($('noteBodyInput').value));
  $('exportNoteMdBtn')?.addEventListener('click', async () => {
    const body = $('noteBodyInput').value.trim();
    if (!body) return;
    const title = $('noteTitleInput').value.trim() || body.slice(0, 40);
    const res = await window.voxa.exportNoteMarkdown({ title, body, createdAt: Date.now() });
    if (res && !res.canceled && res.filePath) {
      log(`Exported note to ${res.filePath}`);
    }
  });
  $('saveNoteBtn').addEventListener('click', async () => {
    const text = $('noteBodyInput').value.trim();
    if (!text) return;
    const title = $('noteTitleInput').value.trim() || text.slice(0, 40);
    let next;
    if (activeNoteId && (state.notes || []).some((x) => x.id === activeNoteId)) {
      next = (state.notes || []).map((x) => (x.id === activeNoteId ? { ...x, title, text, ts: Date.now() } : x));
    } else {
      const id = `${Date.now()}`;
      activeNoteId = id;
      next = [{ id, ts: Date.now(), title, text }, ...(state.notes || [])];
    }
    state = await window.voxa.saveState({ notes: next });
    renderNotes();
  });

  $('noteSummarizeBtn').addEventListener('click', async () => {
    const raw = $('noteBodyInput').value.trim();
    if (!raw) return;
    const btn = $('noteSummarizeBtn');
    const prev = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Summarizing…';
    try {
      const res = await window.voxa.summarizeNote(raw);
      if (res?.ok && res.summary) {
        $('noteBodyInput').value = res.summary;
        if (noteViewMode === 'view') setNoteViewMode('view');
        const activeNote = (state.notes || []).find((x) => x.id === activeNoteId) || null;
        updateNoteDocMeta(activeNote);
      }
    } catch (err) {
      showBanner(err.message || 'Could not summarize note.', true);
    } finally {
      btn.disabled = false;
      btn.textContent = prev;
    }
  });

  async function transcribeAudioFromFile(file) {
    if (!file) return;
    const dropTxt = $('noteAudioDropText');
    const prevTxt = dropTxt ? dropTxt.innerHTML : '';
    if (dropTxt) dropTxt.textContent = `Transcribing ${file.name} via Groq Whisper…`;
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const res = await window.voxa.transcribeAudioFile({
        filename: file.name,
        mimeType: file.type || 'audio/wav',
        bytes: buf
      });
      if (res?.ok && res.text) {
        if (!$('noteTitleInput').value.trim()) {
          $('noteTitleInput').value = file.name.replace(/\.[^.]+$/, '');
        }
        const cur = $('noteBodyInput').value.trim();
        $('noteBodyInput').value = cur ? `${cur}\n\n${res.text}` : res.text;
        $('noteBodyInput').dispatchEvent(new Event('input'));
        if (res.state) {
          state = res.state;
          renderAll();
        }
      }
    } catch (err) {
      showBanner(err.message || 'Could not transcribe audio file.', true);
    } finally {
      if (dropTxt) dropTxt.innerHTML = prevTxt;
    }
  }

  if ($('noteAudioFileBtn')) {
    $('noteAudioFileBtn').addEventListener('click', async () => {
      const dropTxt = $('noteAudioDropText');
      const prevTxt = dropTxt ? dropTxt.innerHTML : '';
      if (dropTxt) dropTxt.textContent = 'Transcribing selected audio file via Groq Whisper…';
      try {
        const res = await window.voxa.transcribeAudioFile({ pickDialog: true });
        if (res?.ok && res.text) {
          if (!$('noteTitleInput').value.trim() && res.filename) {
            $('noteTitleInput').value = res.filename.replace(/\.[^.]+$/, '');
          }
          const cur = $('noteBodyInput').value.trim();
          $('noteBodyInput').value = cur ? `${cur}\n\n${res.text}` : res.text;
          $('noteBodyInput').dispatchEvent(new Event('input'));
          if (res.state) {
            state = res.state;
            renderAll();
          }
        }
      } catch (err) {
        showBanner(err.message || 'Could not transcribe audio file.', true);
      } finally {
        if (dropTxt) dropTxt.innerHTML = prevTxt;
      }
    });
  }
  if ($('noteAudioDrop') && $('noteAudioInput')) {
    const dz = $('noteAudioDrop');
    dz.addEventListener('click', () => $('noteAudioInput').click());
    $('noteAudioInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) transcribeAudioFromFile(file);
      e.target.value = '';
    });
    dz.addEventListener('dragover', (e) => {
      e.preventDefault();
      dz.classList.remove('hidden');
      dz.classList.add('drag-over');
    });
    dz.addEventListener('dragleave', () => {
      dz.classList.remove('drag-over');
      dz.classList.add('hidden');
    });
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      dz.classList.remove('drag-over');
      dz.classList.add('hidden');
      const file = e.dataTransfer?.files?.[0];
      if (file) transcribeAudioFromFile(file);
    });
    const docPane = $('noteDocPane');
    if (docPane) {
      docPane.addEventListener('dragover', (e) => {
        if (!e.dataTransfer?.types?.includes('Files')) return;
        e.preventDefault();
        dz.classList.remove('hidden');
        dz.classList.add('drag-over');
      });
      docPane.addEventListener('dragleave', (e) => {
        if (e.relatedTarget && docPane.contains(e.relatedTarget)) return;
        dz.classList.remove('drag-over');
        dz.classList.add('hidden');
      });
      docPane.addEventListener('drop', (e) => {
        if (!e.dataTransfer?.files?.length) return;
        e.preventDefault();
        dz.classList.remove('drag-over');
        dz.classList.add('hidden');
        const file = e.dataTransfer.files[0];
        if (file) transcribeAudioFromFile(file);
      });
    }
  }

  const CUSTOM_MODE_PRESETS = {
    github: { name: 'GitHub PR Review', appMatch: 'github', prompt: 'Format as a concise GitHub PR review comment with clear bullet points and inline code backticks.' },
    gmail: { name: 'Gmail Executive', appMatch: 'gmail', prompt: 'Rewrite as a crisp, polite email with a clear greeting and concise action-oriented paragraphs.' },
    linear: { name: 'Linear Issue', appMatch: 'linear', prompt: 'Format as a structured Linear ticket with Summary, Steps or Context, and Acceptance Criteria bullets.' },
    slack: { name: 'Slack / Discord', appMatch: 'slack', prompt: 'Keep it natural, friendly, and concise for team chat with zero formal fluff.' }
  };

  document.querySelectorAll('#customModePresets [data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = CUSTOM_MODE_PRESETS[btn.dataset.preset];
      if (!p) return;
      $('customModeName').value = p.name;
      $('customModeApp').value = p.appMatch;
      $('customModePrompt').value = p.prompt;
      $('customModeName').focus();
    });
  });

  $('addCustomModeBtn').addEventListener('click', async () => {
    const name = $('customModeName').value.trim();
    const prompt = $('customModePrompt').value.trim();
    const appMatch = $('customModeApp').value.trim();
    if (!name || !prompt) return;
    const next = [
      ...(state.customModes || []),
      { id: `cm-${Date.now()}`, name, prompt, appMatch }
    ];
    $('customModeName').value = '';
    $('customModeApp').value = '';
    $('customModePrompt').value = '';
    state = await window.voxa.saveState({ customModes: next });
    renderAll();
  });

  if ($('addVoiceActionBtn')) {
    $('addVoiceActionBtn').addEventListener('click', async () => {
      const trigger = $('voiceActionTrigger').value.trim();
      const type = $('voiceActionType').value || 'append-file';
      const target = $('voiceActionTarget').value.trim();
      if (!trigger || !target) return;
      const next = [
        ...(state.voiceActions || []),
        { id: `va-${Date.now()}`, trigger, type, target, enabled: true }
      ];
      $('voiceActionTrigger').value = '';
      $('voiceActionTarget').value = '';
      state = await window.voxa.saveState({ voiceActions: next });
      renderAll();
    });
  }

  $('customPromptInput').addEventListener('change', async (e) => {
    state = await window.voxa.saveState({ cfg: { customPrompt: e.target.value } });
  });
  $('wakeWordInput').addEventListener('change', async (e) => {
    state = await window.voxa.saveState({ cfg: { wakeWord: e.target.value.trim() || 'Dicta' } });
  });
  $('userNameInput').addEventListener('change', async (e) => {
    state = await window.voxa.saveState({ cfg: { userName: e.target.value.trim() } });
    renderHome();
  });

  $('dictForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const from = $('dictFrom').value.trim();
    const to = $('dictTo').value.trim();
    if (!from || !to) return;
    state = await window.voxa.saveState({ dict: [...state.dict, { from, to }] });
    $('dictFrom').value = '';
    $('dictTo').value = '';
    renderAll();
  });

  $('importRepoTermsBtn')?.addEventListener('click', async () => {
    const res = await window.voxa.scanRepoTerms();
    if (!res || res.canceled || !Array.isArray(res.terms) || !res.terms.length) return;
    const existing = new Set((state.dict || []).map((d) => (d.to || '').toLowerCase()));
    const added = [];
    for (const term of res.terms) {
      if (!existing.has(term.toLowerCase())) {
        existing.add(term.toLowerCase());
        added.push({ from: term.toLowerCase(), to: term });
      }
    }
    if (added.length) {
      state = await window.voxa.saveState({ dict: [...(state.dict || []), ...added] });
      renderAll();
      log(`Imported ${added.length} project terms from ${res.folder || 'folder'}.`);
    } else {
      log('All scanned project terms are already in your Dictionary.');
    }
  });

  $('cleanupIntensitySelector')?.addEventListener('click', async (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn || !btn.dataset.intensity) return;
    state = await window.voxa.saveState({ cfg: { cleanupIntensity: btn.dataset.intensity } });
    renderAll();
  });

  $('snipForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const trigger = $('snipTrig').value.trim();
    const text = $('snipText').value.trim();
    if (!trigger || !text) return;
    state = await window.voxa.saveState({ snips: [...state.snips, { trigger, text }] });
    $('snipTrig').value = '';
    $('snipText').value = '';
    renderAll();
  });

  $('settingsTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    document.querySelectorAll('#settingsTabs .seg-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.stab;
    $('stab-general').style.display = tab === 'general' ? 'block' : 'none';
    if ($('stab-behavior')) $('stab-behavior').style.display = tab === 'behavior' ? 'block' : 'none';
    $('stab-shortcuts').style.display = tab === 'shortcuts' ? 'block' : 'none';
    $('stab-languages').style.display = tab === 'languages' ? 'block' : 'none';
  });

  $('themeSelector').addEventListener('click', async (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    const theme = btn.dataset.themeVal;
    localStorage.setItem('dicta_theme', theme);
    applyTheme(theme);
    state = await window.voxa.saveState({ cfg: { theme } });
  });
  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if ((state?.cfg?.theme || 'system') === 'system') applyTheme('system');
    });
  }

  let keySaveTimer = null;
  $('groqKeyInput').addEventListener('input', (e) => {
    const key = e.target.value.trim();
    localStorage.setItem('dicta_groq_key', key);
    clearTimeout(keySaveTimer);
    keySaveTimer = setTimeout(async () => {
      state = await window.voxa.saveState({ cfg: { groqKey: key } });
      renderHome();
    }, 250);
  });
  $('groqKeyInput').addEventListener('change', async (e) => {
    const key = e.target.value.trim();
    localStorage.setItem('dicta_groq_key', key);
    state = await window.voxa.saveState({ cfg: { groqKey: key } });
    $('keyVerifyStatus').textContent = '';
    hideBanner();
    renderAll();
  });
  $('verifyKeyBtn').addEventListener('click', async () => {
    const key = $('groqKeyInput').value.trim();
    if (key) {
      localStorage.setItem('dicta_groq_key', key);
      state = await window.voxa.saveState({ cfg: { groqKey: key } });
      renderAll();
    }
    $('keyVerifyStatus').textContent = 'Verifying…';
    $('keyVerifyStatus').style.color = 'var(--mute)';
    const res = await window.voxa.verifyGroqKey(key || undefined);
    if (res.ok) {
      $('keyVerifyStatus').textContent = `Valid Groq API key ✓ (${res.chatModelsCount} chat models + Whisper available)`;
      $('keyVerifyStatus').style.color = 'var(--ok-ink)';
      hideBanner();
      log(`Groq API key verified (${res.chatModelsCount} chat models).`);
    } else {
      $('keyVerifyStatus').textContent = `Invalid key: ${res.error}`;
      $('keyVerifyStatus').style.color = 'var(--diff-del-ink)';
    }
  });
  $('getGroqKeyBtn').addEventListener('click', () => window.voxa.openExternal('https://console.groq.com/keys'));
  if ($('copyMcpConfigBtn')) {
    $('copyMcpConfigBtn').addEventListener('click', async () => {
      const cfgJson = JSON.stringify({ mcpServers: { dicta: { command: 'npx', args: ['-y', 'dicta', 'mcp'] } } }, null, 2);
      await window.voxa.writeClipboard(cfgJson);
      $('copyMcpConfigBtn').textContent = 'Copied ✓';
      setTimeout(() => { if ($('copyMcpConfigBtn')) $('copyMcpConfigBtn').textContent = 'Copy MCP JSON'; }, 1500);
    });
  }
  $('micSelect').addEventListener('change', async (e) => {
    state = await window.voxa.saveState({ cfg: { micId: e.target.value } });
  });

  window.addEventListener('keydown', (e) => {
    if (!recordingActionKey) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      recordingActionKey = null;
      renderShortcuts();
      return;
    }
    const acc = keyEventToAccelerator(e);
    if (!acc) return;
    if (!draftShortcuts) draftShortcuts = { ...(state.cfg.shortcuts || {}) };
    draftShortcuts[recordingActionKey] = acc;
    recordingActionKey = null;
    renderShortcuts();
  });

  $('discardShortcutsBtn').addEventListener('click', () => {
    draftShortcuts = null;
    renderShortcuts();
  });
  $('saveShortcutsBtn').addEventListener('click', async () => {
    if (!draftShortcuts) return;
    const res = await window.voxa.setAllShortcuts(draftShortcuts);
    state = await window.voxa.loadState();
    draftShortcuts = null;
    if (!res.ok) showBanner(res.error, true);
    else hideBanner();
    renderAll();
  });

  $('englishBoostChk').addEventListener('change', async (e) => {
    state = await window.voxa.saveState({ cfg: { englishBoost: e.target.checked } });
  });

  $('testPillBtn').addEventListener('click', () => {
    window.voxa.setPillState({ visible: true, status: 'listening', level: 0.7, elapsedSec: 7 });
    setTimeout(() => window.voxa.setPillState({ visible: false }), 2200);
  });
  $('openDataDirBtn').addEventListener('click', () => window.voxa.openDataDir());
  $('aboutStarBtn')?.addEventListener('click', () => window.voxa.openExternal('https://github.com/sraveshnandan/dicta'));
  $('aboutProfileBtn')?.addEventListener('click', () => window.voxa.openExternal('https://github.com/sraveshnandan'));

  $('openWizardBtn').addEventListener('click', openWizard);
  let wizWarnedNoEngine = false;
  $('wizBackBtn').addEventListener('click', () => {
    wizWarnedNoEngine = false;
    if (wizardStep > 0) { wizardStep--; renderWizard(); }
  });
  $('wizSkipBtn').addEventListener('click', async () => {
    const hasEngine = Boolean(state?.cfg?.groqKey || platformInfo.hasEnvKey || (state?.cfg?.offlineFallback && state?.cfg?.whisperModelPath));
    if (!hasEngine && wizardStep !== 2) {
      wizardStep = 2;
      renderWizard();
      const msg = $('wizLocalMsg');
      if (msg) msg.textContent = 'No Groq key found. Install the local offline model here so dictation works right away, or click Skip again.';
      return;
    }
    state = await window.voxa.saveState({ cfg: { onboarded: true } });
    $('wizardBackdrop').classList.add('hidden');
    renderAll();
  });
  $('wizNextBtn').addEventListener('click', async () => {
    if (wizardStep === 2) {
      const typedKey = $('wizKey')?.value?.trim() || '';
      if (typedKey && typedKey !== state?.cfg?.groqKey) {
        state = await window.voxa.saveState({ cfg: { groqKey: typedKey } });
      }
      const hasEngine = Boolean(state?.cfg?.groqKey || platformInfo.hasEnvKey || (state?.cfg?.offlineFallback && state?.cfg?.whisperModelPath));
      if (!hasEngine && !wizWarnedNoEngine) {
        wizWarnedNoEngine = true;
        const msg = $('wizLocalMsg');
        if (msg) msg.textContent = 'No Groq key entered. Click "Install Local Engine & Model" so dictation works offline right away, or click Continue again to set up later.';
        return;
      }
    }
    wizWarnedNoEngine = false;
    if (wizardStep < 5) {
      wizardStep++;
      renderWizard();
    } else {
      state = await window.voxa.saveState({ cfg: { onboarded: true } });
      $('wizardBackdrop').classList.add('hidden');
      renderAll();
    }
  });

  const bindChk = (id, key) => {
    $(id).addEventListener('change', async (e) => {
      state = await window.voxa.saveState({ cfg: { [key]: e.target.checked } });
    });
  };
  bindChk('aiCleanChk', 'aiClean');
  bindChk('autoToneChk', 'autoTone');
  if ($('contextAwareChk')) bindChk('contextAwareChk', 'contextAware');
  if ($('voiceEditChk')) bindChk('voiceEditChk', 'voiceEditSelected');
  if ($('livePreviewChk')) bindChk('livePreviewChk', 'livePreview');
  if ($('incognitoChk')) {
    $('incognitoChk').addEventListener('change', async (e) => {
      state = await window.voxa.saveState({ cfg: { incognitoMode: e.target.checked } });
      renderAll();
    });
  }
  if ($('translateEnChk')) {
    $('translateEnChk').addEventListener('change', async (e) => {
      state = await window.voxa.saveState({ cfg: { translateToEnglish: e.target.checked } });
      renderHome();
    });
  }
  if ($('codeSwitchChk')) bindChk('codeSwitchChk', 'codeSwitchPreserve');
  if ($('adaptiveStyleChk')) bindChk('adaptiveStyleChk', 'adaptiveStyle');
  if ($('clearStyleMemoryBtn')) {
    $('clearStyleMemoryBtn').addEventListener('click', async () => {
      state = await window.voxa.saveState({ styleMemory: [] });
      renderAll();
    });
  }
  bindChk('whisperModeChk', 'whisperMode');
  $('warmMicChk').addEventListener('change', async (e) => {
    state = await window.voxa.saveState({ cfg: { warmMic: e.target.checked } });
    syncWarmMic();
  });
  bindChk('autoPasteChk', 'autoPaste');
  if ($('restoreClipboardChk')) bindChk('restoreClipboardChk', 'restoreClipboard');
  if ($('autoStopSilenceChk')) bindChk('autoStopSilenceChk', 'autoStopSilence');
  if ($('noteBodyInput')) {
    const updateNoteStats = () => {
      const val = $('noteBodyInput').value || '';
      const words = val.trim() ? val.trim().split(/\s+/).length : 0;
      const el = $('noteStats');
      if (el) el.textContent = `${words} word${words === 1 ? '' : 's'} · ${val.length} chars`;
    };
    $('noteBodyInput').addEventListener('input', updateNoteStats);
    updateNoteStats();
  }
  if ($('exportBackupBtn')) {
    $('exportBackupBtn').addEventListener('click', async () => {
      const res = await window.voxa.exportBackup();
      if (res?.ok) $('updateStatusTxt').textContent = `Backup exported to ${res.filePath}`;
    });
  }
  if ($('importBackupBtn')) {
    $('importBackupBtn').addEventListener('click', async () => {
      try {
        const res = await window.voxa.importBackup();
        if (res?.ok && res.state) {
          state = res.state;
          renderAll();
          $('updateStatusTxt').textContent = 'Backup imported successfully.';
        }
      } catch (err) {
        showBanner(err.message || 'Invalid backup JSON file.', true);
      }
    });
  }
  bindChk('showPillChk', 'showPill');
  bindChk('notifyChk', 'notify');
  if ($('holdToTalkChk')) bindChk('holdToTalkChk', 'holdToTalk');
  if ($('offlineFallbackChk')) bindChk('offlineFallbackChk', 'offlineFallback');
  const bindEngineModeBtns = (selId) => {
    const el = $(selId);
    if (!el) return;
    el.querySelectorAll('.seg-btn').forEach((b) => {
      b.addEventListener('click', async () => {
        const nextMode = b.dataset.emode || 'auto';
        const patch = { engineMode: nextMode };
        if (nextMode === 'local') patch.offlineFallback = true;
        state = await window.voxa.saveState({ cfg: patch });
        await refreshTinyAsrReadiness({ render: false });
        renderAll();
      });
    });
  };
  bindEngineModeBtns('homeEngineModeSel');
  bindEngineModeBtns('settingsEngineModeSel');
  window.addEventListener('online', () => renderAll());
  window.addEventListener('offline', () => renderAll());
  if ($('localLlmChk')) bindChk('localLlmChk', 'localLlmEnabled');
  if ($('localLlmUrlInput')) {
    $('localLlmUrlInput').addEventListener('change', async (e) => {
      state = await window.voxa.saveState({ cfg: { localLlmUrl: e.target.value.trim() || 'http://127.0.0.1:11434' } });
    });
  }
  if ($('localLlmModelSelect')) {
    $('localLlmModelSelect').addEventListener('change', async (e) => {
      state = await window.voxa.saveState({ cfg: { localLlmModel: e.target.value } });
      renderHome();
    });
  }
  if ($('testLocalLlmBtn')) {
    $('testLocalLlmBtn').addEventListener('click', async () => {
      const btn = $('testLocalLlmBtn');
      const txt = $('localLlmStatusTxt');
      const url = $('localLlmUrlInput')?.value?.trim() || 'http://127.0.0.1:11434';
      btn.disabled = true;
      if (txt) txt.textContent = 'Checking localhost LLM server…';
      try {
        const res = await window.voxa.listLocalLlmModels(url);
        if (res?.ok && Array.isArray(res.models) && res.models.length) {
          const sel = $('localLlmModelSelect');
          if (sel) {
            sel.innerHTML = res.models.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');
            const chosen = res.models.includes(state?.cfg?.localLlmModel) ? state.cfg.localLlmModel : res.models[0];
            sel.value = chosen;
            state = await window.voxa.saveState({ cfg: { localLlmUrl: url, localLlmModel: chosen } });
          }
          if (txt) txt.textContent = `Connected ✓ (${res.models.length} local model${res.models.length === 1 ? '' : 's'} detected)`;
        } else {
          if (txt) txt.textContent = res?.error || 'No local models found. Start Ollama (ollama serve) or llama-server.';
        }
      } catch (err) {
        if (txt) txt.textContent = err.message || 'Failed to query localhost LLM';
      } finally {
        btn.disabled = false;
      }
    });
  }
  if ($('offlineEngineSel')) {
    const curEng = state?.cfg?.offlineEngine || 'tinyasr';
    $('offlineEngineSel').querySelectorAll('.seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.eng === curEng);
      b.addEventListener('click', async () => {
        $('offlineEngineSel').querySelectorAll('.seg-btn').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        state = await window.voxa.saveState({ cfg: { offlineEngine: b.dataset.eng } });
        refreshTinyAsrReadiness();
      });
    });
  }
  async function refreshTinyAsrStatus() {
    const txt = $('tinyasrStatusTxt');
    const sel = $('tinyasrPackSelect');
    if (!txt || !window.voxa.getTinyAsrStatus) return;
    try {
      const s = await window.voxa.getTinyAsrStatus(state?.cfg?.tinyasrPackId);
      if (sel && Array.isArray(s.models)) {
        sel.innerHTML = s.models.map((m) =>
          `<option value="${escapeHtml(m.id)}">${escapeHtml(m.label)} (~${m.sizeMB} MB)${m.installed ? ' ✓' : ''}</option>`
        ).join('');
        sel.value = state?.cfg?.tinyasrPackId || s.pack?.id || 'en-ru-uk';
      }
      txt.textContent = s.ready ? `TinyASR ready (${s.pack?.label}) · 0ms streaming` : `Pack not downloaded (~${s.pack?.sizeMB || 33.4} MB)`;
      tinyAsrReadyCache = Boolean(s.ready);
      tinyAsrPackLabelCache = s.pack?.id || state?.cfg?.tinyasrPackId || 'en-ru-uk';
      renderHome();
      const { hasKey, tinyEnabled, isReady } = getEngineStatusInfo();
      $('keyDot').className = `dot ${isReady ? 'ok' : 'warn'}`;
      $('keyStatus').textContent = hasKey ? 'Ready to dictate' : (tinyEnabled ? 'Ready (TinyASR Local)' : (isReady ? 'Ready (Local)' : 'Setup needed'));
    } catch {}
  }
  refreshTinyAsrStatus();
  if ($('tinyasrPackSelect')) {
    $('tinyasrPackSelect').addEventListener('change', async (e) => {
      state = await window.voxa.saveState({ cfg: { tinyasrPackId: e.target.value } });
      refreshTinyAsrStatus();
    });
  }
  if ($('dlTinyAsrBtn')) {
    $('dlTinyAsrBtn').addEventListener('click', async () => {
      const btn = $('dlTinyAsrBtn');
      const txt = $('tinyasrStatusTxt');
      const packId = $('tinyasrPackSelect')?.value || 'en-ru-uk';
      btn.disabled = true;
      if (txt) txt.textContent = 'Downloading TinyASR pack (VAD + Punctuation + Language)…';
      try {
        const res = await window.voxa.downloadTinyAsrPack(packId);
        if (res?.state) state = res.state;
        refreshTinyAsrStatus();
      } catch (err) {
        if (txt) txt.textContent = `Download error: ${err.message}`;
      } finally {
        btn.disabled = false;
      }
    });
  }
  if ($('whisperCliPathInput')) {
    $('whisperCliPathInput').addEventListener('change', async (e) => {
      state = await window.voxa.saveState({ cfg: { whisperCppPath: e.target.value.trim() || 'whisper-cli' } });
    });
  }
  if ($('whisperModelPathInput')) {
    $('whisperModelPathInput').addEventListener('change', async (e) => {
      state = await window.voxa.saveState({ cfg: { whisperModelPath: e.target.value.trim() } });
      refreshOfflineStatus();
    });
  }

  async function refreshOfflineStatus() {
    const txt = $('offlineStatusTxt');
    const sel = $('offlineModelSelect');
    const badge = $('offlineRecBadge');
    if (!txt || !window.voxa.getOfflineStatus) return;
    try {
      const s = await window.voxa.getOfflineStatus($('whisperCliPathInput')?.value);
      const cliLabel = s.available ? `CLI ready (${s.bin})` : `CLI not found (${s.bin})`;
      const modLabel = s.modelExists ? 'Model ready ✓' : 'No GGML model selected';
      txt.textContent = `${cliLabel} · ${modLabel}`;
      if (s.recommendation && sel) {
        const rec = s.recommendation;
        if (badge) badge.textContent = `${rec.platformLabel} · Best: ${rec.recommendedId}`;
        sel.innerHTML = rec.models.map((m) => (
          `<option value="${escapeHtml(m.id)}">${escapeHtml(m.label)} · ${escapeHtml(m.sizeLabel)} · ${escapeHtml(m.speedLabel)}${m.recommended ? ' (Recommended)' : ''}</option>`
        )).join('');
        sel.value = rec.recommendedId;
      }
    } catch {}
  }
  refreshOfflineStatus();

  if ($('browseCliBtn')) {
    $('browseCliBtn').addEventListener('click', async () => {
      const res = await window.voxa.browseOfflineFile('cli');
      if (res?.ok && res.filePath) {
        $('whisperCliPathInput').value = res.filePath;
        state = await window.voxa.saveState({ cfg: { whisperCppPath: res.filePath } });
        refreshOfflineStatus();
      }
    });
  }
  if ($('browseModelBtn')) {
    $('browseModelBtn').addEventListener('click', async () => {
      const res = await window.voxa.browseOfflineFile('model');
      if (res?.ok && res.filePath) {
        $('whisperModelPathInput').value = res.filePath;
        state = await window.voxa.saveState({ cfg: { whisperModelPath: res.filePath } });
        refreshOfflineStatus();
      }
    });
  }
  if (window.voxa.onOfflineDownloadProgress) {
    window.voxa.onOfflineDownloadProgress((p) => {
      const wrap = $('offlineDlWrap');
      const bar = $('offlineDlBar');
      const txt = $('offlineStatusTxt');
      if (wrap) wrap.classList.remove('hidden');
      if (bar) bar.style.width = `${p.percent || 0}%`;
      if (txt) txt.textContent = `Downloading local GGML model… ${p.percent || 0}%`;
    });
  }
  async function startModelDownload(modelId) {
    const txt = $('offlineStatusTxt');
    const wrap = $('offlineDlWrap');
    const bar = $('offlineDlBar');
    if (wrap) wrap.classList.remove('hidden');
    if (bar) bar.style.width = '2%';
    if (txt) txt.textContent = `Starting ${modelId} download…`;
    try {
      const res = await window.voxa.downloadOfflineModel(modelId);
      if (res?.ok && res.state) {
        state = res.state;
        renderAll();
        if (txt) txt.textContent = `Downloaded ${modelId} ✓ (${res.filePath})`;
      }
    } catch (err) {
      if (txt) txt.textContent = `Download failed: ${err.message}`;
    } finally {
      if (wrap) setTimeout(() => wrap.classList.add('hidden'), 1500);
    }
  }
  if ($('dlOfflineModelBtn')) {
    $('dlOfflineModelBtn').addEventListener('click', () => {
      const chosen = $('offlineModelSelect')?.value || 'base.en';
      startModelDownload(chosen);
    });
  }
  if ($('installCliBtn')) {
    $('installCliBtn').addEventListener('click', async () => {
      const txt = $('offlineStatusTxt');
      const wrap = $('offlineDlWrap');
      if (wrap) wrap.classList.remove('hidden');
      if (txt) txt.textContent = 'Installing whisper-cli offline engine…';
      try {
        const res = await window.voxa.installOfflineCli();
        if (res?.ok && res.state) {
          state = res.state;
          renderAll();
          refreshOfflineStatus();
        }
      } catch (err) {
        if (txt) txt.textContent = err.message;
      } finally {
        if (wrap) setTimeout(() => wrap.classList.add('hidden'), 1500);
      }
    });
  }

  let updaterPhase = 'idle';
  if ($('checkUpdateBtn')) {
    $('checkUpdateBtn').addEventListener('click', async () => {
      $('updateStatusTxt').textContent = 'Checking for updates…';
      const res = await window.voxa.checkForUpdates();
      if (!res?.ok && res?.message) {
        $('updateStatusTxt').textContent = res.message;
      }
    });
  }
  if ($('updateActionBtn')) {
    $('updateActionBtn').addEventListener('click', async () => {
      if (updaterPhase === 'available') {
        await window.voxa.downloadUpdate();
      } else if (updaterPhase === 'downloaded') {
        await window.voxa.installUpdate();
      }
    });
  }
  window.voxa.onUpdaterStatus((p) => {
    const txt = $('updateStatusTxt');
    const act = $('updateActionBtn');
    if (!txt || !act) return;
    if (p.state === 'checking') {
      txt.textContent = 'Checking GitHub Releases…';
    } else if (p.state === 'up-to-date') {
      txt.textContent = `You are on the latest version${p.version ? ` (v${p.version})` : ''}.`;
      act.classList.add('hidden');
    } else if (p.state === 'available') {
      updaterPhase = 'available';
      txt.textContent = `Update v${p.version} is available!`;
      act.textContent = 'Download Update';
      act.classList.remove('hidden');
    } else if (p.state === 'downloading') {
      txt.textContent = `Downloading update… ${p.percent || 0}%`;
    } else if (p.state === 'downloaded') {
      updaterPhase = 'downloaded';
      txt.textContent = `Update v${p.version} ready to install.`;
      act.textContent = 'Restart & Install';
      act.classList.remove('hidden');
      showBanner(`Dicta v${p.version} is downloaded and ready to install.`, false, 'Restart & Install');
      $('bannerAction').onclick = () => window.voxa.installUpdate();
    } else if (p.state === 'error') {
      txt.textContent = p.message || 'Update check failed.';
    }
  });

  window.voxa.onToggleRecording(toggleRecording);
  window.voxa.onStartRecording(() => {
    console.log(`[dicta] onStartRecording: recording=${recording} starting=${starting}`);
    if (!recording && !starting) startRecording(false);
  });
  window.voxa.onStopRecording(() => {
    console.log(`[dicta] onStopRecording: recording=${recording} starting=${starting}`);
    if (recording) stopRecording();
    else if (starting) cancelPendingStart = true;
  });
  window.voxa.onNavView((v) => switchView(v));
  window.voxa.onStateUpdated((next) => {
    state = next;
    renderAll();
  });

  window.addEventListener('focus', updateGreeting);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateGreeting();
  });
  setInterval(updateGreeting, 60000);
}

function initCommandPalette() {
  const backdrop = $('cmdPaletteBackdrop');
  const input = $('cmdPaletteInput');
  const list = $('cmdPaletteList');
  const btn = $('cmdPaletteBtn');
  if (!backdrop || !input || !list) return;

  let selectedIdx = 0;

  const commands = () => [
    { id: 'dictate', label: recording ? 'Stop Dictation' : 'Start Dictation', icon: 'pi-mic-on', kbd: 'Shift+Space', run: () => toggleRecording(false) },
    { id: 'home', label: 'Go to Home', icon: 'pi-home-simple', kbd: '', run: () => switchView('home') },
    { id: 'history', label: 'Go to History', icon: 'pi-clock-default', kbd: '', run: () => switchView('history') },
    { id: 'notes', label: 'Go to Notes', icon: 'pi-file02-default', kbd: '', run: () => switchView('notes') },
    { id: 'dict', label: 'Go to Dictionary', icon: 'pi-bookmark-default', kbd: '', run: () => switchView('dict') },
    { id: 'snips', label: 'Go to Snippets', icon: 'pi-lightning-thunder-electric-on', kbd: '', run: () => switchView('snips') },
    { id: 'style', label: 'Go to Style & Modes', icon: 'pi-sparkle-ai-01', kbd: '', run: () => switchView('style') },
    { id: 'settings', label: 'Go to Settings', icon: 'pi-settings-01', kbd: '', run: () => switchView('settings') },
    { id: 'theme', label: 'Toggle Light / Dark Theme', icon: 'pi-sun', kbd: '', run: () => $('quickThemeBtn')?.click() },
    { id: 'incognito', label: state?.cfg?.incognitoMode ? 'Disable Incognito Mode' : 'Enable Incognito Mode', icon: 'pi-eye-off', kbd: '', run: async () => { state = await window.voxa.saveState({ cfg: { incognitoMode: !state?.cfg?.incognitoMode } }); renderAll(); } },
    { id: 'wizard', label: 'Run Setup Wizard', icon: 'pi-sparkle-ai-01', kbd: '', run: () => openWizard() },
    { id: 'quit', label: 'Quit Dicta Completely', icon: 'pi-multiple-cross-cancel-default', kbd: '', run: () => window.voxa.quitApp() }
  ];

  function render(query = '') {
    const q = query.trim().toLowerCase();
    const items = commands().filter((c) => !q || c.label.toLowerCase().includes(q));
    if (selectedIdx >= items.length) selectedIdx = Math.max(0, items.length - 1);
    list.innerHTML = '';
    if (!items.length) {
      list.innerHTML = '<div class="empty-state" style="padding:18px;">No matching commands.</div>';
      return items;
    }
    items.forEach((cmd, idx) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `palette-item${idx === selectedIdx ? ' selected' : ''}`;
      el.innerHTML = `
        <span class="palette-item-left">
          <svg class="pi-icon"><use href="#${cmd.icon}"></use></svg>
          <span>${escapeHtml(cmd.label)}</span>
        </span>
        ${cmd.kbd ? `<span class="kbd">${escapeHtml(cmd.kbd)}</span>` : ''}
      `;
      el.addEventListener('click', () => {
        close();
        cmd.run();
      });
      list.appendChild(el);
    });
    return items;
  }

  function open() {
    selectedIdx = 0;
    input.value = '';
    backdrop.classList.remove('hidden');
    render('');
    setTimeout(() => input.focus(), 10);
  }

  function close() {
    backdrop.classList.add('hidden');
  }

  if (btn) btn.addEventListener('click', open);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  input.addEventListener('input', () => {
    selectedIdx = 0;
    render(input.value);
  });

  input.addEventListener('keydown', (e) => {
    const items = commands().filter((c) => !input.value.trim() || c.label.toLowerCase().includes(input.value.trim().toLowerCase()));
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length) {
        selectedIdx = (selectedIdx + 1) % items.length;
        render(input.value);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length) {
        selectedIdx = (selectedIdx - 1 + items.length) % items.length;
        render(input.value);
      }
    } else if (e.key === 'Enter' && items[selectedIdx]) {
      e.preventDefault();
      const target = items[selectedIdx];
      close();
      target.run();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (backdrop.classList.contains('hidden')) open();
      else close();
    } else if (e.key === 'Escape' && !backdrop.classList.contains('hidden')) {
      close();
    }
  });
}

init();
