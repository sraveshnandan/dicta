const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const { exec } = require('child_process');

/**
 * Match a spoken transcript against configured Voice Action trigger prefixes.
 * Example trigger: "log task" matches "Log task: fix auth bug" or "log task fix auth bug".
 */
function matchVoiceAction(transcript, voiceActions = []) {
  const raw = (transcript || '').trim();
  if (!raw || !Array.isArray(voiceActions) || !voiceActions.length) return null;

  for (const action of voiceActions) {
    if (!action || action.enabled === false) continue;
    const trigger = (action.trigger || '').trim();
    if (!trigger) continue;
    const escaped = trigger.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`^${escaped}(?:[:,-]|\\s)+([\\s\\S]+)$`, 'i');
    const m = raw.match(re);
    if (m && m[1] && m[1].trim()) {
      return {
        action,
        payloadText: m[1].trim()
      };
    }
  }
  return null;
}

function expandHome(filePath) {
  if (!filePath) return '';
  if (filePath.startsWith('~/') || filePath === '~') {
    return path.join(os.homedir(), filePath.slice(1));
  }
  return filePath;
}

function postWebhook(targetUrl, payload) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(targetUrl);
    } catch {
      return reject(new Error('Invalid webhook URL'));
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return reject(new Error('Webhook URL must use http or https'));
    }
    const body = JSON.stringify(payload);
    const lib = parsed.protocol === 'https:' ? https : http;
    const req = lib.request(
      parsed,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body)
        },
        timeout: 8000
      },
      (res) => {
        let out = '';
        res.on('data', (c) => { out += c; });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ ok: true, status: res.statusCode, body: out.slice(0, 200) });
          } else {
            reject(new Error(`Webhook HTTP ${res.statusCode}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Webhook request timed out')));
    req.write(body);
    req.end();
  });
}

/**
 * Execute a matched Voice Action (webhook POST, append-file, or shell command).
 */
async function executeVoiceAction(action, context) {
  const { text, raw, appName, ts } = context;
  const target = (action.target || '').trim();
  if (!target) throw new Error('Voice action target is empty.');

  if (action.type === 'webhook') {
    return await postWebhook(target, {
      trigger: action.trigger,
      text,
      raw,
      appName: appName || '',
      ts: ts || Date.now()
    });
  }

  if (action.type === 'append-file') {
    const resolved = path.resolve(expandHome(target));
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    const stamp = new Date(ts || Date.now()).toISOString().replace('T', ' ').slice(0, 16);
    const line = `- [${stamp}] ${text}\n`;
    fs.appendFileSync(resolved, line, 'utf8');
    return { ok: true, filePath: resolved };
  }

  if (action.type === 'shell') {
    return await new Promise((resolve, reject) => {
      exec(
        target,
        {
          timeout: 10000,
          env: {
            ...process.env,
            DICTA_TEXT: text || '',
            DICTA_RAW: raw || '',
            DICTA_APP: appName || '',
            DICTA_TRIGGER: action.trigger || ''
          }
        },
        (err, stdout, stderr) => {
          if (err) return reject(new Error(stderr?.trim() || err.message));
          resolve({ ok: true, stdout: (stdout || '').trim().slice(0, 200) });
        }
      );
    });
  }

  throw new Error(`Unsupported voice action type: ${action.type}`);
}

module.exports = {
  matchVoiceAction,
  executeVoiceAction
};
