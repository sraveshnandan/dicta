#!/usr/bin/env node
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

function resolveDataFile(explicitPath) {
  if (explicitPath && fs.existsSync(explicitPath)) return explicitPath;
  if (process.env.DICTA_DATA_FILE && fs.existsSync(process.env.DICTA_DATA_FILE)) {
    return process.env.DICTA_DATA_FILE;
  }
  const home = os.homedir();
  const candidates = [];
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(home, 'AppData', 'Roaming');
    candidates.push(path.join(appData, 'Dicta', 'voxa-data.json'));
    candidates.push(path.join(appData, 'voxa', 'voxa-data.json'));
  } else if (process.platform === 'darwin') {
    candidates.push(path.join(home, 'Library', 'Application Support', 'Dicta', 'voxa-data.json'));
    candidates.push(path.join(home, 'Library', 'Application Support', 'voxa', 'voxa-data.json'));
  } else {
    const xdg = process.env.XDG_CONFIG_HOME || path.join(home, '.config');
    candidates.push(path.join(xdg, 'Dicta', 'voxa-data.json'));
    candidates.push(path.join(xdg, 'dicta', 'voxa-data.json'));
    candidates.push(path.join(xdg, 'voxa', 'voxa-data.json'));
  }
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

function loadDictaStore(explicitPath) {
  const filePath = resolveDataFile(explicitPath);
  if (!filePath || !fs.existsSync(filePath)) {
    return { cfg: {}, hist: [], notes: [], dict: [], snips: [], customModes: [], voiceActions: [], styleMemory: [] };
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return { cfg: {}, hist: [], notes: [], dict: [], snips: [], customModes: [], voiceActions: [], styleMemory: [] };
  }
}

const TOOLS = [
  {
    name: 'dicta_get_recent_dictations',
    description: 'Read recent cleaned voice dictations from Dicta (excludes incognito entries). Useful for pulling spoken prompts or context into coding agents.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Max entries to return (default 10, max 50).' },
        mode: { type: 'string', description: 'Optional filter by mode (e.g. architect, code, clean, email, notes).' }
      }
    }
  },
  {
    name: 'dicta_list_notes',
    description: 'List saved Voice Notes and Meeting Transcripts/Summaries from Dicta.',
    inputSchema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Max notes to return (default 10, max 50).' },
        query: { type: 'string', description: 'Optional substring filter on note title or body.' }
      }
    }
  },
  {
    name: 'dicta_search_history',
    description: 'Search Dicta dictation history by text, app name, or mode.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query string.' },
        limit: { type: 'number', description: 'Max results (default 15).' }
      },
      required: ['query']
    }
  },
  {
    name: 'dicta_get_style_profile',
    description: 'Inspect Dicta active mode, custom modes, voice actions, and learned style memory rules.',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  }
];

function callTool(name, args = {}, dataPath) {
  const store = loadDictaStore(dataPath);
  const hist = (Array.isArray(store.hist) ? store.hist : []).filter((h) => h && !h.incognito);
  const notes = Array.isArray(store.notes) ? store.notes : [];

  if (name === 'dicta_get_recent_dictations') {
    const limit = Math.min(50, Math.max(1, Number(args.limit) || 10));
    const modeFilter = (args.mode || '').trim().toLowerCase();
    const filtered = modeFilter
      ? hist.filter((h) => (h.mode || '').toLowerCase() === modeFilter)
      : hist;
    return filtered.slice(0, limit).map((h) => ({
      id: h.id,
      ts: h.ts,
      isoTime: h.ts ? new Date(h.ts).toISOString() : '',
      mode: h.mode || 'clean',
      appName: h.appName || '',
      words: h.words || 0,
      text: h.text || ''
    }));
  }

  if (name === 'dicta_list_notes') {
    const limit = Math.min(50, Math.max(1, Number(args.limit) || 10));
    const q = (args.query || '').trim().toLowerCase();
    const filtered = q
      ? notes.filter((n) => `${n.title || ''} ${n.body || ''}`.toLowerCase().includes(q))
      : notes;
    return filtered.slice(0, limit).map((n) => ({
      id: n.id,
      ts: n.ts,
      title: n.title || 'Untitled Note',
      body: n.body || ''
    }));
  }

  if (name === 'dicta_search_history') {
    const q = (args.query || '').trim().toLowerCase();
    const limit = Math.min(50, Math.max(1, Number(args.limit) || 15));
    const matches = q
      ? hist.filter((h) => `${h.text || ''} ${h.raw || ''} ${h.appName || ''} ${h.mode || ''}`.toLowerCase().includes(q))
      : hist;
    return matches.slice(0, limit).map((h) => ({
      id: h.id,
      ts: h.ts,
      mode: h.mode || 'clean',
      appName: h.appName || '',
      text: h.text || ''
    }));
  }

  if (name === 'dicta_get_style_profile') {
    return {
      activeMode: store.cfg?.mode || 'clean',
      pinnedLangs: store.cfg?.pinnedLangs || ['en'],
      customModes: store.customModes || [],
      voiceActions: store.voiceActions || [],
      styleMemory: store.styleMemory || []
    };
  }

  throw new Error(`Unknown tool: ${name}`);
}

function handleJsonRpc(msg) {
  if (!msg || typeof msg !== 'object') return null;
  const { id, method, params } = msg;

  if (method === 'notifications/initialized') return null;

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'dicta-mcp', version: '1.4.0' }
      }
    };
  }

  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
  }

  if (method === 'tools/call') {
    try {
      const data = callTool(params?.name, params?.arguments || {});
      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }]
        }
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: err.message }]
        }
      };
    }
  }

  if (id !== undefined) {
    return {
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` }
    };
  }
  return null;
}

if (require.main === module) {
  let buf = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buf += chunk;
    const lines = buf.split('\n');
    buf = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed);
        const reply = handleJsonRpc(parsed);
        if (reply) process.stdout.write(`${JSON.stringify(reply)}\n`);
      } catch (err) {
        process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: err.message } })}\n`);
      }
    }
  });
}

module.exports = {
  resolveDataFile,
  loadDictaStore,
  callTool,
  handleJsonRpc,
  TOOLS
};
