const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
const zlib = require('zlib');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

const OFFLINE_MODELS = {
  'tiny.en': {
    id: 'tiny.en',
    label: 'Tiny (English)',
    filename: 'ggml-tiny.en.bin',
    sizeLabel: '~75 MB',
    speedLabel: 'Fastest · Low RAM',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en.bin'
  },
  'base.en': {
    id: 'base.en',
    label: 'Base (English)',
    filename: 'ggml-base.en.bin',
    sizeLabel: '~142 MB',
    speedLabel: 'Balanced speed & accuracy',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin'
  },
  'base': {
    id: 'base',
    label: 'Base (Multilingual)',
    filename: 'ggml-base.bin',
    sizeLabel: '~142 MB',
    speedLabel: '99 languages · Balanced',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin'
  },
  'small.en': {
    id: 'small.en',
    label: 'Small (English)',
    filename: 'ggml-small.en.bin',
    sizeLabel: '~466 MB',
    speedLabel: 'High accuracy · 16 GB+ RAM',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.en.bin'
  }
};

function getRecommendedOfflineModels() {
  const ramGb = Math.round(os.totalmem() / (1024 ** 3));
  const cores = os.cpus().length || 4;
  const plat = process.platform;
  const arch = process.arch;

  let recommendedId = 'base.en';
  if (ramGb < 8) {
    recommendedId = 'tiny.en';
  } else if ((plat === 'darwin' && arch === 'arm64' && ramGb >= 16) || (ramGb >= 16 && cores >= 8)) {
    recommendedId = 'small.en';
  }

  const platLabel = plat === 'darwin' ? (arch === 'arm64' ? 'macOS Apple Silicon' : 'macOS')
    : (plat === 'win32' ? `Windows (${arch})` : `Linux (${arch})`);

  return {
    platformLabel: `${platLabel} · ${ramGb} GB RAM`,
    recommendedId,
    models: Object.values(OFFLINE_MODELS).map((m) => ({
      ...m,
      recommended: m.id === recommendedId
    }))
  };
}

function downloadWithRedirects(url, destPath, onProgress, redirectsLeft = 6) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { timeout: 30000 }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        if (redirectsLeft <= 0) {
          reject(new Error('Too many redirects while downloading model.'));
          return;
        }
        const nextUrl = new URL(res.headers.location, url).toString();
        res.resume();
        downloadWithRedirects(nextUrl, destPath, onProgress, redirectsLeft - 1).then(resolve, reject);
        return;
      }
      if (res.statusCode < 200 || res.statusCode >= 300) {
        reject(new Error(`Download failed (HTTP ${res.statusCode})`));
        return;
      }
      const total = Number(res.headers['content-length'] || 0);
      let received = 0;
      const out = fs.createWriteStream(destPath);
      res.on('data', (chunk) => {
        received += chunk.length;
        if (onProgress && total > 0) {
          onProgress({ received, total, percent: Math.min(100, Math.round((received / total) * 100)) });
        }
      });
      out.on('finish', () => out.close(() => resolve(destPath)));
      out.on('error', (err) => reject(err));
      res.on('error', (err) => reject(err));
      res.pipe(out);
    });
    req.on('timeout', () => req.destroy(new Error('Model download timed out.')));
    req.on('error', reject);
  });
}

async function downloadOfflineModel({ modelId = 'tiny.en', destDir, onProgress }) {
  const spec = OFFLINE_MODELS[modelId] || OFFLINE_MODELS['tiny.en'];
  fs.mkdirSync(destDir, { recursive: true });
  const finalPath = path.join(destDir, spec.filename);
  const partPath = `${finalPath}.part`;
  try {
    await downloadWithRedirects(spec.url, partPath, onProgress);
    fs.renameSync(partPath, finalPath);
    return { ok: true, modelId: spec.id, filePath: finalPath };
  } catch (err) {
    try {
      if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
    } catch {}
    throw err;
  }
}

function findExeRecursive(dir, names) {
  if (!fs.existsSync(dir)) return '';
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findExeRecursive(full, names);
      if (found) return found;
    } else if (names.includes(entry.name.toLowerCase())) {
      return full;
    }
  }
  return '';
}

async function checkWhisperCli(binPath = 'whisper-cli', userDataDir = '') {
  const candidates = [(binPath || 'whisper-cli').trim()];
  if (userDataDir) {
    const binDir = path.join(userDataDir, 'bin');
    const found = findExeRecursive(binDir, ['whisper-cli.exe', 'main.exe', 'whisper-cli', 'whisper']);
    if (found) candidates.push(found);
  }
  if (process.platform === 'darwin') {
    candidates.push('/opt/homebrew/bin/whisper-cli', '/usr/local/bin/whisper-cli');
  }
  for (const bin of candidates) {
    if (!bin) continue;
    try {
      await execFileAsync(bin, ['--help'], { timeout: 2500, windowsHide: true });
      return { available: true, bin };
    } catch (err) {
      if (err && err.code !== 'ENOENT') return { available: true, bin };
    }
  }
  return { available: false, bin: candidates[0] || 'whisper-cli' };
}

async function downloadWhisperCli({ destDir, onProgress }) {
  if (process.platform === 'win32') {
    fs.mkdirSync(destDir, { recursive: true });
    const zipPath = path.join(destDir, 'whisper-bin-x64.zip');
    const url = 'https://github.com/ggml-org/whisper.cpp/releases/latest/download/whisper-bin-x64.zip';
    await downloadWithRedirects(url, zipPath, onProgress);
    await execFileAsync(
      'powershell',
      ['-NoProfile', '-Command', `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`],
      { timeout: 60000, windowsHide: true }
    );
    try { fs.unlinkSync(zipPath); } catch {}
    const exe = findExeRecursive(destDir, ['whisper-cli.exe', 'main.exe']);
    if (!exe) throw new Error('Downloaded archive did not contain whisper-cli.exe.');
    return { ok: true, binPath: exe };
  }
  if (process.platform === 'darwin') {
    await execFileAsync('brew', ['install', 'whisper-cpp'], { timeout: 180000 });
    const check = await checkWhisperCli('/opt/homebrew/bin/whisper-cli');
    if (check.available) return { ok: true, binPath: check.bin };
    throw new Error('Installed whisper-cpp via Homebrew, please click Browse to select whisper-cli.');
  }
  throw new Error('On Linux, install whisper-cli via your package manager or build whisper.cpp, then click Browse.');
}

/**
 * Transcribe audio locally using a user-configured whisper.cpp CLI binary and GGML model.
 */
async function transcribeOffline({ wavBuffer, whisperCppPath = 'whisper-cli', whisperModelPath = '', language = '' }) {
  const modelPath = (whisperModelPath || '').trim();
  if (!modelPath || !fs.existsSync(modelPath)) {
    throw new Error('Offline fallback enabled, but no valid whisper.cpp GGML model file was found in Settings.');
  }

  const bin = (whisperCppPath || 'whisper-cli').trim();
  const tmpFile = path.join(os.tmpdir(), `dicta-offline-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.wav`);

  try {
    fs.writeFileSync(tmpFile, Buffer.isBuffer(wavBuffer) ? wavBuffer : Buffer.from(wavBuffer));
    const args = ['-m', modelPath, '-f', tmpFile, '-nt', '--no-prints'];
    if (language && language.trim()) {
      args.push('-l', language.trim());
    }
    const { stdout } = await execFileAsync(bin, args, { timeout: 60000, windowsHide: true });
    return (stdout || '').replace(/\s+/g, ' ').trim();
  } finally {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // ignore temp cleanup error
    }
  }
}

const TINYASR_BASE_URL = 'https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models/';

const TINYASR_MODELS = {
  'en-ru-uk': { id: 'en-ru-uk', file: 'en-ru-uk.tzf', label: 'English, Russian, Ukrainian', langs: ['en', 'ru', 'uk'], sizeMB: 33.4 },
  'en-es-it-pt': { id: 'en-es-it-pt', file: 'en-es-it-pt.tzf', label: 'Spanish, Italian, Portuguese', langs: ['es', 'it', 'pt'], sizeMB: 32.2 },
  'fr-de': { id: 'fr-de', file: 'fr-de.tzf', label: 'French, German', langs: ['fr', 'de'], sizeMB: 32.3 },
  'hi-mr-ur': { id: 'hi-mr-ur', file: 'hi-mr-ur.tzf', label: 'Hindi, Marathi, Urdu', langs: ['hi', 'hi-Deva', 'mr', 'mr-Deva', 'ur'], sizeMB: 31.8 },
  'zh': { id: 'zh', file: 'zh.tzf', label: 'Chinese (Simplified, Traditional)', langs: ['zh-Hans', 'zh-Hant'], sizeMB: 37.2 },
  'ja': { id: 'ja', file: 'ja.tzf', label: 'Japanese (Standard, Hiragana, Katakana)', langs: ['ja', 'ja-Hira', 'ja-Kana'], sizeMB: 37.0 },
  'ko': { id: 'ko', file: 'ko.tzf', label: 'Korean', langs: ['ko'], sizeMB: 36.0 },
  'ar': { id: 'ar', file: 'ar.tzf', label: 'Arabic (Standard + 11 dialects)', langs: ['ar', 'ar-EG', 'ar-Levantine', 'ar-Gulf', 'ar-IQ', 'ar-MA', 'ar-DZ', 'ar-TN', 'ar-LY', 'ar-SD', 'ar-YE', 'ar-MR'], sizeMB: 31.3 },
  'bn': { id: 'bn', file: 'bn.tzf', label: 'Bengali', langs: ['bn'], sizeMB: 34.2 },
  'id-ms': { id: 'id-ms', file: 'id-ms.tzf', label: 'Indonesian, Malay', langs: ['id', 'ms'], sizeMB: 31.3 },
  'tr-az': { id: 'tr-az', file: 'tr-az.tzf', label: 'Turkish, Azerbaijani', langs: ['tr', 'az'], sizeMB: 31.3 },
  'pl-cs-sk': { id: 'pl-cs-sk', file: 'pl-cs-sk.tzf', label: 'Polish, Czech, Slovak', langs: ['pl', 'cs', 'sk'], sizeMB: 31.8 },
  'nl-sv-no-da-is-af': { id: 'nl-sv-no-da-is-af', file: 'nl-sv-no-da-is-af.tzf', label: 'Dutch, Swedish, Norwegian, Danish, Icelandic, Afrikaans', langs: ['nl', 'sv', 'no-Bokmål', 'no-Nynorsk', 'da', 'is', 'af'], sizeMB: 36.5 },
  'bg-sr-hr-bs-sl-mk': { id: 'bg-sr-hr-bs-sl-mk', file: 'bg-sr-hr-bs-sl-mk.tzf', label: 'Bulgarian, Serbian, Croatian, Bosnian, Slovenian, Macedonian', langs: ['bg', 'sr', 'sr_latn', 'hr', 'bs', 'sl', 'mk'], sizeMB: 35.8 },
  'vi': { id: 'vi', file: 'vi.tzf', label: 'Vietnamese', langs: ['vi'], sizeMB: 35.1 },
  'fa': { id: 'fa', file: 'fa.tzf', label: 'Persian', langs: ['fa'], sizeMB: 35.8 },
  'he': { id: 'he', file: 'he.tzf', label: 'Hebrew', langs: ['he'], sizeMB: 36.1 },
  'th-lo': { id: 'th-lo', file: 'th-lo.tzf', label: 'Thai, Lao', langs: ['th', 'lo'], sizeMB: 35.1 },
  'ta-te-kn-ml': { id: 'ta-te-kn-ml', file: 'ta-te-kn-ml.tzf', label: 'Tamil, Telugu, Kannada, Malayalam', langs: ['ta', 'te', 'kn', 'ml'], sizeMB: 37.0 },
  'gu-bn-pa-si-or-as': { id: 'gu-bn-pa-si-or-as', file: 'gu-bn-pa-si-or-as.tzf', label: 'Gujarati, Bengali, Punjabi, Sinhala, Odia, Assamese', langs: ['gu', 'bn', 'pa', 'si', 'or', 'as'], sizeMB: 36.5 },
  'hu-fi-et': { id: 'hu-fi-et', file: 'hu-fi-et.tzf', label: 'Hungarian, Finnish, Estonian', langs: ['hu', 'fi', 'et'], sizeMB: 36.2 },
  'ro-sq': { id: 'ro-sq', file: 'ro-sq.tzf', label: 'Romanian, Albanian', langs: ['ro', 'sq'], sizeMB: 35.1 },
  'el': { id: 'el', file: 'el.tzf', label: 'Greek', langs: ['el'], sizeMB: 34.2 },
  'ka-hy': { id: 'ka-hy', file: 'ka-hy.tzf', label: 'Georgian, Armenian', langs: ['ka', 'hy'], sizeMB: 35.1 },
  'yue': { id: 'yue', file: 'yue.tzf', label: 'Cantonese', langs: ['yue'], sizeMB: 37.9 },
  'lt-lv': { id: 'lt-lv', file: 'lt-lv.tzf', label: 'Lithuanian, Latvian', langs: ['lt', 'lv'], sizeMB: 35.1 },
  'kk-ky': { id: 'kk-ky', file: 'kk-ky.tzf', label: 'Kazakh, Kyrgyz', langs: ['kk', 'ky'], sizeMB: 36.0 },
  'uz': { id: 'uz', file: 'uz.tzf', label: 'Uzbek', langs: ['uz-Latn', 'uz-Latin-Russian', 'uz-Cyrl'], sizeMB: 34.2 },
  'en-km': { id: 'en-km', file: 'en-km.tzf', label: 'Khmer', langs: ['km'], sizeMB: 30.1 },
  'my': { id: 'my', file: 'my.tzf', label: 'Burmese', langs: ['my'], sizeMB: 34.2 },
  'ku': { id: 'ku', file: 'ku.tzf', label: 'Kurdish (Kurmanji, Sorani)', langs: ['ku-Kurmanji', 'ku-Sorani'], sizeMB: 35.1 },
  'tt-ba': { id: 'tt-ba', file: 'tt-ba.tzf', label: 'Tatar, Bashkir', langs: ['tt', 'ba'], sizeMB: 36.0 },
  'mn': { id: 'mn', file: 'mn.tzf', label: 'Mongolian', langs: ['mn'], sizeMB: 35.0 },
  'tg': { id: 'tg', file: 'tg.tzf', label: 'Tajik', langs: ['tg'], sizeMB: 35.0 },
  'tk': { id: 'tk', file: 'tk.tzf', label: 'Turkmen', langs: ['tk'], sizeMB: 35.0 },
  'am': { id: 'am', file: 'am.tzf', label: 'Amharic', langs: ['am'], sizeMB: 35.0 },
  'be': { id: 'be', file: 'be.tzf', label: 'Belarusian', langs: ['be'], sizeMB: 35.1 }
};

const TINYASR_LANG_ALIASES = {
  zh: 'zh-Hans',
  'zh-cn': 'zh-Hans',
  'zh-tw': 'zh-Hant',
  no: 'no-Bokmål',
  nb: 'no-Bokmål',
  nn: 'no-Nynorsk',
  uz: 'uz-Latn',
  ku: 'ku-Kurmanji'
};

function resolveTinyAsrForLang(langCode, userDataDir, preferredPackId = 'en-ru-uk') {
  const raw = (langCode || '').trim();
  const normalized = TINYASR_LANG_ALIASES[raw.toLowerCase()] || raw;
  const dir = userDataDir ? getTinyAsrDir(userDataDir) : '';
  const allPacks = Object.values(TINYASR_MODELS);
  const candidates = normalized
    ? allPacks.filter((p) => p.langs.includes(normalized) || p.langs.some((l) => l.toLowerCase() === normalized.toLowerCase()))
    : [];

  let chosen = null;
  if (candidates.length) {
    chosen = candidates.find((p) => p.id === preferredPackId)
      || (dir && candidates.find((p) => fs.existsSync(path.join(dir, p.file))))
      || candidates[0];
  } else {
    chosen = TINYASR_MODELS[preferredPackId] || TINYASR_MODELS['en-ru-uk'];
  }

  const resolvedLang = chosen.langs.find((l) => l.toLowerCase() === normalized.toLowerCase()) || chosen.langs[0];
  const installed = dir ? (fs.existsSync(path.join(dir, 'silero_vad.onnx')) && fs.existsSync(path.join(dir, chosen.file))) : false;
  return { pack: chosen, lang: resolvedLang, installed };
}

function getTinyAsrDir(userDataDir) {
  return path.join(userDataDir, 'models', 'tinyasr');
}

function getTinyAsrStatus(userDataDir, packId = 'en-ru-uk', desiredLang = '') {
  const dir = getTinyAsrDir(userDataDir);
  const resolved = desiredLang ? resolveTinyAsrForLang(desiredLang, userDataDir, packId) : null;
  const pack = resolved ? resolved.pack : (TINYASR_MODELS[packId] || TINYASR_MODELS['en-ru-uk']);
  const vadPath = path.join(dir, 'silero_vad.onnx');
  const paraPath = path.join(dir, 'tinypar.tpar');
  const modelPath = path.join(dir, pack.file);
  const vadReady = fs.existsSync(vadPath) && fs.statSync(vadPath).size > 100000;
  const paraReady = fs.existsSync(paraPath) && fs.statSync(paraPath).size > 100000;
  const modelReady = fs.existsSync(modelPath) && fs.statSync(modelPath).size > 1000000;
  return {
    ready: vadReady && modelReady,
    vadReady,
    paraReady,
    modelReady,
    pack,
    resolvedLang: resolved ? resolved.lang : pack.langs[0],
    models: Object.values(TINYASR_MODELS).map((m) => ({
      ...m,
      installed: fs.existsSync(path.join(dir, m.file))
    }))
  };
}

async function downloadAndGunzip(url, destPath, onProgress) {
  const gzTmp = `${destPath}.gz.part`;
  await downloadWithRedirects(url, gzTmp, onProgress);
  const rawGz = await fs.promises.readFile(gzTmp);
  const unpacked = (rawGz[0] === 0x1f && rawGz[1] === 0x8b) ? zlib.gunzipSync(rawGz) : rawGz;
  await fs.promises.writeFile(destPath, unpacked);
  await fs.promises.unlink(gzTmp).catch(() => {});
}

async function downloadTinyAsrPack(packId, userDataDir, onProgress) {
  const pack = TINYASR_MODELS[packId] || TINYASR_MODELS['en-ru-uk'];
  const dir = getTinyAsrDir(userDataDir);
  await fs.promises.mkdir(dir, { recursive: true });

  const vadPath = path.join(dir, 'silero_vad.onnx');
  if (!fs.existsSync(vadPath)) {
    await downloadAndGunzip(`${TINYASR_BASE_URL}silero_vad.onnx.gz`, vadPath, (p) => onProgress?.({ ...p, stage: 'Silero VAD' }));
  }
  const paraPath = path.join(dir, 'tinypar.tpar');
  if (!fs.existsSync(paraPath)) {
    await downloadAndGunzip(`${TINYASR_BASE_URL}tinypar.tpar.gz`, paraPath, (p) => onProgress?.({ ...p, stage: 'Punctuation' }));
  }
  const modelPath = path.join(dir, pack.file);
  if (!fs.existsSync(modelPath)) {
    await downloadAndGunzip(`${TINYASR_BASE_URL}${pack.file}.gz`, modelPath, (p) => onProgress?.({ ...p, stage: pack.label }));
  }
  return getTinyAsrStatus(userDataDir, pack.id);
}

async function loadTinyAsrBuffers(packId, userDataDir) {
  const pack = TINYASR_MODELS[packId] || TINYASR_MODELS['en-ru-uk'];
  const dir = getTinyAsrDir(userDataDir);
  const vadPath = path.join(dir, 'silero_vad.onnx');
  const paraPath = path.join(dir, 'tinypar.tpar');
  const modelPath = path.join(dir, pack.file);
  if (!fs.existsSync(vadPath) || !fs.existsSync(modelPath)) {
    throw new Error(`TinyASR pack "${pack.id}" is not downloaded yet.`);
  }
  const [vad, model, para] = await Promise.all([
    fs.promises.readFile(vadPath),
    fs.promises.readFile(modelPath),
    fs.existsSync(paraPath) ? fs.promises.readFile(paraPath) : Promise.resolve(null)
  ]);
  return {
    packId: pack.id,
    file: pack.file,
    langs: pack.langs,
    vad: new Uint8Array(vad),
    para: para ? new Uint8Array(para) : null,
    model: new Uint8Array(model)
  };
}

module.exports = {
  OFFLINE_MODELS,
  TINYASR_MODELS,
  getRecommendedOfflineModels,
  downloadOfflineModel,
  downloadWhisperCli,
  checkWhisperCli,
  transcribeOffline,
  getTinyAsrStatus,
  resolveTinyAsrForLang,
  downloadTinyAsrPack,
  loadTinyAsrBuffers
};
