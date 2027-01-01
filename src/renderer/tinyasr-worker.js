// Dedicated Web Worker running Telegram TinyASR (WebAssembly, Apache 2.0) on 16kHz mono PCM.
let ex = null;
let MEM = null;
const models = {};
let activeModel = 0;
let session = 0;
let vadBuf = null;
let paraBuf = null;

let paras = [[]];
let openW = [];
let tailW = [];

const mem = () => new Uint8Array(MEM.buffer);

function str(p) {
  if (!p) return null;
  const m = mem();
  let e = p;
  while (m[e]) e++;
  return new TextDecoder().decode(m.slice(p, e));
}

function put(b) {
  const p = ex.tinyasr_alloc(b.length);
  mem().set(b, p);
  return [p, b.length];
}

function cstr(s) {
  return put(new TextEncoder().encode(s + '\0'));
}

function free([p, n]) {
  ex.tinyasr_dealloc(p, n);
}

function withPcm(a, fn) {
  const p = ex.tinyasr_alloc(a.length * 4);
  new Float32Array(MEM.buffer, p, a.length).set(a);
  try {
    return fn(p);
  } finally {
    ex.tinyasr_dealloc(p, a.length * 4);
  }
}

function wordsToText(ws) {
  let out = '';
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i];
    if (!w || !w.text) continue;
    if (w.text === '\n' || w.text === '\n\n') {
      out += w.text;
    } else {
      out += (out && !out.endsWith('\n') && !w.join ? ' ' : '') + w.text;
    }
  }
  return out;
}

function renderTranscript() {
  const committed = paras
    .map((p) => wordsToText(p).trim())
    .filter(Boolean)
    .join('\n\n');
  const openStr = wordsToText(openW).trim();
  const tailStr = wordsToText(tailW).trim();
  return [committed, openStr, tailStr].filter(Boolean).join(' ').replace(/\s+\n/g, '\n').trim();
}

function applyEvents(evList) {
  if (!Array.isArray(evList)) return;
  for (const e of evList) {
    if (e.type === 'commit') {
      paras[paras.length - 1].push(...(e.words || []));
      openW = [];
      tailW = [];
    } else if (e.type === 'replace') {
      const cur = paras[paras.length - 1];
      cur.splice(0, cur.length, ...(e.words || []));
      openW = [];
      tailW = [];
    } else if (e.type === 'partial') {
      openW = e.open || [];
      tailW = e.tail || [];
    }
  }
}

function loadModel(file, buf) {
  if (models[file]) return;
  const a = put(new Uint8Array(buf));
  const v = put(vadBuf);
  const err = ex.tinyasr_alloc(256);
  const m = ex.tinyasr_load(a[0], a[1], v[0], v[1], err, 256);
  free(a);
  free(v);
  const errMsg = str(err);
  ex.tinyasr_dealloc(err, 256);
  if (!m) throw new Error(errMsg || `Could not load TinyASR model ${file}`);
  if (paraBuf) {
    const pb = put(paraBuf);
    const pe = ex.tinyasr_alloc(256);
    ex.tinyasr_set_para(m, pb[0], pb[1], pe, 256);
    free(pb);
    ex.tinyasr_dealloc(pe, 256);
  }
  models[file] = m;
}

function closeSession() {
  if (!session) return '';
  const ev = JSON.parse(str(ex.tinyasr_session_finish(session)) || '[]');
  ex.tinyasr_session_free(session);
  session = 0;
  applyEvents(ev);
  return renderTranscript();
}

onmessage = async (ev) => {
  const m = ev.data;
  try {
    if (m.type === 'init') {
      vadBuf = new Uint8Array(m.vad);
      paraBuf = m.para ? new Uint8Array(m.para) : null;
      if (!ex) {
        const resp = await fetch('./vendor/tinyasr/tinyasr.wasm');
        if (!resp.ok) throw new Error(`Failed to load tinyasr.wasm (${resp.status})`);
        const wasmBytes = await resp.arrayBuffer();
        const mod = new WebAssembly.Module(wasmBytes);
        const inst = new WebAssembly.Instance(mod, {
          env: { now: () => performance.now() / 1000 }
        });
        ex = inst.exports;
        MEM = ex.memory;
      }
      if (m.file && m.modelBuf) {
        loadModel(m.file, m.modelBuf);
      }
      postMessage({ type: 'ready', file: m.file });
    } else if (m.type === 'start') {
      if (session) {
        ex.tinyasr_session_free(session);
        session = 0;
      }
      paras = [[]];
      openW = [];
      tailW = [];
      activeModel = models[m.file];
      if (!activeModel) throw new Error(`TinyASR model ${m.file} not loaded`);
      const langPtr = cstr(m.lang || 'en');
      const err = ex.tinyasr_alloc(512);
      mem()[err] = 0;
      const p = ex.tinyasr_session_new(activeModel, langPtr[0], ex.tinyasr_clock(), 1, 0, err, 512);
      const errMsg = str(err);
      free(langPtr);
      ex.tinyasr_dealloc(err, 512);
      if (!p) throw new Error(errMsg || 'Could not start TinyASR session');
      session = p;
      postMessage({ type: 'started' });
    } else if (m.type === 'audio') {
      if (!session || !m.pcm || !m.pcm.length) return;
      const evJson = str(withPcm(m.pcm, (p) => ex.tinyasr_session_push(session, p, m.pcm.length)));
      applyEvents(JSON.parse(evJson || '[]'));
      const text = renderTranscript();
      if (text) postMessage({ type: 'partial', text });
    } else if (m.type === 'stop') {
      const text = closeSession();
      postMessage({ type: 'final', text });
    }
  } catch (err) {
    postMessage({ type: 'error', text: String((err && err.stack) || err) });
  }
};
