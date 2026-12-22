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
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  processDictation: (payload) => ipcRenderer.invoke('dictation:process', payload),
  summarizeNote: (text) => ipcRenderer.invoke('notes:summarize', text),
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
