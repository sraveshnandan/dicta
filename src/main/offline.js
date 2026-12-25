const fs = require('fs');
const os = require('os');
const path = require('path');
const https = require('https');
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

module.exports = {
  OFFLINE_MODELS,
  getRecommendedOfflineModels,
  downloadOfflineModel,
  downloadWhisperCli,
  checkWhisperCli,
  transcribeOffline
};
