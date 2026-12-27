#!/usr/bin/env node
'use strict';

const { spawn } = require('child_process');
const path = require('path');
const { callTool } = require('../src/mcp/server');

const args = process.argv.slice(2);
const cmd = args[0] || 'help';

function getLimit(defaultLimit) {
  const idx = args.indexOf('--limit');
  if (idx >= 0 && args[idx + 1]) return Number(args[idx + 1]) || defaultLimit;
  return defaultLimit;
}

if (cmd === 'mcp') {
  const child = spawn(process.execPath, [path.join(__dirname, '../src/mcp/server.js')], {
    stdio: 'inherit'
  });
  child.on('exit', (code) => process.exit(code || 0));
} else if (cmd === 'recent') {
  const modeIdx = args.indexOf('--mode');
  const mode = modeIdx >= 0 ? args[modeIdx + 1] : '';
  const rows = callTool('dicta_get_recent_dictations', { limit: getLimit(10), mode });
  console.log(JSON.stringify(rows, null, 2));
} else if (cmd === 'notes') {
  const rows = callTool('dicta_list_notes', { limit: getLimit(10) });
  console.log(JSON.stringify(rows, null, 2));
} else if (cmd === 'search') {
  const query = args.slice(1).join(' ').trim();
  if (!query) {
    console.error('Usage: dicta search <query>');
    process.exit(1);
  }
  const rows = callTool('dicta_search_history', { query, limit: getLimit(15) });
  console.log(JSON.stringify(rows, null, 2));
} else if (cmd === 'profile') {
  console.log(JSON.stringify(callTool('dicta_get_style_profile', {}), null, 2));
} else {
  console.log(`Dicta CLI (v1.4.0)
Usage:
  dicta recent [--limit 10] [--mode architect]   Print recent dictations as JSON
  dicta notes [--limit 10]                       Print saved notes & meeting summaries
  dicta search <query>                           Search dictation history
  dicta profile                                  Show active mode, custom modes & style memory
  dicta mcp                                      Start stdio MCP server for AI coding agents`);
}
