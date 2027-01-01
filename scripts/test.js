const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const rootDir = path.resolve(__dirname, '..');

test('All JS files pass Node syntax check', () => {
  const files = [
    'src/main/main.js',
    'src/main/groq.js',
    'src/main/store.js',
    'src/main/platform.js',
    'src/preload/preload.js',
    'src/renderer/app.js',
    'src/renderer/pcm-worklet.js',
    'src/renderer/tinyasr-worker.js',
    'src/renderer/audio-processor.js',
    'scripts/dev.js'
  ];
  for (const f of files) {
    execSync(`node -c "${path.join(rootDir, f)}"`, { stdio: 'pipe' });
  }
});

test('groq.js exports expected functions and handles empty API key cleanly', async () => {
  const groq = require(path.join(rootDir, 'src/main/groq.js'));
  assert.equal(typeof groq.transcribeAudio, 'function');
  assert.equal(typeof groq.runCleanupLLM, 'function');
  assert.equal(typeof groq.verifyApiKey, 'function');
  assert.equal(typeof groq.prewarmGroqConnection, 'function');

  const res = await groq.verifyApiKey('');
  assert.equal(res.ok, false);
  assert.match(res.error, /empty/i);

  const mp = groq.buildMultipartWav({
    wavBuffer: Buffer.from('RIFFtest'),
    fields: { model: 'whisper-large-v3-turbo', temperature: '0' }
  });
  const mpStr = mp.body.toString('utf8');
  assert.ok(mpStr.includes(`--${mp.boundary}`));
  assert.ok(mpStr.includes('name="file"; filename="audio.wav"'));
  assert.ok(mpStr.includes('RIFFtest'));
});

test('WAV encoder rejects silence, short taps (< 0.25s), and accepts valid speech', () => {
  // Extract encodeWav16k from app.js in a clean sandbox
  const appCode = fs.readFileSync(path.join(rootDir, 'src/renderer/app.js'), 'utf8');
  const match = appCode.match(/function encodeWav16k\(chunks, inputSampleRate\) \{[\s\S]*?\n\}/);
  assert.ok(match, 'encodeWav16k should exist in app.js');
  const encodeWav16k = new Function(`${match[0]}; return encodeWav16k;`)();

  // 1. Short tap (200ms at 48kHz -> 3200 samples at 16kHz < 4800 minimum) -> null
  const shortChunk = new Float32Array(9600).fill(0.2);
  assert.equal(encodeWav16k([shortChunk], 48000), null);

  // 2. Dead/muted mic (1s at 48kHz with near-zero signal < 0.0005) -> null
  const silentChunk = new Float32Array(48000).fill(0.0001);
  assert.equal(encodeWav16k([silentChunk], 48000), null);

  // 3. Valid speech (1s at 48kHz with 0.25 amplitude sine wave) -> valid RIFF WAV
  const speechChunk = new Float32Array(48000);
  for (let i = 0; i < speechChunk.length; i++) {
    speechChunk[i] = Math.sin(i * 0.05) * 0.25;
  }
  const wav = encodeWav16k([speechChunk], 48000);
  assert.ok(wav instanceof Uint8Array);
  assert.ok(wav.byteLength > 6400);
  assert.equal(String.fromCharCode(...wav.slice(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...wav.slice(8, 12)), 'WAVE');
  assert.equal(String.fromCharCode(...wav.slice(12, 16)), 'fmt ');
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  assert.equal(view.getUint32(16, true), 16);
  assert.equal(view.getUint16(20, true), 1);
  assert.equal(view.getUint32(24, true), 16000);
});

test('HTML & CSS files exist and contain required element IDs', () => {
  const html = fs.readFileSync(path.join(rootDir, 'src/renderer/index.html'), 'utf8');
  const requiredIds = [
    'nav', 'talkBtn', 'wave', 'recentList', 'histList', 'histDetail',
    'notesList', 'dictList', 'snipList', 'actionsList', 'langGrid', 'wizardBackdrop',
    'contextAwareChk', 'translateEnChk', 'noteSummarizeBtn', 'customModeList', 'btMicTip',
    'holdToTalkChk', 'offlineFallbackChk', 'whisperCliPathInput', 'whisperModelPathInput',
    'checkUpdateBtn', 'updateStatusTxt', 'restoreClipboardChk', 'autoStopSilenceChk',
    'exportBackupBtn', 'importBackupBtn', 'noteStats', 'noteAudioDrop', 'voiceEditChk',
    'incognitoChk', 'incognitoBadge', 'cmdPaletteBtn', 'quitAppBtn', 'offlineModelSelect',
    'dlOfflineModelBtn', 'browseCliBtn', 'browseModelBtn', 'installCliBtn',
    'livePreviewChk', 'noteMeetingBtn', 'customModePresets',
    'voiceActionTrigger', 'voiceActionType', 'voiceActionTarget', 'addVoiceActionBtn', 'voiceActionList',
    'codeSwitchChk', 'adaptiveStyleChk', 'styleMemoryList', 'clearStyleMemoryBtn', 'copyMcpConfigBtn'
  ];
  for (const id of requiredIds) {
    assert.ok(html.includes(`id="${id}"`), `Missing id="${id}" in index.html`);
  }
  const pill = fs.readFileSync(path.join(rootDir, 'src/renderer/pill.html'), 'utf8');
  assert.ok(pill.includes('onPillUpdate'), 'pill.html must subscribe to onPillUpdate');
});

test('acceleratorToHyprKey converts Electron accelerators to Hyprland format', () => {
  const { acceleratorToHyprKey } = require(path.join(rootDir, 'src/main/platform.js'));
  assert.equal(acceleratorToHyprKey('CommandOrControl+Shift+Space'), 'CTRL+SHIFT+space');
  assert.equal(acceleratorToHyprKey('Shift+Alt+Z'), 'SHIFT+ALT+Z');
  assert.equal(acceleratorToHyprKey('CommandOrControl+Enter'), 'CTRL+Return');
  assert.equal(acceleratorToHyprKey('Alt+Backspace'), 'ALT+BackSpace');
  assert.equal(acceleratorToHyprKey('Shift+Tab'), 'SHIFT+Tab');
  assert.equal(acceleratorToHyprKey('Super+Left'), 'SUPER+Left');
  assert.equal(acceleratorToHyprKey('Escape'), null);
});

test('inferToneFromApp maps Linux, Windows, and macOS apps accurately', () => {
  const { inferToneFromApp } = require(path.join(rootDir, 'src/main/platform.js'));
  assert.equal(inferToneFromApp({ appName: 'Code', title: 'main.js' }), 'code');
  assert.equal(inferToneFromApp({ appName: 'WindowsTerminal', title: 'pwsh' }), 'code');
  assert.equal(inferToneFromApp({ appName: 'iTerm2', title: 'zsh' }), 'code');
  assert.equal(inferToneFromApp({ appName: 'OUTLOOK', title: 'Inbox' }), 'email');
  assert.equal(inferToneFromApp({ appName: 'thunderbird', title: 'Compose' }), 'email');
  assert.equal(inferToneFromApp({ appName: 'Obsidian', title: 'Daily' }), 'notes');
  assert.equal(inferToneFromApp({ appName: 'Slack', title: '#general' }), null);
});

test('groq.js supports screen context prompt building, translation, and note summarization', async () => {
  const groq = require(path.join(rootDir, 'src/main/groq.js'));
  assert.equal(typeof groq.translateAudioToEnglish, 'function');
  assert.equal(typeof groq.summarizeNote, 'function');
  assert.equal(typeof groq.buildCleanupSystemPrompt, 'function');
  assert.equal(typeof groq.isVoiceEditInstruction, 'function');
  assert.equal(groq.isVoiceEditInstruction('make this shorter and clearer'), true);
  assert.equal(groq.isVoiceEditInstruction('fix the grammar'), true);
  assert.equal(groq.isVoiceEditInstruction('let us meet tomorrow at 8 pm'), false);

  const prompt = groq.buildCleanupSystemPrompt({
    mode: 'code',
    dictTerms: ['Hyprland', 'Zustand'],
    text: 'refactor cart store',
    appContext: { appName: 'Code', title: 'cartStore.ts' },
    surroundingText: 'export const useCartStore = create(...)',
    pinnedLangs: ['en', 'hi'],
    codeSwitchPreserve: true,
    styleMemory: [{ rule: 'Prefer code formatting in Code' }]
  });
  assert.ok(prompt.includes('Hyprland, Zustand'));
  assert.ok(prompt.includes('Code - cartStore.ts'));
  assert.ok(prompt.includes('useCartStore'));
  assert.ok(prompt.includes('code-switching'));
  assert.ok(prompt.includes('Prefer code formatting in Code'));
  assert.ok(groq.MODE_PROMPTS.architect && groq.MODE_PROMPTS.architect.includes('coding agent'));

  await assert.rejects(
    () => groq.translateAudioToEnglish({ wavBuffer: Buffer.alloc(16), apiKey: '' }),
    /Missing Groq API key/
  );
  await assert.rejects(
    () => groq.summarizeNote({ text: 'hello', apiKey: '' }),
    /Missing Groq API key/
  );
});

test('splitWavIntoChunks splits large RIFF WAV into valid WAV chunks and offline.js validates model path', async () => {
  const { splitWavIntoChunks } = require(path.join(rootDir, 'src/main/groq.js'));
  const { transcribeOffline } = require(path.join(rootDir, 'src/main/offline.js'));

  const pcmBytes = 1000;
  const wav = Buffer.alloc(44 + pcmBytes);
  wav.write('RIFF', 0, 'ascii');
  wav.writeUInt32LE(36 + pcmBytes, 4);
  wav.write('WAVE', 8, 'ascii');
  wav.writeUInt16LE(2, 32);
  wav.writeUInt32LE(pcmBytes, 40);

  const chunks = splitWavIntoChunks(wav, 44 + 400);
  assert.equal(chunks.length, 3);
  for (const ch of chunks) {
    assert.equal(ch.toString('ascii', 0, 4), 'RIFF');
    assert.equal(ch.toString('ascii', 8, 12), 'WAVE');
  }
  const totalPcm = chunks.reduce((s, c) => s + (c.length - 44), 0);
  assert.equal(totalPcm, pcmBytes);

  await assert.rejects(
    () => transcribeOffline({ wavBuffer: wav, whisperModelPath: '/nonexistent/model.bin' }),
    /no valid whisper\.cpp GGML model/i
  );
});

test('actions.js matches spoken triggers and executes append-file actions', async () => {
  const os = require('os');
  const { matchVoiceAction, executeVoiceAction } = require(path.join(rootDir, 'src/main/actions.js'));
  const actions = [
    { id: '1', trigger: 'Log task', type: 'append-file', target: '~/tmp-dicta-test.md', enabled: true }
  ];
  const matched = matchVoiceAction('Log task: ship release notes', actions);
  assert.ok(matched);
  assert.equal(matched.payloadText, 'ship release notes');
  assert.equal(matchVoiceAction('Normal dictation sentence', actions), null);

  const tmpFile = path.join(os.tmpdir(), `dicta-action-test-${Date.now()}.md`);
  const res = await executeVoiceAction(
    { id: '1', trigger: 'Log task', type: 'append-file', target: tmpFile },
    { text: 'ship release notes', raw: 'Log task: ship release notes', appName: 'Terminal', ts: 1700000000000 }
  );
  assert.equal(res.ok, true);
  const written = fs.readFileSync(tmpFile, 'utf8');
  assert.ok(written.includes('ship release notes'));
  fs.unlinkSync(tmpFile);
});

test('snippets.js expands dynamic variables inside snippet bodies', () => {
  const { applySnippets } = require(path.join(rootDir, 'src/main/snippets.js'));
  const fixedDate = new Date('2026-12-27T09:05:00Z');
  const out = applySnippets(
    'insert standup please',
    [{ trigger: 'standup', text: 'Log {{date}} ({{app}}): {{clipboard}}' }],
    { now: fixedDate, appName: 'T3 Code', clipboard: 'PR ready' }
  );
  assert.ok(out.includes('2026-'));
  assert.ok(out.includes('(T3 Code): PR ready'));
});

test('mcp/server.js handles JSON-RPC initialize, tools/list, and excludes incognito history', () => {
  const os = require('os');
  const { handleJsonRpc, callTool } = require(path.join(rootDir, 'src/mcp/server.js'));
  const initRes = handleJsonRpc({ jsonrpc: '2.0', id: 1, method: 'initialize' });
  assert.equal(initRes.result.serverInfo.name, 'dicta-mcp');
  const listRes = handleJsonRpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  assert.ok(listRes.result.tools.some((t) => t.name === 'dicta_get_recent_dictations'));

  const tmpStore = path.join(os.tmpdir(), `dicta-mcp-test-${Date.now()}.json`);
  fs.writeFileSync(tmpStore, JSON.stringify({
    cfg: { mode: 'architect', pinnedLangs: ['en'] },
    hist: [
      { id: '1', ts: Date.now(), mode: 'architect', appName: 'T3 Code', text: 'Visible prompt', incognito: false },
      { id: '2', ts: Date.now(), mode: 'clean', appName: 'Notes', text: 'Secret incognito', incognito: true }
    ],
    notes: [{ id: 'n1', ts: Date.now(), title: 'Standup', body: 'Ship v1.4.0' }]
  }), 'utf8');

  const recent = callTool('dicta_get_recent_dictations', { limit: 10 }, tmpStore);
  assert.equal(recent.length, 1);
  assert.equal(recent[0].text, 'Visible prompt');
  const notes = callTool('dicta_list_notes', { query: 'Standup' }, tmpStore);
  assert.equal(notes.length, 1);
  fs.unlinkSync(tmpStore);
});

test('groq.js deterministicClean and cleanupIntensity prompts behave as expected', () => {
  const { deterministicClean, buildCleanupSystemPrompt } = require(path.join(rootDir, 'src/main/groq.js'));
  const cleaned = deterministicClean('um hello world uh this is clean , you know');
  assert.equal(cleaned, 'Hello world this is clean.');

  const light = buildCleanupSystemPrompt({ mode: 'clean', text: 'hello', cleanupIntensity: 'light' });
  const rewrite = buildCleanupSystemPrompt({ mode: 'clean', text: 'hello', cleanupIntensity: 'rewrite' });
  assert.ok(light.includes('Cleanup intensity: LIGHT'));
  assert.ok(rewrite.includes('Cleanup intensity: REWRITE'));
});

test('renderer index.html includes Cleanup Intensity, Export .md, and Import Project Terms controls', () => {
  const html = fs.readFileSync(path.join(rootDir, 'src/renderer/index.html'), 'utf8');
  assert.ok(html.includes('id="cleanupIntensitySelector"'));
  assert.ok(html.includes('id="exportNoteMdBtn"'));
  assert.ok(html.includes('id="importRepoTermsBtn"'));
});

async function withMockedPlatform({ platform, env = {}, execFileImpl, spawnImpl }, fn) {
  const Module = require('node:module');
  const { EventEmitter } = require('node:events');
  const origLoad = Module._load;
  const origPlatform = Object.getOwnPropertyDescriptor(process, 'platform');
  const origEnv = { ...process.env };
  const platformPath = path.join(rootDir, 'src/main/platform.js');
  delete require.cache[platformPath];

  let clipText = '';
  const mockElectron = {
    clipboard: {
      readText: () => clipText,
      writeText: (t) => { clipText = String(t ?? ''); }
    }
  };
  const execFileFn = (cmd, args, opts, cb) => {
    const callback = typeof opts === 'function' ? opts : cb;
    const execArgs = Array.isArray(args) ? args : [];
    try {
      const res = execFileImpl ? execFileImpl(cmd, execArgs) : { stdout: '', stderr: '' };
      callback(null, res.stdout || '', res.stderr || '');
    } catch (err) {
      callback(err, '', err.message || '');
    }
  };
  execFileFn[require('node:util').promisify.custom] = async (cmd, args) => {
    const execArgs = Array.isArray(args) ? args : [];
    const res = execFileImpl ? execFileImpl(cmd, execArgs) : { stdout: '', stderr: '' };
    return { stdout: res.stdout || '', stderr: res.stderr || '' };
  };
  const mockChildProcess = {
    execFile: execFileFn,
    execFileSync: () => '',
    spawn: (cmd, args, opts) => {
      if (spawnImpl) return spawnImpl(cmd, args, opts);
      const p = new EventEmitter();
      p.stdin = { write: () => {}, end: () => {}, writable: true };
      p.stdout = new EventEmitter();
      setTimeout(() => p.emit('close', 0), 5);
      return p;
    }
  };

  Object.defineProperty(process, 'platform', { value: platform, configurable: true });
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }

  Module._load = function (request, parent, isMain) {
    if (request === 'electron') return mockElectron;
    if (request === 'child_process') return mockChildProcess;
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    const plat = require(platformPath);
    await fn(plat, { getClip: () => clipText, setClip: (t) => { clipText = t; } });
  } finally {
    delete require.cache[platformPath];
    Module._load = origLoad;
    Object.defineProperty(process, 'platform', origPlatform);
    for (const k of Object.keys(process.env)) {
      if (!(k in origEnv)) delete process.env[k];
    }
    Object.assign(process.env, origEnv);
  }
}

test('Platform simulation (Linux Wayland/Hyprland): capabilities, send_shortcut paste, enter, grabSelectedText', async () => {
  const calls = [];
  let wlClip = '';
  await withMockedPlatform({
    platform: 'linux',
    env: { WAYLAND_DISPLAY: 'wayland-1', HYPRLAND_INSTANCE_SIGNATURE: 'hypr-sig' },
    execFileImpl: (cmd, args) => {
      calls.push([cmd, ...args]);
      if (cmd === 'which') {
        if (['hyprctl', 'wl-copy', 'wl-paste'].includes(args[0])) return { stdout: `/usr/bin/${args[0]}\n` };
        throw new Error('not found');
      }
      if (cmd === 'wl-paste') return { stdout: wlClip };
      return { stdout: 'ok\n' };
    },
    spawnImpl: (cmd) => {
      const { EventEmitter } = require('node:events');
      const p = new EventEmitter();
      let buf = '';
      p.stdin = { write: (d) => { buf += d; }, end: () => { if (cmd === 'wl-copy') wlClip = buf; }, writable: true };
      p.stdout = new EventEmitter();
      setTimeout(() => p.emit('close', 0), 5);
      return p;
    }
  }, async (plat) => {
    const caps = await plat.getCapabilities();
    assert.equal(caps.isWayland, true);
    assert.equal(caps.hyprctl, true);
    assert.equal(caps.canAutoPaste, true);

    const pasteTerm = await plat.pasteTextAtCursor('hello world', { appName: 'kitty', title: 'zsh' });
    assert.equal(pasteTerm.pasted, true);
    assert.equal(pasteTerm.method, 'hyprctl (Ctrl+Shift+V)');
    assert.ok(calls.some((c) => c[0] === 'hyprctl' && c[2].includes('mods = "CTRL SHIFT"')));

    const entered = await plat.pressEnterKey();
    assert.equal(entered, true);
    assert.ok(calls.some((c) => c[0] === 'hyprctl' && c[2].includes('key = "Return"')));

    wlClip = 'prior clipboard';
    const grabbed = await plat.grabSelectedText();
    assert.equal(typeof grabbed, 'string');
    assert.ok(calls.some((c) => c[0] === 'hyprctl' && c[2].includes('key = "c"')));
  });
});

test('Platform simulation (Linux X11): capabilities, xdotool paste, and active app context', async () => {
  const calls = [];
  await withMockedPlatform({
    platform: 'linux',
    env: { WAYLAND_DISPLAY: undefined, HYPRLAND_INSTANCE_SIGNATURE: undefined },
    execFileImpl: (cmd, args) => {
      calls.push([cmd, ...args]);
      if (cmd === 'which') {
        if (args[0] === 'xdotool') return { stdout: '/usr/bin/xdotool\n' };
        throw new Error('not found');
      }
      if (cmd === 'xdotool' && args[0] === 'getactivewindow') return { stdout: '12345\n' };
      if (cmd === 'xdotool' && args[0] === 'getwindowclassname') return { stdout: 'Code\n' };
      if (cmd === 'xdotool' && args[0] === 'getwindowname') return { stdout: 'main.js - Visual Studio Code\n' };
      return { stdout: '' };
    }
  }, async (plat) => {
    const caps = await plat.getCapabilities();
    assert.equal(caps.isWayland, false);
    assert.equal(caps.xdotool, true);
    assert.equal(caps.canAutoPaste, true);

    const ctx = await plat.getActiveAppContext();
    assert.deepEqual(ctx, { appName: 'Code', title: 'main.js - Visual Studio Code' });

    const pasteRes = await plat.pasteTextAtCursor('test x11', ctx);
    assert.equal(pasteRes.pasted, true);
    assert.equal(pasteRes.method, 'xdotool');
    assert.ok(calls.some((c) => c[0] === 'xdotool' && c.includes('ctrl+v')));
  });
});

test('Platform simulation (Windows win32): warm PowerShell worker paste, enter, and active app context', async () => {
  const cmds = [];
  await withMockedPlatform({
    platform: 'win32',
    spawnImpl: () => {
      const { EventEmitter } = require('node:events');
      const p = new EventEmitter();
      p.killed = false;
      p.stdout = new EventEmitter();
      p.stdin = {
        writable: true,
        write: (line) => {
          const cmd = String(line).trim();
          cmds.push(cmd);
          setTimeout(() => {
            if (cmd === 'CTX') p.stdout.emit('data', Buffer.from('CTX:Code|app.js - VS Code\n'));
            else p.stdout.emit('data', Buffer.from('OK\n'));
          }, 5);
        }
      };
      setTimeout(() => p.stdout.emit('data', Buffer.from('READY\n')), 10);
      return p;
    }
  }, async (plat) => {
    const pasteRes = await plat.pasteTextAtCursor('hello windows');
    assert.equal(pasteRes.pasted, true);
    assert.equal(pasteRes.method, 'win32-warm');

    const enterOk = await plat.pressEnterKey();
    assert.equal(enterOk, true);

    const ctx = await plat.getActiveAppContext();
    assert.deepEqual(ctx, { appName: 'Code', title: 'app.js - VS Code' });
    assert.deepEqual(cmds, ['PASTE', 'ENTER', 'CTX']);
  });
});

test('Platform simulation (macOS darwin): osascript paste, comma-safe title parsing, and Accessibility hint', async () => {
  let denyPerm = false;
  await withMockedPlatform({
    platform: 'darwin',
    execFileImpl: (cmd, args) => {
      assert.equal(cmd, 'osascript');
      const script = args[1] || '';
      if (script.includes('frontmost is true')) {
        return { stdout: 'Mail|||Inbox (3), user@example.com\n' };
      }
      if (denyPerm) {
        throw new Error('System Events got an error: osascript is not allowed assistive access. (-1002)');
      }
      return { stdout: '' };
    }
  }, async (plat) => {
    const ctx = await plat.getActiveAppContext();
    assert.deepEqual(ctx, { appName: 'Mail', title: 'Inbox (3), user@example.com' });

    const pasteOk = await plat.pasteTextAtCursor('hello mac', ctx);
    assert.equal(pasteOk.pasted, true);
    assert.equal(pasteOk.method, 'osascript');

    denyPerm = true;
    const pasteDenied = await plat.pasteTextAtCursor('hello mac', ctx);
    assert.equal(pasteDenied.pasted, false);
    assert.equal(pasteDenied.method, 'clipboard-only');
    assert.ok(pasteDenied.note.includes('Privacy & Security -> Accessibility'));
  });
});

test('macOS getCapabilities reflects Accessibility trust state', async () => {
  const Module = require('node:module');
  const origLoad = Module._load;
  const origPlatform = Object.getOwnPropertyDescriptor(process, 'platform');
  const platformPath = path.join(rootDir, 'src/main/platform.js');
  let trusted = false;

  Object.defineProperty(process, 'platform', { value: 'darwin', configurable: true });
  Module._load = function (request, parent, isMain) {
    if (request === 'electron') {
      return {
        clipboard: { readText: () => '', writeText: () => {} },
        systemPreferences: { isTrustedAccessibilityClient: () => trusted }
      };
    }
    return origLoad.call(this, request, parent, isMain);
  };

  try {
    delete require.cache[platformPath];
    const plat = require(platformPath);
    const untrustedCaps = await plat.getCapabilities();
    assert.equal(untrustedCaps.platform, 'darwin');
    assert.equal(untrustedCaps.accessibilityTrusted, false);
    assert.equal(untrustedCaps.canAutoPaste, false);

    trusted = true;
    const trustedCaps = await plat.getCapabilities();
    assert.equal(trustedCaps.accessibilityTrusted, true);
    assert.equal(trustedCaps.canAutoPaste, true);
  } finally {
    delete require.cache[platformPath];
    Module._load = origLoad;
    Object.defineProperty(process, 'platform', origPlatform);
  }
});

test('Subagent fixes: Wizard offline IPC, Architect parity, Incognito/Offline isolation, and Landing OS detection', () => {
  const appJs = fs.readFileSync(path.join(rootDir, 'src/renderer/app.js'), 'utf8').replace(/\r\n/g, '\n');
  const mainJs = fs.readFileSync(path.join(rootDir, 'src/main/main.js'), 'utf8').replace(/\r\n/g, '\n');
  const landingTsx = fs.readFileSync(path.join(rootDir, 'web/src/components/openbot/LandingSections.tsx'), 'utf8').replace(/\r\n/g, '\n');

  // Wizard offline setup uses valid preload methods (getTinyAsrStatus + getOfflineStatus) and OS readiness
  assert.equal(appJs.includes('getRecommendedOfflineModels'), false);
  assert.equal(appJs.includes('checkOfflineCli'), false);
  assert.ok(appJs.includes('window.voxa.getTinyAsrStatus?.('));
  assert.ok(appJs.includes('wizPasteStatus'));
  assert.ok(mainJs.includes('deterministicClean(rawText)'));

  // Architect parity in tray, rerun, wizard, and macOS keycap
  assert.ok(mainJs.includes("['architect', 'Architect']"));
  assert.ok(appJs.includes('<option value="architect">Architect</option>'));
  assert.ok(appJs.includes('data-m="architect">Architect</button>'));
  assert.ok(appJs.includes("platformInfo.platform === 'darwin' ? '⌘' : 'Ctrl'"));

  // Offline & Incognito guards
  assert.ok(mainJs.includes('if (store.getApiKey()) {\n    prewarmGroqConnection();'));
  assert.ok(mainJs.includes('if (wakeMatch && !usedOffline && apiKey)'));
  assert.ok(mainJs.includes('if (cfg.notify && !cfg.incognitoMode && Notification.isSupported())'));
  assert.ok(appJs.includes('if (!state?.cfg?.incognitoMode) {\n      lastFailedAudio = audioPayload;'));
  assert.ok(appJs.includes("text: didPaste ? 'Inserted' : 'Copied'"));

  // Landing OS detection mapping
  assert.ok(landingTsx.includes("else if (ua.includes('mac')) setSelectedOs(PLATFORMS[0])"));
  assert.ok(landingTsx.includes("isMobile ? 'Desktop Downloads'"));
});

test('Phase 1-5 TinyASR: Wasm module exports, 37-pack catalog, lang auto-matching, UI controls, and preTranscribedText wiring', async () => {
  const os = require('node:os');
  const { TINYASR_MODELS, getTinyAsrStatus, resolveTinyAsrForLang } = require(path.join(rootDir, 'src/main/offline.js'));
  assert.ok(TINYASR_MODELS['en-ru-uk']);
  assert.equal(Object.keys(TINYASR_MODELS).length, 37);

  // Verify automatic language-to-pack resolution across all major languages
  assert.equal(resolveTinyAsrForLang('en').pack.id, 'en-ru-uk');
  assert.equal(resolveTinyAsrForLang('hi').pack.id, 'hi-mr-ur');
  assert.equal(resolveTinyAsrForLang('es').pack.id, 'en-es-it-pt');
  assert.equal(resolveTinyAsrForLang('zh').pack.id, 'zh');
  assert.equal(resolveTinyAsrForLang('zh').lang, 'zh-Hans');
  assert.equal(resolveTinyAsrForLang('ar').pack.id, 'ar');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dicta-tinyasr-test-'));
  const st = getTinyAsrStatus(tmpDir, 'en-ru-uk', 'hi');
  assert.equal(st.ready, false);
  assert.equal(st.pack.id, 'hi-mr-ur');
  assert.equal(st.resolvedLang, 'hi');
  assert.equal(st.models.length, 37);
  fs.rmSync(tmpDir, { recursive: true, force: true });

  // Verify bundled tinyasr.wasm compiles and exports expected C/Wasm symbols
  const wasmPath = path.join(rootDir, 'src/renderer/vendor/tinyasr/tinyasr.wasm');
  assert.ok(fs.existsSync(wasmPath), 'tinyasr.wasm must exist');
  const wasmMod = await WebAssembly.compile(fs.readFileSync(wasmPath));
  const exports = WebAssembly.Module.exports(wasmMod).map((e) => e.name);
  for (const sym of ['tinyasr_alloc', 'tinyasr_dealloc', 'tinyasr_load', 'tinyasr_set_para', 'tinyasr_session_new', 'tinyasr_session_push', 'tinyasr_session_finish', 'tinyasr_session_free']) {
    assert.ok(exports.includes(sym), `Missing TinyASR Wasm export: ${sym}`);
  }

  const html = fs.readFileSync(path.join(rootDir, 'src/renderer/index.html'), 'utf8');
  assert.ok(html.includes('id="offlineEngineSel"'));
  assert.ok(html.includes('id="tinyasrPackSelect"'));
  assert.ok(html.includes('id="dlTinyAsrBtn"'));

  const mainJs = fs.readFileSync(path.join(rootDir, 'src/main/main.js'), 'utf8');
  assert.ok(mainJs.includes("ipcMain.handle('tinyasr:status'"));
  assert.ok(mainJs.includes("ipcMain.handle('tinyasr:download'"));
  assert.ok(mainJs.includes("ipcMain.handle('tinyasr:loadBuffers'"));
  assert.ok(mainJs.includes('preTranscribedText'));
});
