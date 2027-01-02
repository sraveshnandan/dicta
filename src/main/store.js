const { app, safeStorage } = require('electron');
const fs = require('fs');
const path = require('path');

const DEFAULT_SHORTCUTS = {
  dictate: 'CommandOrControl+Shift+Space',
  pasteLast: 'Shift+Alt+Z',
  openNotes: 'CommandOrControl+Shift+N',
  showLastChanges: 'CommandOrControl+Shift+D',
  commandMode: 'CommandOrControl+Shift+A',
  cancel: 'Escape'
};

const DEFAULT_STATE = {
  cfg: {
    userName: '',
    groqKey: '',
    lang: '',
    pinnedLangs: ['en'],
    englishBoost: true,
    mode: 'clean',
    customPrompt: '',
    wakeWord: 'Dicta',
    hotkey: 'CommandOrControl+Shift+Space',
    shortcuts: { ...DEFAULT_SHORTCUTS },
    micId: 'default',
    autoPaste: true,
    restoreClipboard: true,
    autoStopSilence: false,
    aiClean: true,
    cleanupIntensity: 'balanced',
    notify: true,
    showPill: true,
    warmMic: false,
    whisperMode: false,
    autoTone: true,
    contextAware: true,
    voiceEditSelected: true,
    livePreview: true,
    incognitoMode: false,
    translateToEnglish: false,
    codeSwitchPreserve: true,
    adaptiveStyle: true,
    holdToTalk: false,
    offlineFallback: false,
    engineMode: 'auto',
    offlineEngine: 'tinyasr',
    tinyasrPackId: 'en-ru-uk',
    localLlmEnabled: false,
    localLlmUrl: 'http://127.0.0.1:11434',
    localLlmModel: 'qwen2.5:3b',
    whisperCppPath: 'whisper-cli',
    whisperModelPath: '',
    activeCustomModeId: '',
    theme: 'system',
    onboarded: false
  },
  hist: [],
  notes: [],
  dict: [],
  snips: [],
  customModes: [],
  voiceActions: [],
  styleMemory: [],
  use: []
};

class Store {
  constructor() {
    this.filePath = path.join(app.getPath('userData'), 'voxa-data.json');
    this.state = structuredClone(DEFAULT_STATE);
  }

  load() {
    try {
      // Migrate from legacy ~/.config/voxa/voxa-data.json if needed
      if (!fs.existsSync(this.filePath)) {
        const legacyPath = path.join(path.dirname(app.getPath('userData')), 'voxa', 'voxa-data.json');
        if (fs.existsSync(legacyPath)) {
          fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
          fs.copyFileSync(legacyPath, this.filePath);
        } else {
          return this.getPublicState();
        }
      }
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      const parsedCfg = parsed.cfg || {};

      this.state = {
        cfg: {
          ...DEFAULT_STATE.cfg,
          ...parsedCfg,
          shortcuts: {
            ...DEFAULT_SHORTCUTS,
            ...(parsedCfg.shortcuts || {}),
            ...(parsedCfg.hotkey ? { dictate: parsedCfg.hotkey } : {})
          },
          pinnedLangs: Array.isArray(parsedCfg.pinnedLangs) && parsedCfg.pinnedLangs.length
            ? parsedCfg.pinnedLangs.slice(0, 3)
            : ['en']
        },
        hist: Array.isArray(parsed.hist) ? parsed.hist.slice(0, 500) : [],
        notes: Array.isArray(parsed.notes) ? parsed.notes.slice(0, 200) : [],
        dict: Array.isArray(parsed.dict) ? parsed.dict : [],
        snips: Array.isArray(parsed.snips) ? parsed.snips : [],
        customModes: Array.isArray(parsed.customModes) ? parsed.customModes : [],
        voiceActions: Array.isArray(parsed.voiceActions) ? parsed.voiceActions : [],
        styleMemory: Array.isArray(parsed.styleMemory) ? parsed.styleMemory.slice(0, 20) : [],
        use: Array.isArray(parsed.use) ? parsed.use : []
      };

      if (parsedCfg.groqKeyEnc && safeStorage.isEncryptionAvailable()) {
        try {
          const buf = Buffer.from(parsedCfg.groqKeyEnc, 'base64');
          this.state.cfg.groqKey = safeStorage.decryptString(buf);
        } catch {
          this.state.cfg.groqKey = '';
        }
      }
      delete this.state.cfg.groqKeyEnc;
    } catch (err) {
      console.error('Failed to load store:', err);
    }
    return this.getPublicState();
  }

  save(partial) {
    if (partial) {
      if (partial.cfg) {
        const nextShortcuts = partial.cfg.shortcuts
          ? { ...this.state.cfg.shortcuts, ...partial.cfg.shortcuts }
          : { ...this.state.cfg.shortcuts };
        if (partial.cfg.hotkey) nextShortcuts.dictate = partial.cfg.hotkey;
        this.state.cfg = {
          ...this.state.cfg,
          ...partial.cfg,
          shortcuts: nextShortcuts,
          hotkey: nextShortcuts.dictate
        };
      }
      if (Array.isArray(partial.hist)) this.state.hist = partial.hist.slice(0, 500);
      if (Array.isArray(partial.notes)) this.state.notes = partial.notes.slice(0, 200);
      if (Array.isArray(partial.dict)) this.state.dict = partial.dict;
      if (Array.isArray(partial.snips)) this.state.snips = partial.snips;
      if (Array.isArray(partial.customModes)) this.state.customModes = partial.customModes;
      if (Array.isArray(partial.voiceActions)) this.state.voiceActions = partial.voiceActions;
      if (Array.isArray(partial.styleMemory)) this.state.styleMemory = partial.styleMemory.slice(0, 20);
      if (Array.isArray(partial.use)) this.state.use = partial.use;
    }

    const toWrite = structuredClone(this.state);
    if (toWrite.cfg.groqKey && safeStorage.isEncryptionAvailable()) {
      try {
        const enc = safeStorage.encryptString(toWrite.cfg.groqKey);
        toWrite.cfg.groqKeyEnc = enc.toString('base64');
        toWrite.cfg.groqKey = '';
      } catch {
        // Fallback if encryption unavailable
      }
    }

    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(toWrite, null, 2), 'utf8');
    return this.getPublicState();
  }

  getPublicState() {
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    this.state.use = this.state.use.filter((u) => u && u.t > cutoff);
    return structuredClone(this.state);
  }

  getApiKey() {
    return (this.state.cfg.groqKey || process.env.GROQ_API_KEY || '').trim();
  }
}

module.exports = { Store, DEFAULT_SHORTCUTS };
