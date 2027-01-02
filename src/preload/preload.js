const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('voxa', {
  loadState: () => ipcRenderer.invoke('state:load'),
  saveState: (partial) => ipcRenderer.invoke('state:save', partial),
  setHotkey: (accelerator) => ipcRenderer.invoke('hotkey:set', accelerator),
  setAllShortcuts: (shortcuts) => ipcRenderer.invoke('shortcuts:setAll', shortcuts),
  setPillState: (payload) => ipcRenderer.invoke('pill:state', payload),
  writeClipboard: (text) => ipcRenderer.invoke('clipboard:write', text),
  pasteText: (text) => ipcRenderer.invoke('paste:text', text),
  exportHistory: () => ipcRenderer.invoke('history:export'),
  practiceCleanup: (payload) => ipcRenderer.invoke('dictation:practice', payload),
  getPlatformInfo: () => ipcRenderer.invoke('platform:info'),
  getPlatformCaps: () => ipcRenderer.invoke('platform:caps'),
  verifyGroqKey: (key) => ipcRenderer.invoke('groq:verify', key),
  openDataDir: () => ipcRenderer.invoke('app:openDataDir'),
  quitApp: () => ipcRenderer.invoke('app:quit'),
  getOfflineStatus: (binPath) => ipcRenderer.invoke('offline:status', binPath),
  browseOfflineFile: (kind) => ipcRenderer.invoke('offline:browse', kind),
  downloadOfflineModel: (modelId) => ipcRenderer.invoke('offline:downloadModel', modelId),
  installOfflineCli: () => ipcRenderer.invoke('offline:installCli'),
  getTinyAsrStatus: (packOrOpts) => ipcRenderer.invoke('tinyasr:status', packOrOpts),
  downloadTinyAsrPack: (packId) => ipcRenderer.invoke('tinyasr:download', packId),
  loadTinyAsrBuffers: (packId) => ipcRenderer.invoke('tinyasr:loadBuffers', packId),
  onOfflineDownloadProgress: (cb) => {
    const handler = (_, p) => cb(p);
    ipcRenderer.on('offline:downloadProgress', handler);
    return () => ipcRenderer.removeListener('offline:downloadProgress', handler);
  },
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  processDictation: (payload) => ipcRenderer.invoke('dictation:process', payload),
  prewarm: () => ipcRenderer.invoke('dictation:prewarm'),
  previewDictationChunk: (payload) => ipcRenderer.invoke('dictation:previewChunk', payload),
  summarizeNote: (text) => ipcRenderer.invoke('notes:summarize', text),
  autoStructureNote: (text) => ipcRenderer.invoke('notes:autoStructure', { text }),
  transcribeAudioFile: (payload) => ipcRenderer.invoke('notes:transcribeFile', payload),
  exportNoteMarkdown: (payload) => ipcRenderer.invoke('notes:exportMarkdown', payload),
  scanRepoTerms: () => ipcRenderer.invoke('dict:scanRepoTerms'),
  saveFailedAudio: (payload) => ipcRenderer.invoke('audio:saveFailed', payload),
  loadFailedAudio: () => ipcRenderer.invoke('audio:loadFailed'),
  clearFailedAudio: () => ipcRenderer.invoke('audio:clearFailed'),
  reprocessHistory: (payload) => ipcRenderer.invoke('history:reprocess', payload),
  listLocalLlmModels: (baseUrl) => ipcRenderer.invoke('localLlm:models', baseUrl),
  exportBackup: () => ipcRenderer.invoke('backup:export'),
  importBackup: () => ipcRenderer.invoke('backup:import'),
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  installUpdate: () => ipcRenderer.invoke('updater:install'),
  onNavView: (cb) => {
    const handler = (_, view) => cb(view);
    ipcRenderer.on('nav:view', handler);
    return () => ipcRenderer.removeListener('nav:view', handler);
  },
  onToggleRecording: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('recording:toggle', handler);
    return () => ipcRenderer.removeListener('recording:toggle', handler);
  },
  onStartRecording: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('recording:start', handler);
    return () => ipcRenderer.removeListener('recording:start', handler);
  },
  onStopRecording: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('recording:stop', handler);
    return () => ipcRenderer.removeListener('recording:stop', handler);
  },
  onUpdaterStatus: (cb) => {
    const handler = (_, payload) => cb(payload);
    ipcRenderer.on('updater:status', handler);
    return () => ipcRenderer.removeListener('updater:status', handler);
  },
  onStateUpdated: (cb) => {
    const handler = (_, state) => cb(state);
    ipcRenderer.on('state:updated', handler);
    return () => ipcRenderer.removeListener('state:updated', handler);
  },
  onPillUpdate: (cb) => {
    const handler = (_, payload) => cb(payload);
    ipcRenderer.on('pill:update', handler);
    return () => ipcRenderer.removeListener('pill:update', handler);
  }
});
