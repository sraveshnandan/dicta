const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  ipcMain,
  globalShortcut,
  screen,
  nativeImage,
  Notification,
  shell,
  dialog,
  desktopCapturer,
  session
} = require('electron');

// Must run before app.whenReady() so Windows Taskbar & Notification Center show "Dicta" instead of "electron.app.*"
app.setName('Dicta');
if (process.platform === 'win32') {
  app.setAppUserModelId('app.dicta.dictation');
}
const fs = require('fs');
const http = require('http');
const path = require('path');
const { Store } = require('./store');
const {
  transcribeAudio,
  translateAudioToEnglish,
  transcribeLongAudio,
  runCleanupLLM,
  runLocalCleanupLLM,
  listLocalLlmModels,
  deterministicClean,
  isVoiceEditInstruction,
  summarizeNote,
  structureNote,
  verifyApiKey,
  prewarmGroqConnection
} = require('./groq');
const {
  transcribeOffline,
  downloadOfflineModel,
  downloadWhisperCli,
  checkWhisperCli,
  getRecommendedOfflineModels,
  getTinyAsrStatus,
  downloadTinyAsrPack,
  loadTinyAsrBuffers
} = require('./offline');
const { matchVoiceAction, executeVoiceAction } = require('./actions');
const { applySnippets } = require('./snippets');
let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  autoUpdater = null;
}
const {
  writeClipboard,
  readClipboard,
  pasteTextAtCursor,
  pressEnterKey,
  grabSelectedText,
  getPrimarySelection,
  getCapabilities,
  getActiveAppContext,
  inferToneFromApp,
  registerHyprBinds,
  unregisterHyprBinds,
  unregisterHyprBindsSync
} = require('./platform');

// On Linux, XWayland/X11 gives reliable globalShortcut, always-on-top pill positioning, and transparent overlays.
// Disable hardware acceleration on Linux to prevent Chromium GPU process SIGSEGV (exit_code=139) under XWayland.
if (process.platform === 'linux') {
  app.disableHardwareAcceleration();
  if (process.env.DISPLAY && !process.env.VOXA_WAYLAND) {
    app.commandLine.appendSwitch('ozone-platform', 'x11');
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

process.on('uncaughtException', (err) => {
  console.error('[dicta] Uncaught exception:', err);
});
process.on('unhandledRejection', (err) => {
  console.error('[dicta] Unhandled rejection:', err);
});

const isDev = process.env.VOXA_DEV === '1' || process.argv.includes('--dev');
let mainWin = null;
let pillWin = null;
let tray = null;
let quitting = false;
let activeHotkey = null;
let triggerPort = null;
let triggerServer = null;
let lastToggleDispatchAt = 0;
let hyprBindsActive = false;
const store = new Store();

function dispatchToggleRecording() {
  const now = Date.now();
  if (now - lastToggleDispatchAt < 250) return;
  lastToggleDispatchAt = now;
  if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('recording:toggle');
}

function startTriggerServer() {
  return new Promise((resolve) => {
    triggerServer = http.createServer(async (req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end('ok');
      const u = req.url || '/';
      if (u === '/toggle') {
        dispatchToggleRecording();
      } else if (u === '/start') {
        console.log('[dicta] HTTP /start');
        if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('recording:start');
      } else if (u === '/stop') {
        console.log('[dicta] HTTP /stop');
        if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('recording:stop');
      } else if (u === '/paste-last') {
        const last = store.state.hist?.[0];
        if (last?.text) await pasteTextAtCursor(last.text);
      } else if (u === '/notes') {
        showMainWindow();
        if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('nav:view', 'notes');
      } else if (u === '/history') {
        showMainWindow();
        if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('nav:view', 'history');
      }
    });
    triggerServer.listen(0, '127.0.0.1', () => {
      triggerPort = triggerServer.address().port;
      resolve(triggerPort);
    });
    triggerServer.on('error', () => resolve(null));
  });
}

function getIconPath() {
  const pngPath = path.join(__dirname, '../../assets/icon.png');
  return pngPath;
}

function createTrayIcon() {
  // Use SVG/PNG if present, otherwise fallback to a tiny programmatic icon
  try {
    const img = nativeImage.createFromPath(getIconPath());
    if (!img.isEmpty()) return img.resize({ width: 18, height: 18 });
  } catch {}
  return nativeImage.createEmpty();
}

function showMainWindow() {
  if (!mainWin) return;
  if (mainWin.isMinimized()) mainWin.restore();
  mainWin.show();
  mainWin.focus();
}

function buildTrayMenu() {
  const mode = store.state.cfg.mode || 'clean';
  const modes = [
    ['clean', 'Clean'],
    ['raw', 'Raw'],
    ['email', 'Email'],
    ['code', 'Code'],
    ['notes', 'Notes'],
    ['architect', 'Architect'],
    ['custom', 'Custom']
  ];

  return Menu.buildFromTemplate([
    { label: 'Open Dicta', click: showMainWindow },
    {
      label: 'Toggle Recording',
      click: () => {
        if (mainWin && !mainWin.isDestroyed()) {
          mainWin.webContents.send('recording:toggle');
        }
      }
    },
    { type: 'separator' },
    {
      label: 'Style Mode',
      submenu: modes.map(([id, label]) => ({
        label,
        type: 'radio',
        checked: mode === id,
        click: () => {
          const next = store.save({ cfg: { mode: id } });
          if (mainWin && !mainWin.isDestroyed()) {
            mainWin.webContents.send('state:updated', next);
          }
          if (tray) tray.setContextMenu(buildTrayMenu());
        }
      }))
    },
    { type: 'separator' },
    {
      label: 'Quit Dicta',
      click: () => {
        quitting = true;
        app.quit();
      }
    }
  ]);
}

function createMainWindow() {
  const isMac = process.platform === 'darwin';
  const appIconPath = path.join(__dirname, '../../assets/icon.png');
  mainWin = new BrowserWindow({
    width: 1080,
    height: 740,
    minWidth: 360,
    minHeight: 520,
    title: 'Dicta',
    icon: appIconPath,
    backgroundColor: '#141413',
    ...(isMac ? {
      titleBarStyle: 'hiddenInset',
      trafficLightPosition: { x: 16, y: 18 },
      vibrancy: 'sidebar'
    } : {}),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  });

  mainWin.setMenu(null);
  mainWin.loadFile(path.join(__dirname, '../renderer/index.html'));
  mainWin.webContents.on('console-message', (_e, level, message) => {
    if (level >= 2 || String(message).startsWith('[dicta]')) {
      console.log(`[renderer:${level}] ${message}`);
    }
  });

  if (isDev) {
    mainWin.webContents.openDevTools({ mode: 'detach' });
  }

  mainWin.on('close', (e) => {
    if (!quitting) {
      e.preventDefault();
      mainWin.hide();
    }
  });
}

function createPillWindow() {
  const display = screen.getPrimaryDisplay();
  const { x, y, width, height } = display.workArea;
  const pillW = Math.min(440, Math.max(300, width - 24));
  const pillH = 144;

  pillWin = new BrowserWindow({
    width: pillW,
    height: pillH,
    x: Math.round(x + (width - pillW) / 2),
    y: Math.round(y + height - pillH - 16),
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    focusable: false,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  pillWin.setIgnoreMouseEvents(true);
  pillWin.setAlwaysOnTop(true, 'floating');
  pillWin.loadFile(path.join(__dirname, '../renderer/pill.html'));
}

function registerAllHotkeys(shortcuts) {
  globalShortcut.unregisterAll();
  const s = shortcuts || store.state.cfg.shortcuts || {};
  const errors = [];

  const tryReg = (acc, fn) => {
    if (!acc || acc === 'Escape') return;
    try {
      const ok = globalShortcut.register(acc, fn);
      if (!ok) errors.push(`Could not register "${acc}"`);
    } catch (err) {
      errors.push(`${acc}: ${err.message}`);
    }
  };

  tryReg(s.dictate, () => {
    if (hyprBindsActive && store.state.cfg?.holdToTalk) return;
    dispatchToggleRecording();
  });
  tryReg(s.pasteLast, async () => {
    const last = store.state.hist?.[0];
    if (last?.text) await pasteTextAtCursor(last.text);
  });
  tryReg(s.openNotes, () => {
    showMainWindow();
    if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('nav:view', 'notes');
  });
  tryReg(s.showLastChanges, () => {
    showMainWindow();
    if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.send('nav:view', 'history');
  });

  activeHotkey = s.dictate || null;
  if (triggerPort) {
    const base = `http://127.0.0.1:${triggerPort}`;
    const holdToTalk = Boolean(store.state.cfg?.holdToTalk);
    registerHyprBinds([
      {
        acc: s.dictate,
        url: holdToTalk ? `${base}/start` : `${base}/toggle`,
        holdToTalk,
        releaseUrl: `${base}/stop`
      },
      { acc: s.pasteLast, url: `${base}/paste-last` },
      { acc: s.openNotes, url: `${base}/notes` },
      { acc: s.showLastChanges, url: `${base}/history` }
    ]).then((ok) => {
      hyprBindsActive = Boolean(ok);
    }).catch(() => {
      hyprBindsActive = false;
    });
  }
  if (errors.length) {
    return { ok: false, error: errors.join('; ') };
  }
  return { ok: true, accelerator: activeHotkey };
}

function registerGlobalHotkey(accelerator) {
  const next = { ...(store.state.cfg.shortcuts || {}), dictate: accelerator };
  const res = registerAllHotkeys(next);
  if (res.ok) {
    store.save({ cfg: { hotkey: accelerator, shortcuts: next } });
  }
  return res;
}

function applyDictionary(text, dict) {
  let out = text;
  for (const row of dict || []) {
    const from = (row.from || '').trim();
    const to = (row.to || '').trim();
    if (!from || !to) continue;
    const escaped = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), to);
  }
  return out;
}

function extractVoiceCommands(text) {
  let pressEnter = false;
  let out = text.trim();

  if (/\b(press|hit)\s+enter[.!?]*$/i.test(out)) {
    pressEnter = true;
    out = out.replace(/\b(press|hit)\s+enter[.!?]*$/i, '').trim();
  }

  out = out
    .replace(/\bnew\s+paragraph\b[.,]*/gi, ' [[NP]] ')
    .replace(/\bnew\s+line\b[.,]*/gi, ' [[NL]] ')
    .replace(/\s+/g, ' ')
    .trim();

  return { text: out, pressEnter };
}

function restoreTokens(text) {
  return text
    .replace(/\s*\[\[NP\]\]\s*/g, '\n\n')
    .replace(/\s*\[\[NL\]\]\s*/g, '\n')
    .trim();
}

app.on('second-instance', showMainWindow);

app.whenReady().then(async () => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('app.dicta.dictation');
  }
  if (session?.defaultSession?.setDisplayMediaRequestHandler) {
    session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({ types: ['screen'] });
        if (sources && sources[0]) {
          callback({ video: sources[0], audio: 'loopback' });
        } else {
          callback({});
        }
      } catch {
        callback({});
      }
    });
  }
  await startTriggerServer();
  const initialState = store.load();
  if (store.getApiKey()) {
    prewarmGroqConnection();
  }
  createMainWindow();
  createPillWindow();

  tray = new Tray(createTrayIcon());
  tray.setToolTip('Dicta: Voice Dictation');
  tray.setContextMenu(buildTrayMenu());
  tray.on('click', showMainWindow);

  if (initialState.cfg.shortcuts) {
    registerAllHotkeys(initialState.cfg.shortcuts);
  } else if (initialState.cfg.hotkey) {
    registerGlobalHotkey(initialState.cfg.hotkey);
  }

  if (autoUpdater && app.isPackaged) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 8000);
  }

  if (isDev) {
    const fs = require('fs');
    const rendererDir = path.join(__dirname, '../renderer');
    let reloadTimer = null;
    fs.watch(rendererDir, { recursive: true }, () => {
      clearTimeout(reloadTimer);
      reloadTimer = setTimeout(() => {
        if (mainWin && !mainWin.isDestroyed()) mainWin.webContents.reloadIgnoringCache();
        if (pillWin && !pillWin.isDestroyed()) pillWin.webContents.reloadIgnoringCache();
      }, 120);
    });
  }
});

app.on('before-quit', () => {
  quitting = true;
  globalShortcut.unregisterAll();
  unregisterHyprBindsSync();
  if (triggerServer) {
    try { triggerServer.close(); } catch {}
  }
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    quitting = true;
    unregisterHyprBindsSync();
    app.quit();
  });
}

app.on('window-all-closed', () => {
  // Keep running in tray
});

// IPC Handlers
ipcMain.handle('state:load', () => store.getPublicState());

ipcMain.handle('state:save', (_, partial) => {
  const prevHold = Boolean(store.state.cfg?.holdToTalk);
  const next = store.save(partial);
  if (partial?.cfg && typeof partial.cfg.holdToTalk === 'boolean' && partial.cfg.holdToTalk !== prevHold) {
    registerAllHotkeys(next.cfg.shortcuts);
  }
  if (tray) tray.setContextMenu(buildTrayMenu());
  return next;
});

ipcMain.handle('hotkey:set', (_, accelerator) => {
  const res = registerGlobalHotkey(accelerator);
  if (res.ok) {
    store.save({ cfg: { hotkey: accelerator } });
  }
  return res;
});

ipcMain.handle('shortcuts:setAll', (_, shortcuts) => {
  const res = registerAllHotkeys(shortcuts);
  store.save({ cfg: { shortcuts, hotkey: shortcuts.dictate } });
  return res;
});

ipcMain.handle('history:export', async () => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWin, {
    title: 'Export Dictation History',
    defaultPath: `dicta-history-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [
      { name: 'JSON', extensions: ['json'] },
      { name: 'Text', extensions: ['txt'] }
    ]
  });
  if (canceled || !filePath) return { ok: false, canceled: true };
  const hist = store.state.hist || [];
  const content = filePath.endsWith('.txt')
    ? hist.map((h) => `[${new Date(h.ts).toISOString()}] (${h.mode})\n${h.text}\n`).join('\n---\n\n')
    : JSON.stringify(hist, null, 2);
  await fs.promises.writeFile(filePath, content, 'utf8');
  return { ok: true, filePath };
});

ipcMain.handle('paste:text', async (_, text) => {
  return pasteTextAtCursor(text);
});

ipcMain.handle('localLlm:models', async (_, baseUrl) => {
  return listLocalLlmModels(baseUrl || store.state.cfg?.localLlmUrl);
});

ipcMain.handle('dictation:practice', async (_, { rawText, mode }) => {
  const apiKey = store.getApiKey();
  const cfg = store.state.cfg || {};
  const forceLocal = cfg.engineMode === 'local';
  const dictTerms = (store.state.dict || []).map((d) => d.to).filter(Boolean);
  if (!apiKey || forceLocal) {
    if (cfg.localLlmEnabled) {
      try {
        const cleaned = await runLocalCleanupLLM({
          baseUrl: cfg.localLlmUrl,
          model: cfg.localLlmModel,
          text: rawText,
          mode: mode || 'clean',
          dictTerms,
          isCommand: false
        });
        return { ok: true, rawText, cleaned: applyDictionary(cleaned, store.state.dict), offline: true, localLlm: true };
      } catch {}
    }
    const cleaned = applyDictionary(deterministicClean(rawText), store.state.dict);
    return { ok: true, rawText, cleaned, offline: true };
  }
  const cleaned = await runCleanupLLM({
    text: rawText,
    mode: mode || 'clean',
    dictTerms,
    apiKey,
    isCommand: false
  });
  return { ok: true, rawText, cleaned };
});

let activePillSelection = '';
let activePillLiveText = '';
let pillSelectionPromise = null;

async function detectSelectionText() {
  try {
    const primary = await getPrimarySelection();
    if (primary && primary.trim()) return primary.trim().slice(0, 400);
  } catch {}
  try {
    if (store.state.cfg.autoPaste !== false) {
      await new Promise((r) => setTimeout(r, 150));
      const grabbed = await grabSelectedText();
      if (grabbed && grabbed.trim()) return grabbed.trim().slice(0, 400);
    }
  } catch {}
  return '';
}

ipcMain.handle('pill:state', async (_, payload) => {
  if (!pillWin || pillWin.isDestroyed()) return;
  if (!store.state.cfg.showPill || !payload.visible) {
    activePillSelection = '';
    activePillLiveText = '';
    pillSelectionPromise = null;
    pillWin.hide();
    return;
  }

  if (payload.status === 'listening') {
    if (typeof payload.liveText === 'string' && payload.liveText.length > 0) {
      activePillLiveText = payload.liveText;
    }
  } else {
    activePillLiveText = '';
  }

  if (payload.status === 'listening' && !pillSelectionPromise) {
    if (store.state.cfg.contextAware !== false || store.state.cfg.voiceEditSelected !== false) {
      pillSelectionPromise = detectSelectionText()
        .then((sel) => {
          activePillSelection = sel ? sel.replace(/\s+/g, ' ').slice(0, 140) : '';
          if (pillWin && !pillWin.isDestroyed() && pillWin.isVisible() && activePillSelection) {
            pillWin.webContents.send('pill:update', {
              ...payload,
              selectionPreview: activePillSelection
            });
          }
          return activePillSelection;
        })
        .catch(() => {
          activePillSelection = '';
          return '';
        });
    } else {
      pillSelectionPromise = Promise.resolve('');
    }
  } else if (payload.status === 'delivered' || payload.status === 'error') {
    activePillSelection = '';
    pillSelectionPromise = null;
  }

  if (!pillWin.isVisible()) {
    const display = screen.getPrimaryDisplay();
    const { x, y, width, height } = display.workArea;
    const pillW = Math.min(440, Math.max(300, width - 24));
    const pillH = 144;
    pillWin.setBounds({
      width: pillW,
      height: pillH,
      x: Math.round(x + (width - pillW) / 2),
      y: Math.round(y + height - pillH - 16)
    });
    pillWin.showInactive();
  }
  pillWin.webContents.send('pill:update', {
    ...payload,
    selectionPreview: payload.status === 'listening' ? activePillSelection : '',
    liveText: payload.status === 'listening' ? activePillLiveText : ''
  });
});

ipcMain.handle('dictation:prewarm', () => {
  prewarmGroqConnection(store.getApiKey());
  return { ok: true };
});

ipcMain.handle('dictation:previewChunk', async (_, { wavBytes, mimeType }) => {
  const apiKey = store.getApiKey();
  if (!apiKey || !wavBytes || wavBytes.byteLength < 1000) return { ok: false, text: '' };
  const cfg = store.state.cfg || {};
  const pinned = Array.isArray(cfg.pinnedLangs) ? cfg.pinnedLangs : ['en'];
  const effectiveLang = cfg.lang && cfg.lang.trim() ? cfg.lang.trim() : (pinned.length === 1 ? pinned[0] : '');
  const dictTerms = (store.state.dict || []).map((d) => (d.to || '').trim()).filter(Boolean);
  try {
    const text = await transcribeAudio({
      wavBuffer: Buffer.from(wavBytes),
      filename: 'preview.webm',
      mimeType: mimeType || 'audio/webm',
      apiKey,
      language: effectiveLang,
      promptHint: dictTerms.join(', ').slice(0, 300)
    });
    return { ok: true, text: (text || '').trim() };
  } catch (err) {
    return { ok: false, text: '', rateLimited: /\(429\)|rate.?limit/i.test(err?.message || '') };
  }
});

ipcMain.handle('clipboard:write', async (_, text) => {
  await writeClipboard(text);
  return true;
});

ipcMain.handle('platform:info', () => ({
  platform: process.platform,
  isWayland: Boolean(process.env.WAYLAND_DISPLAY),
  hasEnvKey: Boolean(process.env.GROQ_API_KEY),
  activeHotkey
}));

ipcMain.handle('platform:caps', () => getCapabilities());

ipcMain.handle('groq:verify', async (_, key) => {
  const k = (key !== undefined ? key : store.getApiKey());
  return verifyApiKey(k);
});

ipcMain.handle('app:openDataDir', async () => {
  await shell.openPath(app.getPath('userData'));
  return app.getPath('userData');
});

ipcMain.handle('app:quit', () => {
  quitting = true;
  app.quit();
  return true;
});

ipcMain.handle('offline:status', async (_, binPath) => {
  const cli = await checkWhisperCli(binPath || store.state.cfg.whisperCppPath || 'whisper-cli', app.getPath('userData'));
  const modelPath = (store.state.cfg.whisperModelPath || '').trim();
  const modelExists = Boolean(modelPath && fs.existsSync(modelPath));
  const recommendation = getRecommendedOfflineModels();
  return { ...cli, modelPath, modelExists, recommendation };
});

ipcMain.handle('offline:installCli', async () => {
  const destDir = path.join(app.getPath('userData'), 'bin');
  const res = await downloadWhisperCli({
    destDir,
    onProgress: (p) => {
      if (mainWin && !mainWin.isDestroyed()) {
        mainWin.webContents.send('offline:downloadProgress', p);
      }
    }
  });
  const nextState = store.save({ cfg: { whisperCppPath: res.binPath } });
  return { ok: true, binPath: res.binPath, state: nextState };
});

ipcMain.handle('offline:browse', async (_, kind) => {
  const isModel = kind === 'model';
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWin, {
    properties: ['openFile'],
    filters: isModel ? [{ name: 'GGML Model', extensions: ['bin'] }] : []
  });
  if (canceled || !filePaths || !filePaths[0]) return { ok: false };
  return { ok: true, filePath: filePaths[0] };
});

ipcMain.handle('offline:downloadModel', async (_, modelId) => {
  const destDir = path.join(app.getPath('userData'), 'models');
  const res = await downloadOfflineModel({
    modelId: modelId || 'tiny.en',
    destDir,
    onProgress: (p) => {
      if (mainWin && !mainWin.isDestroyed()) {
        mainWin.webContents.send('offline:downloadProgress', p);
      }
    }
  });
  const nextState = store.save({ cfg: { whisperModelPath: res.filePath, offlineFallback: true } });
  return { ok: true, filePath: res.filePath, state: nextState };
});

ipcMain.handle('tinyasr:status', (_, payload) => {
  const packId = (typeof payload === 'string' ? payload : payload?.packId) || store.state.cfg.tinyasrPackId || 'en-ru-uk';
  const desiredLang = typeof payload === 'object' ? (payload?.lang || '') : '';
  return getTinyAsrStatus(app.getPath('userData'), packId, desiredLang);
});

ipcMain.handle('tinyasr:download', async (_, packId) => {
  const id = packId || store.state.cfg.tinyasrPackId || 'en-ru-uk';
  const status = await downloadTinyAsrPack(id, app.getPath('userData'), (p) => {
    if (mainWin && !mainWin.isDestroyed()) {
      mainWin.webContents.send('offline:downloadProgress', p);
    }
  });
  const nextState = store.save({ cfg: { tinyasrPackId: id, offlineEngine: 'tinyasr', offlineFallback: true } });
  return { ok: true, status, state: nextState };
});

ipcMain.handle('tinyasr:loadBuffers', async (_, packId) => {
  const id = packId || store.state.cfg.tinyasrPackId || 'en-ru-uk';
  return loadTinyAsrBuffers(id, app.getPath('userData'));
});

ipcMain.handle('shell:openExternal', async (_, url) => {
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
    await shell.openExternal(url);
    return true;
  }
  return false;
});

ipcMain.handle('notes:summarize', async (_, text) => {
  const summary = await summarizeNote({ text, apiKey: store.getApiKey() });
  return { ok: true, summary };
});

ipcMain.handle('notes:autoStructure', async (_, { text } = {}) => {
  const res = await structureNote({
    text,
    apiKey: store.getApiKey(),
    cfg: store.state.cfg || {}
  });
  return { ok: true, ...res };
});

ipcMain.handle('notes:transcribeFile', async (_, payload = {}) => {
  const state = store.state;
  const apiKey = store.getApiKey();
  const cfg = state.cfg || {};
  let buf = null;
  let filename = payload.filename || 'audio.wav';
  let mimeType = payload.mimeType || 'audio/wav';

  if (payload.pickDialog) {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWin, {
      properties: ['openFile'],
      filters: [{ name: 'Audio / Media', extensions: ['wav', 'mp3', 'm4a', 'webm', 'ogg', 'flac', 'mp4'] }]
    });
    if (canceled || !filePaths || !filePaths[0]) return { ok: false, canceled: true };
    const picked = filePaths[0];
    filename = path.basename(picked);
    const ext = path.extname(picked).toLowerCase();
    const mimeMap = { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.webm': 'audio/webm', '.ogg': 'audio/ogg', '.flac': 'audio/flac', '.mp4': 'video/mp4' };
    mimeType = mimeMap[ext] || 'audio/wav';
    buf = await fs.promises.readFile(picked);
  } else if (payload.bytes) {
    buf = Buffer.from(payload.bytes);
  } else {
    throw new Error('No audio file provided.');
  }

  const pinned = Array.isArray(cfg.pinnedLangs) ? cfg.pinnedLangs : ['en'];
  const effectiveLang = cfg.lang && cfg.lang.trim() ? cfg.lang.trim() : (pinned.length === 1 ? pinned[0] : '');
  const dictTerms = (state.dict || []).map((d) => (d.to || '').trim()).filter(Boolean);
  const text = await transcribeLongAudio({
    wavBuffer: buf,
    filename,
    mimeType,
    apiKey,
    language: effectiveLang,
    promptHint: dictTerms.join(', ').slice(0, 400),
    translateToEnglish: Boolean(cfg.translateToEnglish)
  });

  const nextUse = [...(state.use || []), { t: Date.now(), s: Math.max(1, Math.round(buf.length / 32000)) }];
  const nextState = store.save({ use: nextUse });
  return { ok: true, filename, text, state: nextState };
});

ipcMain.handle('notes:exportMarkdown', async (_, { title, body, createdAt }) => {
  const safeTitle = String(title || 'Dicta Note').trim() || 'Dicta Note';
  const slug = safeTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dicta-note';
  const { canceled, filePath } = await dialog.showSaveDialog(mainWin, {
    title: 'Export Note as Markdown',
    defaultPath: `${slug}.md`,
    filters: [{ name: 'Markdown', extensions: ['md'] }]
  });
  if (canceled || !filePath) return { canceled: true };
  const dateLine = new Date(createdAt || Date.now()).toISOString().slice(0, 16).replace('T', ' ');
  const md = `# ${safeTitle}\n\n*Exported from Dicta · ${dateLine}*\n\n${String(body || '').trim()}\n`;
  await fs.promises.writeFile(filePath, md, 'utf8');
  return { canceled: false, filePath };
});

ipcMain.handle('dict:scanRepoTerms', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWin, {
    title: 'Select Project Folder to Import Technical Terms',
    properties: ['openDirectory']
  });
  if (canceled || !filePaths || !filePaths[0]) return { canceled: true, terms: [] };
  const root = filePaths[0];
  const found = new Set();

  const pkgPath = path.join(root, 'package.json');
  try {
    const pkg = JSON.parse(await fs.promises.readFile(pkgPath, 'utf8'));
    if (pkg.name) found.add(pkg.name);
    for (const depMap of [pkg.dependencies, pkg.devDependencies]) {
      if (!depMap) continue;
      for (const dep of Object.keys(depMap)) {
        const clean = dep.replace(/^@[^/]+\//, '');
        if (clean.length >= 3 && clean.length <= 32) found.add(clean);
      }
    }
  } catch {}

  const dirs = [root, path.join(root, 'src'), path.join(root, 'app')];
  for (const dir of dirs) {
    try {
      const entries = await fs.promises.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist') continue;
        const stem = entry.isFile() ? entry.name.replace(/\.[^.]+$/, '') : entry.name;
        if (/^[A-Za-z][A-Za-z0-9_.-]{2,28}$/.test(stem) && !/^(index|main|app|test|utils|types)$/i.test(stem)) {
          found.add(stem);
        }
      }
    } catch {}
  }

  return { canceled: false, folder: path.basename(root), terms: Array.from(found).slice(0, 60) };
});

function getFailedAudioPaths() {
  const dir = app.getPath('userData');
  return {
    bin: path.join(dir, 'last-failed-audio.bin'),
    meta: path.join(dir, 'last-failed-audio.json')
  };
}

ipcMain.handle('audio:saveFailed', async (_, { wavBytes, filename, mimeType, durationSec }) => {
  try {
    const { bin, meta } = getFailedAudioPaths();
    fs.writeFileSync(bin, Buffer.from(wavBytes));
    fs.writeFileSync(meta, JSON.stringify({ filename, mimeType, durationSec, ts: Date.now() }), 'utf8');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('audio:loadFailed', async () => {
  try {
    const { bin, meta } = getFailedAudioPaths();
    if (!fs.existsSync(bin) || !fs.existsSync(meta)) return null;
    const info = JSON.parse(fs.readFileSync(meta, 'utf8'));
    const buf = fs.readFileSync(bin);
    return { wavBytes: new Uint8Array(buf), ...info };
  } catch {
    return null;
  }
});

ipcMain.handle('audio:clearFailed', async () => {
  try {
    const { bin, meta } = getFailedAudioPaths();
    if (fs.existsSync(bin)) fs.unlinkSync(bin);
    if (fs.existsSync(meta)) fs.unlinkSync(meta);
  } catch {}
  return { ok: true };
});

ipcMain.handle('history:reprocess', async (_, { id, mode }) => {
  const state = store.state;
  const apiKey = store.getApiKey();
  const idx = (state.hist || []).findIndex((h) => h.id === id);
  if (idx < 0) throw new Error('History entry not found.');
  const item = state.hist[idx];
  const raw = item.raw || item.text || '';
  const dictTerms = (state.dict || []).map((d) => (d.to || '').trim()).filter(Boolean);
  const nextText = mode === 'raw'
    ? raw
    : await runCleanupLLM({
        text: raw,
        mode: mode || 'clean',
        customPrompt: state.cfg.customPrompt,
        dictTerms,
        apiKey,
        isCommand: false,
        pinnedLangs: state.cfg.pinnedLangs,
        codeSwitchPreserve: state.cfg.codeSwitchPreserve !== false,
        styleMemory: state.cfg.adaptiveStyle !== false ? (state.styleMemory || []) : []
      });
  const updated = {
    ...item,
    mode: mode || 'clean',
    text: nextText,
    words: nextText.split(/\s+/).filter(Boolean).length
  };
  const nextHist = [...state.hist];
  nextHist[idx] = updated;
  const savePatch = { hist: nextHist };
  if (state.cfg.adaptiveStyle !== false && mode && mode !== item.mode && mode !== 'raw') {
    const rule = `Prefer ${mode} formatting${item.appName ? ` in ${item.appName}` : ''}`;
    const existing = (state.styleMemory || []).filter((s) => (s.rule || s) !== rule);
    savePatch.styleMemory = [{ rule, ts: Date.now() }, ...existing].slice(0, 20);
  }
  const nextState = store.save(savePatch);
  return { ok: true, entry: updated, state: nextState };
});

ipcMain.handle('backup:export', async () => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWin, {
    defaultPath: `dicta-backup-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON Backup', extensions: ['json'] }]
  });
  if (canceled || !filePath) return { ok: false };
  const safeCfg = { ...store.state.cfg };
  delete safeCfg.groqKey;
  delete safeCfg.groqKeyEnc;
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    cfg: safeCfg,
    dict: store.state.dict || [],
    snips: store.state.snips || [],
    customModes: store.state.customModes || [],
    voiceActions: store.state.voiceActions || [],
    styleMemory: store.state.styleMemory || []
  };
  await fs.promises.writeFile(filePath, JSON.stringify(payload, null, 2), 'utf8');
  return { ok: true, filePath };
});

ipcMain.handle('backup:import', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWin, {
    properties: ['openFile'],
    filters: [{ name: 'JSON Backup', extensions: ['json'] }]
  });
  if (canceled || !filePaths || !filePaths[0]) return { ok: false };
  const raw = await fs.promises.readFile(filePaths[0], 'utf8');
  const parsed = JSON.parse(raw);
  const partial = {};
  if (parsed.cfg && typeof parsed.cfg === 'object') {
    const safeCfg = { ...parsed.cfg };
    delete safeCfg.groqKey;
    delete safeCfg.groqKeyEnc;
    partial.cfg = safeCfg;
  }
  if (Array.isArray(parsed.dict)) partial.dict = parsed.dict;
  if (Array.isArray(parsed.snips)) partial.snips = parsed.snips;
  if (Array.isArray(parsed.customModes)) partial.customModes = parsed.customModes;
  if (Array.isArray(parsed.voiceActions)) partial.voiceActions = parsed.voiceActions;
  if (Array.isArray(parsed.styleMemory)) partial.styleMemory = parsed.styleMemory;
  const nextState = store.save(partial);
  return { ok: true, state: nextState };
});

function sendUpdaterStatus(payload) {
  if (mainWin && !mainWin.isDestroyed()) {
    mainWin.webContents.send('updater:status', payload);
  }
}

if (autoUpdater) {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => sendUpdaterStatus({ state: 'checking' }));
  autoUpdater.on('update-available', (info) => sendUpdaterStatus({ state: 'available', version: info?.version || '' }));
  autoUpdater.on('update-not-available', (info) => sendUpdaterStatus({ state: 'up-to-date', version: info?.version || '' }));
  autoUpdater.on('download-progress', (p) => sendUpdaterStatus({ state: 'downloading', percent: Math.round(p?.percent || 0) }));
  autoUpdater.on('update-downloaded', (info) => sendUpdaterStatus({ state: 'downloaded', version: info?.version || '' }));
  autoUpdater.on('error', (err) => sendUpdaterStatus({ state: 'error', message: err?.message || 'Update check failed' }));
}

ipcMain.handle('updater:check', async () => {
  if (!autoUpdater || !app.isPackaged) {
    return { ok: false, dev: !app.isPackaged, message: app.isPackaged ? 'Updater unavailable' : 'Updates are checked in packaged builds.' };
  }
  try {
    const res = await autoUpdater.checkForUpdates();
    return { ok: true, version: res?.updateInfo?.version || '' };
  } catch (err) {
    return { ok: false, message: err.message };
  }
});

ipcMain.handle('updater:download', async () => {
  if (!autoUpdater || !app.isPackaged) return { ok: false };
  await autoUpdater.downloadUpdate();
  return { ok: true };
});

ipcMain.handle('updater:install', () => {
  if (autoUpdater && app.isPackaged) {
    quitting = true;
    autoUpdater.quitAndInstall();
  }
});

ipcMain.handle('dictation:process', async (_, { wavBytes, filename, mimeType, durationSec, preTranscribedText, skipPaste }) => {
  const t0 = Date.now();
  const hasPreText = typeof preTranscribedText === 'string' && preTranscribedText.trim().length > 0;
  if (!hasPreText && (!wavBytes || wavBytes.byteLength < 1000)) {
    return { empty: true, reason: `Audio too small (${wavBytes ? wavBytes.byteLength : 0} bytes)`, text: '', timings: { whisperMs: 0, llmMs: 0, pasteMs: 0, totalMs: 0 } };
  }
  const state = store.state;
  const cfg = state.cfg;
  const apiKey = store.getApiKey();
  const dictTerms = (state.dict || []).map(d => (d.to || '').trim()).filter(Boolean);

  const pinned = Array.isArray(cfg.pinnedLangs) ? cfg.pinnedLangs : [];
  const effectiveLang = cfg.lang && cfg.lang.trim()
    ? cfg.lang.trim()
    : (pinned.length === 1 ? pinned[0] : '');

  const LANG_NAMES = {
    en: 'English', bn: 'Bengali', es: 'Spanish', fr: 'French', de: 'German', pt: 'Portuguese',
    hi: 'Hindi', ar: 'Arabic', zh: 'Chinese', ja: 'Japanese', ko: 'Korean', th: 'Thai'
  };
  const langHint = pinned.length > 1
    ? `Languages: ${pinned.map((c) => LANG_NAMES[c] || c).join(', ')}.`
    : '';
  const promptHint = [langHint, dictTerms.join(', ')].filter(Boolean).join(' ').slice(0, 400);

  // Detect active app context & primary screen selection in parallel with Whisper
  const activeAppPromise = cfg.autoTone !== false ? getActiveAppContext() : Promise.resolve({ appName: '', title: '' });
  const surroundingPromise = cfg.contextAware !== false ? getPrimarySelection() : Promise.resolve('');

  // 1. Transcribe (or Translate to English) with Groq Whisper (auto-chunks >20MB WAV) + Offline Fallback
  let rawTranscript = '';
  let usedOffline = false;
  let usedEngine = 'groq';
  let whisperWarning = null;
  const wavBuf = wavBytes ? Buffer.from(wavBytes) : null;
  const forceLocal = cfg.engineMode === 'local';
  const forceGroq = cfg.engineMode === 'groq';
  try {
    if (hasPreText) {
      usedOffline = true;
      usedEngine = 'tinyasr';
      rawTranscript = preTranscribedText.trim();
    } else if (forceLocal || (!apiKey && cfg.offlineFallback)) {
      usedOffline = true;
      usedEngine = 'whisper';
      rawTranscript = await transcribeOffline({
        wavBuffer: wavBuf,
        whisperCppPath: cfg.whisperCppPath,
        whisperModelPath: cfg.whisperModelPath,
        language: effectiveLang
      });
    } else {
      rawTranscript = await transcribeLongAudio({
        wavBuffer: wavBuf,
        filename: filename || 'audio.webm',
        mimeType: mimeType || 'audio/webm',
        apiKey,
        language: effectiveLang,
        promptHint,
        translateToEnglish: Boolean(cfg.translateToEnglish)
      });
    }
  } catch (err) {
    if (/invalid_media_file/i.test(err.message)) {
      return { empty: true, reason: `Groq rejected media (${wavBytes.byteLength} bytes)`, text: '', timings: { whisperMs: Date.now() - t0, llmMs: 0, pasteMs: 0, totalMs: Date.now() - t0 } };
    }
    if (!forceGroq && cfg.offlineFallback) {
      try {
        usedOffline = true;
        usedEngine = 'whisper';
        whisperWarning = `Used offline fallback after Groq error: ${err.message}`;
        rawTranscript = await transcribeOffline({
          wavBuffer: wavBuf,
          whisperCppPath: cfg.whisperCppPath,
          whisperModelPath: cfg.whisperModelPath,
          language: effectiveLang
        });
      } catch (offlineErr) {
        throw new Error(`${err.message} (Offline fallback also failed: ${offlineErr.message})`);
      }
    } else {
      throw err;
    }
  }
  const whisperMs = Date.now() - t0;
  const [appCtx, primarySel] = await Promise.all([activeAppPromise, surroundingPromise]);
  const surroundingText = (primarySel && primarySel.trim()) ? primarySel : activePillSelection;
  const appHay = `${appCtx.appName || ''} ${appCtx.title || ''}`.toLowerCase();
  const matchedCustom = (state.customModes || []).find((m) => {
    if (cfg.activeCustomModeId && m.id === cfg.activeCustomModeId && cfg.mode === 'custom') return true;
    if (!m.appMatch) return false;
    return appHay.includes(m.appMatch.toLowerCase());
  });
  const inferredMode = matchedCustom
    ? 'custom'
    : ((cfg.autoTone !== false && cfg.mode === 'clean' && inferToneFromApp(appCtx)) || cfg.mode);
  const effectiveCustomPrompt = matchedCustom ? matchedCustom.prompt : cfg.customPrompt;

  if (!rawTranscript) {
    console.log(`[dicta] dictation:process empty (${wavBytes?.byteLength || 0} bytes)`);
    return { empty: true, reason: `Groq returned empty transcript (${wavBytes.byteLength} bytes)`, text: '', timings: { whisperMs, llmMs: 0, pasteMs: 0, totalMs: Date.now() - t0 } };
  }

  // 2. Check Command Mode ("Hey Dicta, ...")
  const wake = (cfg.wakeWord || 'Dicta').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const wakeRe = new RegExp(`^(?:hey|ok|okay)[,]?\\s+${wake}[,.!?]?\\s+([\\s\\S]+)$`, 'i');
  const wakeMatch = rawTranscript.match(wakeRe);

  let finalText = '';
  let isCommand = false;
  let isVoiceEdit = false;
  let isVoiceAction = false;
  let matchedActionName = '';
  let pressEnter = false;
  let cleanupWarning = whisperWarning;
  const tLlm = Date.now();
  const actionMatch = !wakeMatch ? matchVoiceAction(rawTranscript, state.voiceActions) : null;

  if (wakeMatch && !usedOffline && apiKey) {
    isCommand = true;
    const instruction = wakeMatch[1].trim();
    const selectedText = cfg.autoPaste ? await grabSelectedText() : '';
    try {
      finalText = await runCleanupLLM({
        text: instruction,
        apiKey,
        selectedText,
        isCommand: true
      });
    } catch (err) {
      cleanupWarning = err.message;
      finalText = instruction;
    }
  } else if (wakeMatch && usedOffline && cfg.localLlmEnabled) {
    isCommand = true;
    const instruction = wakeMatch[1].trim();
    const selectedText = cfg.autoPaste ? await grabSelectedText() : '';
    try {
      finalText = await runLocalCleanupLLM({
        baseUrl: cfg.localLlmUrl,
        model: cfg.localLlmModel,
        text: instruction,
        selectedText,
        isCommand: true
      });
    } catch (err) {
      cleanupWarning = err.message;
      finalText = instruction;
    }
  } else if (!usedOffline && apiKey && cfg.voiceEditSelected !== false && surroundingText && surroundingText.trim() && isVoiceEditInstruction(rawTranscript)) {
    isVoiceEdit = true;
    try {
      finalText = await runCleanupLLM({
        text: rawTranscript.trim(),
        apiKey,
        selectedText: surroundingText.trim(),
        isCommand: true
      });
    } catch (err) {
      cleanupWarning = err.message;
      finalText = rawTranscript.trim();
    }
  } else if (actionMatch) {
    isVoiceAction = true;
    matchedActionName = actionMatch.action.trigger;
    const needsClipForSnip = (state.snips || []).some((s) => /\{\{\s*clipboard\s*\}\}/i.test(s?.text || ''));
    const snipClip = needsClipForSnip ? await readClipboard().catch(() => '') : '';
    let actionText = applyDictionary(actionMatch.payloadText, state.dict);
    actionText = applySnippets(actionText, state.snips, { appName: appCtx.appName, clipboard: snipClip });
    if (!usedOffline && cfg.aiClean && actionText) {
      try {
        actionText = await runCleanupLLM({
          text: actionText,
          mode: 'clean',
          dictTerms,
          apiKey,
          isCommand: false,
          appContext: appCtx,
          pinnedLangs: cfg.pinnedLangs,
          codeSwitchPreserve: cfg.codeSwitchPreserve !== false,
          styleMemory: cfg.adaptiveStyle !== false ? (state.styleMemory || []) : []
        });
      } catch (err) {
        cleanupWarning = err.message;
      }
    }
    finalText = actionText;
    try {
      await executeVoiceAction(actionMatch.action, {
        text: finalText,
        raw: rawTranscript,
        appName: appCtx.appName || '',
        ts: Date.now()
      });
    } catch (err) {
      cleanupWarning = `Voice Action (${matchedActionName}) failed: ${err.message}`;
    }
  } else {
    const needsClipForSnip = (state.snips || []).some((s) => /\{\{\s*clipboard\s*\}\}/i.test(s?.text || ''));
    const snipClip = needsClipForSnip ? await readClipboard().catch(() => '') : '';
    const cmd = extractVoiceCommands(rawTranscript);
    pressEnter = cmd.pressEnter;
    let working = applyDictionary(cmd.text, state.dict);
    working = applySnippets(working, state.snips, { appName: appCtx.appName, clipboard: snipClip });

    const wordCount = working.split(/\s+/).filter(Boolean).length;
    const needsAI =
      !usedOffline &&
      cfg.aiClean &&
      inferredMode !== 'raw' &&
      (inferredMode !== 'clean' || wordCount >= 10 || /\b(um|uh|actually|wait|sorry|like)\b/i.test(working));

    if (needsAI && working) {
      try {
        working = await runCleanupLLM({
          text: working,
          mode: inferredMode,
          customPrompt: effectiveCustomPrompt,
          dictTerms,
          apiKey,
          isCommand: false,
          appContext: appCtx,
          surroundingText,
          pinnedLangs: cfg.pinnedLangs,
          codeSwitchPreserve: cfg.codeSwitchPreserve !== false,
          styleMemory: cfg.adaptiveStyle !== false ? (state.styleMemory || []) : [],
          cleanupIntensity: cfg.cleanupIntensity || 'balanced'
        });
        working = applyDictionary(working, state.dict);
      } catch (err) {
        cleanupWarning = err.message;
      }
    } else if (usedOffline && cfg.aiClean !== false && inferredMode !== 'raw' && working) {
      if (cfg.localLlmEnabled) {
        try {
          working = await runLocalCleanupLLM({
            baseUrl: cfg.localLlmUrl,
            model: cfg.localLlmModel,
            text: working,
            mode: inferredMode,
            customPrompt: effectiveCustomPrompt,
            dictTerms,
            isCommand: false,
            appContext: appCtx,
            surroundingText,
            pinnedLangs: cfg.pinnedLangs,
            codeSwitchPreserve: cfg.codeSwitchPreserve !== false,
            styleMemory: cfg.adaptiveStyle !== false ? (state.styleMemory || []) : [],
            cleanupIntensity: cfg.cleanupIntensity || 'balanced'
          });
          working = applyDictionary(working, state.dict);
        } catch (err) {
          cleanupWarning = `Local LLM fallback: ${err.message}`;
          working = applyDictionary(deterministicClean(working), state.dict);
        }
      } else {
        working = deterministicClean(working);
        working = applyDictionary(working, state.dict);
      }
    }

    finalText = restoreTokens(working);
  }
  const llmMs = Date.now() - tLlm;

  // 3. Save history (skipped in Incognito Mode) + 24h Groq usage
  const words = finalText.split(/\s+/).filter(Boolean).length;
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ts: Date.now(),
    mode: isCommand ? 'command' : (isVoiceEdit ? 'voice-edit' : (isVoiceAction ? 'action' : inferredMode)),
    appName: appCtx.appName || '',
    raw: rawTranscript,
    text: finalText,
    durationSec: Number(durationSec || 0),
    words,
    engine: usedEngine,
    incognito: Boolean(cfg.incognitoMode)
  };

  const nextUse = [...(state.use || []), { t: Date.now(), s: Math.max(1, Math.round(durationSec || 1)) }];
  const savePatch = { use: nextUse };
  if (!cfg.incognitoMode) {
    savePatch.hist = [entry, ...(state.hist || [])].slice(0, 500);
  }
  const nextState = store.save(savePatch);

  // 4. Copy / Auto-Paste (+ optional Restore Previous Clipboard)
  const tPaste = Date.now();
  let pasteResult = { pasted: false, method: isVoiceAction ? 'voice-action' : (skipPaste ? 'note-only' : 'none') };
  if (finalText && !isVoiceAction && !skipPaste) {
    if (cfg.autoPaste) {
      const shouldRestore = cfg.restoreClipboard !== false;
      const prevClip = shouldRestore ? await readClipboard() : '';
      pasteResult = await pasteTextAtCursor(finalText, appCtx);
      if (pressEnter && pasteResult.pasted) {
        await pressEnterKey();
      }
      if (shouldRestore && pasteResult.pasted && prevClip && prevClip !== finalText) {
        setTimeout(() => {
          writeClipboard(prevClip).catch(() => {});
        }, 450);
      }
    } else {
      await writeClipboard(finalText);
      pasteResult = { pasted: false, method: 'clipboard-only' };
    }
  }
  const pasteMs = Date.now() - tPaste;
  const timings = { whisperMs, llmMs, pasteMs, totalMs: Date.now() - t0 };

  if (cfg.notify && !cfg.incognitoMode && Notification.isSupported()) {
    new Notification({
      title: 'Dicta',
      icon: path.join(__dirname, '../../assets/icon.png'),
      body: finalText.slice(0, 120) + (finalText.length > 120 ? '…' : ''),
      silent: true
    }).show();
  }

  console.log(`[dicta] dictation:process saved=${!cfg.incognitoMode} pasted=${pasteResult.pasted} method=${pasteResult.method} words=${words}`);
  return {
    empty: false,
    entry,
    pasteResult,
    timings,
    usedEngine,
    cleanupWarning,
    state: nextState
  };
});
