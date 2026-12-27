function expandSnippetVariables(body, context = {}) {
  const now = context.now instanceof Date ? context.now : new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const dateStr = `${yyyy}-${mm}-${dd}`;
  const timeStr = `${hh}:${min}`;
  const dateTimeStr = `${dateStr} ${timeStr}`;

  return String(body || '')
    .replace(/\{\{\s*date\s*\}\}/gi, dateStr)
    .replace(/\{\{\s*time\s*\}\}/gi, timeStr)
    .replace(/\{\{\s*datetime\s*\}\}/gi, dateTimeStr)
    .replace(/\{\{\s*app\s*\}\}/gi, context.appName || 'Desktop')
    .replace(/\{\{\s*clipboard\s*\}\}/gi, context.clipboard || '');
}

function applySnippets(text, snips, context = {}) {
  let out = text;
  for (const row of snips || []) {
    const trig = (row.trigger || '').trim();
    const body = row.text || '';
    if (!trig || !body) continue;
    const escaped = trig.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const expanded = expandSnippetVariables(body, context);
    out = out.replace(new RegExp(`\\b${escaped}\\b`, 'gi'), () => expanded);
  }
  return out;
}

module.exports = {
  expandSnippetVariables,
  applySnippets
};
