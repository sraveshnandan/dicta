const https = require('https');
const crypto = require('crypto');

const GROQ_HOST = 'api.groq.com';
const GROQ_PREFIX = '/openai/v1';

// Persistent TLS keep-alive agent eliminates repeated handshake latency (~150-300ms per call)
const keepAliveAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 6,
  keepAliveMsecs: 30000
});

const MODE_PROMPTS = {
  clean: 'Clean up this voice dictation: fix punctuation, capitalization, and grammar; remove filler words (um, uh, like, you know); resolve self-corrections/backtracking (e.g. "2, actually 3" -> "3"); format spoken lists cleanly. Preserve the speaker\'s exact meaning and tone. Return ONLY the final text, with no quotes or commentary.',
  raw: '',
  email: 'Rewrite this voice dictation as a clear, polite, well-structured email. Fix grammar, punctuation, and filler words, and organize into concise paragraphs. Return ONLY the email body (and subject if explicitly dictated), with no commentary.',
  code: 'Clean up this voice dictation for a developer/technical context. Preserve technical terms, file paths, symbol names, CLI commands, and camelCase/snake_case identifiers accurately. Remove filler words and fix punctuation. Return ONLY the final text.',
  architect: 'Transform this spoken engineering thought into a clear, structured prompt for an AI coding agent (such as Cursor, Claude Code, or T3 Code). Organize into concise sections only when applicable: Goal, Context (referencing any symbols, files, or errors mentioned or in screen context), and Constraints/Acceptance Criteria. Preserve exact technical identifiers, file paths, and CLI commands. Return ONLY the structured prompt, with no conversational filler.',
  notes: 'Convert this voice dictation into concise, well-organized bulleted notes. Remove filler words and keep key facts, action items, and numbers intact. Return ONLY the formatted notes.'
};

const FAST_MODEL_PRIORITY = [
  'llama-3.1-8b-instant',
  'openai/gpt-oss-20b',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'gemma2-9b-it',
  'qwen/qwen3-32b',
  'llama-3.3-70b-versatile',
  'openai/gpt-oss-120b'
];

const HEAVY_MODEL_PRIORITY = [
  'openai/gpt-oss-120b',
  'llama-3.3-70b-versatile',
  'qwen/qwen3-32b',
  'openai/gpt-oss-20b',
  'llama-3.1-8b-instant',
  'meta-llama/llama-4-scout-17b-16e-instruct'
];

const modelCache = new Map();
const NON_CHAT_RE = /whisper|tts|orpheus|guard|safeguard|embed|rerank/i;

function httpsRequestOnce({ method, path, headers, body, timeoutMs = 15000 }) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: GROQ_HOST,
        port: 443,
        path: `${GROQ_PREFIX}${path}`,
        method,
        headers,
        timeout: timeoutMs,
        agent: keepAliveAgent
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            statusMessage: res.statusMessage || '',
            body: Buffer.concat(chunks).toString('utf8')
          });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(Object.assign(new Error(`Request timed out after ${timeoutMs}ms`), { code: 'ETIMEDOUT' }));
    });
    req.on('error', (err) => reject(err));
    if (body) req.write(body);
    req.end();
  });
}

async function httpsRequestWithRetry(opts, retries = 1) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await httpsRequestOnce(opts);
      const retryableHttp = res && (res.status === 429 || (res.status >= 500 && res.status < 600));
      if (retryableHttp && attempt < retries) {
        await new Promise((r) => setTimeout(r, 850 * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err) {
      lastErr = err;
      const transient = err && (err.code === 'ECONNRESET' || err.code === 'EPIPE' || err.code === 'ETIMEDOUT' || err.code === 'EAI_AGAIN');
      if (!transient || attempt === retries) break;
    }
  }
  const code = lastErr?.code ? `[${lastErr.code}] ` : '';
  throw new Error(`Network error calling Groq: ${code}${lastErr?.message || 'Unknown error'}`);
}

function buildMultipartWav({ wavBuffer, filename = 'audio.wav', mimeType = 'audio/wav', fields }) {
  const boundary = `----VoxaBoundary${crypto.randomBytes(12).toString('hex')}`;
  const parts = [];

  for (const [name, val] of Object.entries(fields)) {
    if (val === undefined || val === null || val === '') continue;
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${String(val)}\r\n`,
        'utf8'
      )
    );
  }

  parts.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`,
      'utf8'
    )
  );
  parts.push(Buffer.isBuffer(wavBuffer) ? wavBuffer : Buffer.from(wavBuffer));
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8'));

  return {
    boundary,
    body: Buffer.concat(parts)
  };
}

async function getAvailableChatModels(apiKey, heavy = false) {
  const cached = modelCache.get(apiKey);
  let ids = null;
  if (cached && Date.now() - cached.ts < 10 * 60 * 1000) {
    ids = cached.models;
  } else {
    try {
      const res = await httpsRequestWithRetry({
        method: 'GET',
        path: '/models',
        headers: { Authorization: `Bearer ${apiKey}` },
        timeoutMs: 6000
      });
      if (res.status >= 200 && res.status < 300) {
        const data = JSON.parse(res.body);
        ids = (data?.data || [])
          .map((m) => m.id)
          .filter((id) => id && !NON_CHAT_RE.test(id));
        modelCache.set(apiKey, { ts: Date.now(), models: ids });
      }
    } catch {
      // Fallback to priority list
    }
  }

  const priority = heavy ? HEAVY_MODEL_PRIORITY : FAST_MODEL_PRIORITY;
  if (!ids || !ids.length) return priority;

  const availableSet = new Set(ids);
  const ordered = priority.filter((m) => availableSet.has(m));
  for (const m of ids) {
    if (!ordered.includes(m)) ordered.push(m);
  }
  return ordered.length ? ordered : priority;
}

/**
 * Transcribe 16kHz mono WAV buffer using Groq Whisper large-v3-turbo.
 */
async function transcribeAudio({ wavBuffer, filename, mimeType, apiKey, language, promptHint }) {
  if (!apiKey) {
    throw new Error('Missing Groq API key. Add it in Settings.');
  }

  const whisperModels = ['whisper-large-v3-turbo', 'whisper-large-v3'];
  let lastStatusErr = null;
  for (let i = 0; i < whisperModels.length; i++) {
    const { boundary, body } = buildMultipartWav({
      wavBuffer,
      filename: filename || 'audio.wav',
      mimeType: mimeType || 'audio/wav',
      fields: {
        model: whisperModels[i],
        response_format: 'text',
        temperature: '0',
        language: language ? language.trim() : '',
        prompt: promptHint ? promptHint.trim().slice(0, 400) : ''
      }
    });

    const res = await httpsRequestWithRetry({
      method: 'POST',
      path: '/audio/transcriptions',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length
      },
      body,
      timeoutMs: 15000
    });

    if (res.status >= 200 && res.status < 300) {
      return res.body.trim();
    }

    lastStatusErr = new Error(`Groq Whisper error (${res.status}): ${res.body || res.statusMessage}`);
    const canFallbackModel = (res.status === 429 || res.status >= 500) && i < whisperModels.length - 1;
    if (!canFallbackModel) {
      throw lastStatusErr;
    }
  }

  throw lastStatusErr || new Error('Groq Whisper error');
}

/**
 * Translate non-English speech audio directly into English text via Groq Whisper (/audio/translations).
 */
async function translateAudioToEnglish({ wavBuffer, filename, mimeType, apiKey, promptHint }) {
  if (!apiKey) {
    throw new Error('Missing Groq API key. Add it in Settings.');
  }

  const { boundary, body } = buildMultipartWav({
    wavBuffer,
    filename: filename || 'audio.wav',
    mimeType: mimeType || 'audio/wav',
    fields: {
      model: 'whisper-large-v3',
      response_format: 'text',
      temperature: '0',
      prompt: promptHint ? promptHint.trim().slice(0, 400) : ''
    }
  });

  const res = await httpsRequestWithRetry({
    method: 'POST',
    path: '/audio/translations',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': body.length
    },
    body,
    timeoutMs: 15000
  });

  if (res.status < 200 || res.status >= 300) {
    throw new Error(`Groq Whisper Translation error (${res.status}): ${res.body || res.statusMessage}`);
  }

  return res.body.trim();
}

function deterministicClean(text) {
  let out = String(text || '').trim();
  if (!out) return '';
  // Strip common spoken fillers at word boundaries (and optional leading comma)
  out = out.replace(/,?\s*\b(?:um+|uh+|er+|ah+|hmm+)\b[,\s]*/gi, ' ');
  out = out.replace(/,?\s*\b(?:you know|i mean)\b[,\s]*/gi, ' ');
  // Normalize whitespace and punctuation spacing
  out = out.replace(/\s+/g, ' ').replace(/\s+([,.;!?])/g, '$1').replace(/,+\s*([.!?]|$)/g, '$1').trim();
  if (!out) return '';
  // Capitalize first letter and sentence starts
  out = out.charAt(0).toUpperCase() + out.slice(1);
  out = out.replace(/([.!?]\s+)([a-z])/g, (_, sep, ch) => `${sep}${ch.toUpperCase()}`);
  if (!/[.!?]$/.test(out)) out += '.';
  return out;
}

function buildCleanupSystemPrompt({
  mode,
  customPrompt,
  dictTerms,
  text,
  appContext,
  surroundingText,
  pinnedLangs,
  codeSwitchPreserve = true,
  styleMemory,
  cleanupIntensity = 'balanced'
}) {
  const basePrompt = mode === 'custom'
    ? (customPrompt && customPrompt.trim()) || MODE_PROMPTS.clean
    : (MODE_PROMPTS[mode] || MODE_PROMPTS.clean);
  let intensityNote = '';
  if (cleanupIntensity === 'light') {
    intensityNote = '\nCleanup intensity: LIGHT. Remove spoken filler words (um, uh) and fix capitalization/punctuation only. Keep the speaker\'s exact words, phrasing, and tone unchanged.';
  } else if (cleanupIntensity === 'rewrite') {
    intensityNote = '\nCleanup intensity: REWRITE. Polish clarity, grammar, structure, and flow to match the active app tone while preserving all meaning.';
  } else {
    intensityNote = '\nCleanup intensity: BALANCED. Remove fillers, fix self-corrections/backtracks, and clean punctuation while preserving the speaker\'s natural voice.';
  }
  const dictNote = dictTerms && dictTerms.length
    ? `\nPrefer these exact spellings when relevant: ${dictTerms.join(', ')}.`
    : '';
  const appNote = appContext && (appContext.appName || appContext.title)
    ? `\nActive app context: ${[appContext.appName, appContext.title].filter(Boolean).join(' - ').slice(0, 140)}.`
    : '';
  const screenNote = surroundingText && surroundingText.trim()
    ? `\nHighlighted screen text for spelling/context reference only (do not repeat unless dictated): ${surroundingText.trim().slice(0, 350)}`
    : '';
  const langNote = codeSwitchPreserve !== false && Array.isArray(pinnedLangs) && pinnedLangs.length > 1
    ? `\nPreserve bilingual code-switching naturally across these pinned languages (${pinnedLangs.join(', ')}): keep mixed-language phrases, technical English terms, and native words in their spoken language without translating them.`
    : '';
  const styleRules = Array.isArray(styleMemory)
    ? styleMemory.slice(0, 5).map((s) => (typeof s === 'string' ? s : s?.rule)).filter(Boolean)
    : [];
  const styleNote = styleRules.length
    ? `\nLearned user style preferences: ${styleRules.join('; ')}.`
    : '';
  const tokenNote = /\[\[(NP|NL)\]\]/.test(text || '')
    ? '\nPreserve [[NP]] and [[NL]] markers verbatim.'
    : '';
  return `${basePrompt}${intensityNote}${dictNote}${appNote}${screenNote}${langNote}${styleNote}${tokenNote}`;
}

function prepareCleanupPromptPayload({
  text,
  mode,
  customPrompt,
  dictTerms,
  selectedText,
  isCommand,
  appContext,
  surroundingText,
  pinnedLangs,
  codeSwitchPreserve,
  styleMemory,
  cleanupIntensity
}) {
  if (isCommand) {
    return {
      systemPrompt:
        'You are Dicta Command Mode. Apply the user\'s spoken instruction to the provided selected text (or generate the requested text if none was selected). Return ONLY the resulting text with no preamble, markdown fences, or explanation.',
      userContent: selectedText
        ? `Instruction: ${text}\n\nSelected text:\n${selectedText}`
        : `Instruction: ${text}`
    };
  }
  return {
    systemPrompt: buildCleanupSystemPrompt({
      mode,
      customPrompt,
      dictTerms,
      text,
      appContext,
      surroundingText,
      pinnedLangs,
      codeSwitchPreserve,
      styleMemory,
      cleanupIntensity
    }),
    userContent: text
  };
}

/**
 * Clean up dictated text or execute a voice command using the user's available Groq chat models.
 */
async function runCleanupLLM(opts) {
  const { text, mode, apiKey, isCommand } = opts;
  if (!apiKey) {
    throw new Error('Missing Groq API key. Add it in Settings.');
  }

  const heavy = isCommand || mode === 'email' || mode === 'custom' || mode === 'architect';
  const { systemPrompt, userContent } = prepareCleanupPromptPayload(opts);

  const models = await getAvailableChatModels(apiKey, heavy);

  let lastErr = null;
  for (const model of models.slice(0, 4)) {
    try {
      const payload = Buffer.from(
        JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: Math.min(1024, Math.max(160, userContent.length * 2)),
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent }
          ]
        }),
        'utf8'
      );

      const res = await httpsRequestWithRetry({
        method: 'POST',
        path: '/chat/completions',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Content-Length': payload.length
        },
        body: payload,
        timeoutMs: 10000
      });

      if (res.status < 200 || res.status >= 300) {
        lastErr = new Error(`Groq LLM (${model}) error ${res.status}: ${res.body}`);
        continue;
      }

      const data = JSON.parse(res.body);
      const out = data?.choices?.[0]?.message?.content?.trim();
      if (out) return out;
    } catch (err) {
      lastErr = err;
    }
  }

  if (lastErr) throw lastErr;
  return text;
}

/**
 * Verify a Groq API key by listing available models.
 */
async function verifyApiKey(apiKey) {
  const key = (apiKey || '').trim();
  if (!key) return { ok: false, error: 'API key is empty.' };
  try {
    const res = await httpsRequestWithRetry({
      method: 'GET',
      path: '/models',
      headers: { Authorization: `Bearer ${key}` },
      timeoutMs: 6000
    });
    if (res.status < 200 || res.status >= 300) {
      return { ok: false, error: `HTTP ${res.status}: ${res.body || res.statusMessage}` };
    }
    const data = JSON.parse(res.body);
    const allIds = (data?.data || []).map((m) => m.id).filter(Boolean);
    const chatModels = allIds.filter((id) => !NON_CHAT_RE.test(id));
    modelCache.set(key, { ts: Date.now(), models: chatModels });
    return {
      ok: true,
      modelsCount: allIds.length,
      chatModelsCount: chatModels.length
    };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

function prewarmGroqConnection(apiKey) {
  if (apiKey) {
    getAvailableChatModels(apiKey, false).catch(() => {});
  } else {
    httpsRequestOnce({ method: 'HEAD', path: '/models', headers: {}, timeoutMs: 3000 }).catch(() => {});
  }
}

/**
 * Summarize a meeting note into structured Summary, Decisions, and Action Items.
 */
async function summarizeNote({ text, apiKey }) {
  if (!apiKey) {
    throw new Error('Missing Groq API key. Add it in Settings.');
  }
  const clean = (text || '').trim();
  if (!clean) {
    throw new Error('Note is empty. Dictate or type some notes first.');
  }

  const models = await getAvailableChatModels(apiKey, true);
  const systemPrompt =
    'You are Dicta Meeting Notetaker. Convert the raw meeting note into clean Notion-style Markdown using "## Summary", "## Key Decisions" (omit if none), "## Action Items" (checkbox bullets "- [ ] ..."), and optional "> [!NOTE] ..." callouts or Markdown tables when helpful. Keep facts exact and concise.';

  let lastErr = null;
  for (const model of models.slice(0, 4)) {
    try {
      const payload = Buffer.from(
        JSON.stringify({
          model,
          temperature: 0.15,
          max_tokens: 900,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: clean.slice(0, 12000) }
          ]
        }),
        'utf8'
      );

      const res = await httpsRequestWithRetry({
        method: 'POST',
        path: '/chat/completions',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Content-Length': payload.length
        },
        body: payload,
        timeoutMs: 12000
      });

      if (res.status < 200 || res.status >= 300) {
        lastErr = new Error(`Groq LLM (${model}) error ${res.status}: ${res.body}`);
        continue;
      }

      const data = JSON.parse(res.body);
      const out = data?.choices?.[0]?.message?.content?.trim();
      if (out) return out;
    } catch (err) {
      lastErr = err;
    }
  }
  if (lastErr) throw lastErr;
  return clean;
}

const MAX_AUDIO_CHUNK_BYTES = 20 * 1024 * 1024;

/**
 * Split a RIFF/WAVE buffer into <= maxBytes WAV chunks preserving valid 44-byte headers.
 * Non-WAV buffers (e.g., WebM) are returned as a single chunk unless split is not possible.
 */
function splitWavIntoChunks(wavBuffer, maxBytes = MAX_AUDIO_CHUNK_BYTES) {
  const buf = Buffer.isBuffer(wavBuffer) ? wavBuffer : Buffer.from(wavBuffer);
  if (buf.length <= maxBytes) return [buf];

  const isRiff = buf.length > 44 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE';
  if (!isRiff) return [buf];

  const header = buf.subarray(0, 44);
  const pcm = buf.subarray(44);
  const blockAlign = header.readUInt16LE(32) || 2;
  const maxPcm = Math.floor((maxBytes - 44) / blockAlign) * blockAlign;
  if (maxPcm <= 0) return [buf];

  const chunks = [];
  for (let offset = 0; offset < pcm.length; offset += maxPcm) {
    const slice = pcm.subarray(offset, offset + maxPcm);
    const out = Buffer.allocUnsafe(44 + slice.length);
    header.copy(out, 0);
    out.writeUInt32LE(36 + slice.length, 4);
    out.writeUInt32LE(slice.length, 40);
    slice.copy(out, 44);
    chunks.push(out);
  }
  return chunks;
}

/**
 * Transcribe (or translate) long recordings by automatically splitting >20 MB WAV audio into chunks.
 */
async function transcribeLongAudio({ wavBuffer, filename, mimeType, apiKey, language, promptHint, translateToEnglish = false }) {
  const chunks = splitWavIntoChunks(wavBuffer);
  const results = [];
  for (const chunk of chunks) {
    const text = translateToEnglish
      ? await translateAudioToEnglish({ wavBuffer: chunk, filename, mimeType, apiKey, promptHint })
      : await transcribeAudio({ wavBuffer: chunk, filename, mimeType, apiKey, language, promptHint });
    if (text) results.push(text);
  }
  return results.join(' ').trim();
}

function isVoiceEditInstruction(transcript) {
  const s = (transcript || '').trim();
  if (!s || s.split(/\s+/).length > 24) return false;
  return /^(?:please\s+)?(?:make\s+(?:this|it)|rewrite|rephrase|paraphrase|summarize|summarise|shorten|condense|expand|fix\s+(?:the\s+)?(?:grammar|spelling|typos?|tone)|correct\s+(?:the\s+)?(?:grammar|spelling)|translate\s+(?:this|it)?\s*(?:to|into)|convert\s+(?:this|it)?\s*(?:to|into)|turn\s+(?:this|it)\s+into|format\s+(?:this|it)?\s*(?:as|into)|polish\s+(?:this|it)|clean\s+this\s+up)\b/i.test(s);
}

function isLoopbackUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || '').trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    return h === '127.0.0.1' || h === 'localhost' || h === '::1' || h === '[::1]';
  } catch {
    return false;
  }
}

async function listLocalLlmModels(baseUrl = 'http://127.0.0.1:11434') {
  const cleanBase = String(baseUrl || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
  if (!isLoopbackUrl(cleanBase)) {
    return { ok: false, models: [], error: 'Local LLM URL must be localhost / 127.0.0.1 for air-gapped safety.' };
  }
  try {
    const r1 = await fetch(`${cleanBase}/api/tags`, { signal: AbortSignal.timeout(4000) });
    if (r1.ok) {
      const data = await r1.json();
      const models = (data?.models || []).map((m) => m?.name).filter(Boolean);
      return { ok: true, models };
    }
    const r2 = await fetch(`${cleanBase}/v1/models`, { signal: AbortSignal.timeout(4000) });
    if (r2.ok) {
      const data = await r2.json();
      const models = (data?.data || []).map((m) => m?.id).filter(Boolean);
      return { ok: true, models };
    }
    return { ok: false, models: [], error: `HTTP ${r1.status} from local LLM server` };
  } catch (err) {
    return { ok: false, models: [], error: err.message || 'Local LLM server unreachable' };
  }
}

async function runLocalCleanupLLM(opts) {
  const { baseUrl = 'http://127.0.0.1:11434', model = 'qwen2.5:3b', text } = opts || {};
  const cleanBase = String(baseUrl || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
  if (!isLoopbackUrl(cleanBase)) {
    throw new Error('Local LLM URL must be localhost / 127.0.0.1.');
  }
  const { systemPrompt, userContent } = prepareCleanupPromptPayload(opts);
  const res = await fetch(`${cleanBase}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: (model || 'qwen2.5:3b').trim(),
      temperature: 0.1,
      max_tokens: Math.min(1024, Math.max(160, userContent.length * 2)),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ]
    }),
    signal: AbortSignal.timeout(12000)
  });
  if (!res.ok) {
    throw new Error(`Local LLM (${model}) HTTP ${res.status}`);
  }
  const data = await res.json();
  const out = data?.choices?.[0]?.message?.content?.trim();
  return out || text;
}

function structureNoteOffline(rawText) {
  const clean = String(rawText || '').trim();
  if (!clean) return { title: 'Untitled Note', body: '', engine: 'offline-deterministic' };

  let title = '';
  let content = clean;

  // Match explicit spoken title cues: "Title: ...", "Note title is ...", "Call this ..."
  const explicitMatch = clean.match(
    /^(?:(?:note\s+)?title(?:\s+is)?|heading(?:\s+is)?|call\s+(?:this|it)|subject(?:\s+is)?)\s*[:\-]?\s+([^\n.!?]{2,70})(?:[.!?]+\s*|\n+)([\s\S]*)$/i
  );
  if (explicitMatch) {
    title = explicitMatch[1].trim().replace(/[,:;]+$/, '');
    content = explicitMatch[2].trim() || clean;
  }

  const polished = deterministicClean(content);
  if (!title) {
    const firstSentence = polished.split(/[.!?\n]+/)[0]?.trim() || polished;
    const words = firstSentence.split(/\s+/).filter(Boolean).slice(0, 6);
    title = words.join(' ').replace(/[,:;]+$/, '') || 'Voice Note';
  }
  if (title.length > 64) title = `${title.slice(0, 61).trim()}…`;

  const sentences = polished
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const actions = [];
  const notes = [];
  for (const s of sentences) {
    if (/\b(?:need to|should|must|todo|to-do|action item|follow up|remember to|will\s+(?:ship|update|fix|send|create|check|review))\b/i.test(s)) {
      actions.push(`- [ ] ${s}`);
    } else {
      notes.push(`- ${s}`);
    }
  }

  const parts = [];
  if (notes.length) parts.push(`## Summary\n${notes.join('\n')}`);
  if (actions.length) parts.push(`## Action Items\n${actions.join('\n')}`);
  const body = parts.length ? parts.join('\n\n') : polished;
  return { title, body, engine: 'offline-deterministic' };
}

function normalizeInjectedMarkdown(md) {
  let out = String(md || '').replace(/\r\n/g, '\n').trim();
  if (!out.includes('\n') && out.includes('\\n')) {
    out = out.replace(/\\n/g, '\n');
  }
  return out;
}

function parseStructuredNoteResponse(rawContent, fallbackText) {
  const txt = String(rawContent || '').trim();
  if (!txt) return structureNoteOffline(fallbackText);
  const stripped = txt.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  const jsonCandidate = stripped.startsWith('{') ? stripped : (stripped.match(/\{[\s\S]*\}/)?.[0] || stripped);
  try {
    const parsed = JSON.parse(jsonCandidate);
    if (parsed && typeof parsed.title === 'string' && typeof parsed.body === 'string' && parsed.body.trim()) {
      return {
        title: parsed.title.trim().slice(0, 80) || 'Voice Note',
        body: normalizeInjectedMarkdown(parsed.body)
      };
    }
  } catch {}
  const mdTitle = stripped.match(/^#\s+([^\n]+)\n+([\s\S]+)$/);
  if (mdTitle) {
    return { title: mdTitle[1].trim().slice(0, 80), body: normalizeInjectedMarkdown(mdTitle[2]) };
  }
  const fallback = structureNoteOffline(fallbackText);
  return { title: fallback.title, body: normalizeInjectedMarkdown(stripped) };
}

/**
 * Automatically extract a clean title and structured Markdown body from a spoken voice note.
 */
async function structureNote({ text, apiKey, cfg = {} }) {
  const clean = (text || '').trim();
  if (!clean) throw new Error('Recording was empty.');

  const systemPrompt =
    'You are Dicta Auto-Note Architect. Given a raw voice recording, extract a concise, clear title (3-7 words, honouring any explicit title the speaker stated such as "Title: ...") and structure the rest into clean Notion-style Markdown using sections like "## Summary", "## Key Points" (bullets, tables, or "> [!NOTE] ..." callouts when helpful), and "## Action Items" (with "- [ ] ..." checkboxes if any tasks were mentioned). Return ONLY valid JSON with exact keys {"title": "...", "body": "..."} and no extra commentary.';

  const forceLocal = cfg?.engineMode === 'local';
  if (!forceLocal && apiKey) {
    try {
      const models = await getAvailableChatModels(apiKey, true);
      for (const model of models.slice(0, 4)) {
        try {
          const payload = Buffer.from(
            JSON.stringify({
              model,
              temperature: 0.15,
              max_tokens: 1200,
              messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: clean }
              ]
            }),
            'utf8'
          );
          const res = await httpsRequestWithRetry({
            method: 'POST',
            path: '/chat/completions',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
              'Content-Length': payload.length
            },
            body: payload,
            timeoutMs: 12000
          });
          if (res.status >= 200 && res.status < 300) {
            const data = JSON.parse(res.body);
            const out = data?.choices?.[0]?.message?.content?.trim();
            if (out) return { ...parseStructuredNoteResponse(out, clean), engine: 'groq' };
          }
        } catch {}
      }
    } catch {}
  }

  if (cfg?.localLlmEnabled) {
    try {
      const cleanBase = String(cfg.localLlmUrl || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
      if (isLoopbackUrl(cleanBase)) {
        const res = await fetch(`${cleanBase}/v1/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: (cfg.localLlmModel || 'qwen2.5:3b').trim(),
            temperature: 0.15,
            max_tokens: 1200,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: clean }
            ]
          }),
          signal: AbortSignal.timeout(14000)
        });
        if (res.ok) {
          const data = await res.json();
          const out = data?.choices?.[0]?.message?.content?.trim();
          if (out) return { ...parseStructuredNoteResponse(out, clean), engine: 'local-llm' };
        }
      }
    } catch {}
  }

  return structureNoteOffline(clean);
}

module.exports = {
  transcribeAudio,
  translateAudioToEnglish,
  transcribeLongAudio,
  splitWavIntoChunks,
  runCleanupLLM,
  runLocalCleanupLLM,
  listLocalLlmModels,
  isLoopbackUrl,
  buildCleanupSystemPrompt,
  deterministicClean,
  isVoiceEditInstruction,
  summarizeNote,
  structureNote,
  structureNoteOffline,
  verifyApiKey,
  prewarmGroqConnection,
  buildMultipartWav,
  MODE_PROMPTS
};
