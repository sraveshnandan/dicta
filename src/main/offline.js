const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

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
    const { stdout } = await execFileAsync(bin, args, { timeout: 60000 });
    return (stdout || '').replace(/\s+/g, ' ').trim();
  } finally {
    try {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    } catch {
      // ignore temp cleanup error
    }
  }
}

module.exports = { transcribeOffline };
