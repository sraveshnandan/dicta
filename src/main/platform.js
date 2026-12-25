const { clipboard } = require('electron');
const { execFile, spawn } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);
const cmdCache = new Map();

async function hasCmd(cmd) {
  if (cmdCache.has(cmd)) return cmdCache.get(cmd);
  try {
    await execFileAsync('which', [cmd], { timeout: 1500 });
    cmdCache.set(cmd, true);
    return true;
  } catch {
    cmdCache.set(cmd, false);
    return false;
  }
}

/**
 * Write text to system clipboard (uses Electron clipboard + non-blocking wl-copy on Wayland).
 */
async function writeClipboard(text) {
  clipboard.writeText(text);
  if (process.platform === 'linux' && process.env.WAYLAND_DISPLAY && await hasCmd('wl-copy')) {
    try {
      // wl-copy forks to background and exits parent immediately once Wayland clipboard is claimed.
      // Ignore stdout/stderr so waiting for parent 'close' never hangs on the background child.
      await new Promise((resolve) => {
        const p = spawn('wl-copy', [], { stdio: ['pipe', 'ignore', 'ignore'] });
        const timer = setTimeout(resolve, 400);
        p.on('close', () => { clearTimeout(timer); resolve(); });
        p.on('error', () => { clearTimeout(timer); resolve(); });
        p.stdin.write(text);
        p.stdin.end();
      });
    } catch {
      // Electron clipboard already populated
    }
  }
}

const TERMINAL_APP_RE = /\b(kitty|alacritty|ghostty|wezterm|foot|konsole|gnome-terminal|xfce4-terminal|terminator)\b/i;

let winWorker = null;
let winWorkerQueue = [];

function getWinWorker() {
  if (process.platform !== 'win32') return null;
  if (winWorker && !winWorker.killed) return winWorker;
  const { spawn } = require('child_process');
  const script = `
Add-Type -AssemblyName System.Windows.Forms
[Console]::Out.WriteLine("READY")
while ($true) {
  $line = [Console]::In.ReadLine()
  if ($null -eq $line) { break }
  if ($line -eq "PASTE") {
    [System.Windows.Forms.SendKeys]::SendWait("^v")
    [Console]::Out.WriteLine("OK")
  } elseif ($line -eq "COPY") {
    [System.Windows.Forms.SendKeys]::SendWait("^c")
    [Console]::Out.WriteLine("OK")
  }
}`;
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  winWorker = spawn('powershell', ['-NoProfile', '-NoLogo', '-NonInteractive', '-EncodedCommand', encoded], {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore']
  });
  let buf = '';
  winWorker.stdout.on('data', (chunk) => {
    buf += chunk.toString('utf8');
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line === 'OK' && winWorkerQueue.length) {
        const resolve = winWorkerQueue.shift();
        resolve(true);
      }
    }
  });
  winWorker.on('exit', () => {
    winWorker = null;
    while (winWorkerQueue.length) {
      const resolve = winWorkerQueue.shift();
      resolve(false);
    }
  });
  return winWorker;
}

function sendWinKey(cmd, timeoutMs = 2500) {
  return new Promise((resolve) => {
    const w = getWinWorker();
    if (!w || !w.stdin.writable) return resolve(false);
    const timer = setTimeout(() => {
      const idx = winWorkerQueue.indexOf(done);
      if (idx >= 0) winWorkerQueue.splice(idx, 1);
      resolve(false);
    }, timeoutMs);
    function done(ok) {
      clearTimeout(timer);
      resolve(ok);
    }
    winWorkerQueue.push(done);
    w.stdin.write(`${cmd}\n`);
  });
}

/**
 * Simulate Ctrl+V (or Ctrl+Shift+V in Linux terminals, Cmd+V on macOS) at the active cursor.
 * Returns { pasted: boolean, method: string, note?: string }
 */
async function pasteTextAtCursor(text, appContext = null) {
  await writeClipboard(text);
  // Allow Wayland/X11 clipboard owner to settle before sending keystroke
  await new Promise((r) => setTimeout(r, 45));

  try {
    if (process.platform === 'linux') {
      const ctx = appContext || await getActiveAppContext();
      const isTerminal = TERMINAL_APP_RE.test(`${ctx.appName || ''} ${ctx.title || ''}`);
      const isWayland = Boolean(process.env.WAYLAND_DISPLAY);

      if (isWayland && await hasCmd('wtype')) {
        try {
          const args = isTerminal
            ? ['-M', 'ctrl', '-M', 'shift', '-s', '20', '-k', 'v', '-s', '20', '-m', 'shift', '-m', 'ctrl']
            : ['-M', 'ctrl', '-s', '20', '-k', 'v', '-s', '20', '-m', 'ctrl'];
          await execFileAsync('wtype', args, { timeout: 2500 });
          return { pasted: true, method: isTerminal ? 'wtype (Ctrl+Shift+V)' : 'wtype' };
        } catch {
          // Fall through to next paste helper
        }
      }
      if (isWayland && process.env.HYPRLAND_INSTANCE_SIGNATURE && await hasCmd('hyprctl')) {
        try {
          const shortcut = isTerminal ? 'CTRL SHIFT, V, activewindow' : 'CTRL, V, activewindow';
          await execFileAsync('hyprctl', ['eval', `hl.dispatch('sendshortcut', '${shortcut}')`], { timeout: 2500 });
          return { pasted: true, method: isTerminal ? 'hyprctl (Ctrl+Shift+V)' : 'hyprctl (Ctrl+V)' };
        } catch {
          // Fall through
        }
      }
      if (await hasCmd('ydotool')) {
        try {
          const keys = isTerminal
            ? ['29:1', '42:1', '47:1', '47:0', '42:0', '29:0']
            : ['29:1', '47:1', '47:0', '29:0'];
          await execFileAsync('ydotool', ['key', ...keys], { timeout: 2500 });
          return { pasted: true, method: 'ydotool' };
        } catch {
          // Fall through
        }
      }
      if (await hasCmd('xdotool')) {
        try {
          await execFileAsync('xdotool', ['key', '--clearmodifiers', isTerminal ? 'ctrl+shift+v' : 'ctrl+v'], { timeout: 2500 });
          return { pasted: true, method: 'xdotool' };
        } catch {
          // Fall through
        }
      }
      return {
        pasted: false,
        method: 'clipboard-only',
        note: 'Copied to clipboard. Install wtype, ydotool, or xdotool for automatic paste on Linux.'
      };
    }

    if (process.platform === 'win32') {
      const fastOk = await sendWinKey('PASTE', 2000);
      if (fastOk) return { pasted: true, method: 'win32-warm' };
      await execFileAsync(
        'powershell',
        ['-NoProfile', '-Command', "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('^v')"],
        { timeout: 3500, windowsHide: true }
      );
      return { pasted: true, method: 'powershell' };
    }

    if (process.platform === 'darwin') {
      await execFileAsync(
        'osascript',
        ['-e', 'tell application "System Events" to keystroke "v" using command down'],
        { timeout: 2500 }
      );
      return { pasted: true, method: 'osascript' };
    }
  } catch (err) {
    return {
      pasted: false,
      method: 'clipboard-only',
      note: `Copied to clipboard (auto-paste failed: ${err.message})`
    };
  }

  return { pasted: false, method: 'clipboard-only' };
}

/**
 * Simulate Enter key press when user says "press enter".
 */
async function pressEnterKey() {
  try {
    if (process.platform === 'linux') {
      if (process.env.WAYLAND_DISPLAY && await hasCmd('wtype')) {
        await execFileAsync('wtype', ['-k', 'Return'], { timeout: 2000 });
        return true;
      }
      if (await hasCmd('ydotool')) {
        await execFileAsync('ydotool', ['key', '28:1', '28:0'], { timeout: 2000 });
        return true;
      }
      if (await hasCmd('xdotool')) {
        await execFileAsync('xdotool', ['key', 'Return'], { timeout: 2000 });
        return true;
      }
    } else if (process.platform === 'win32') {
      await execFileAsync(
        'powershell',
        ['-NoProfile', '-Command', "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')"],
        { timeout: 2000, windowsHide: true }
      );
      return true;
    } else if (process.platform === 'darwin') {
      await execFileAsync('osascript', ['-e', 'tell application "System Events" to key code 36'], { timeout: 2000 });
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Copy currently selected text for Command Mode.
 */
async function grabSelectedText() {
  const prev = clipboard.readText();
  try {
    clipboard.writeText('');
    if (process.platform === 'linux') {
      if (process.env.WAYLAND_DISPLAY && await hasCmd('wtype')) {
        await execFileAsync('wtype', ['-M', 'ctrl', '-k', 'c', '-m', 'ctrl'], { timeout: 2000 });
      } else if (await hasCmd('xdotool')) {
        await execFileAsync('xdotool', ['key', '--clearmodifiers', 'ctrl+c'], { timeout: 2000 });
      } else {
        return '';
      }
    } else if (process.platform === 'win32') {
      const fastOk = await sendWinKey('COPY', 2000);
      if (!fastOk) {
        await execFileAsync(
          'powershell',
          ['-NoProfile', '-Command', "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('^c')"],
          { timeout: 3500, windowsHide: true }
        );
      }
    } else if (process.platform === 'darwin') {
      await execFileAsync('osascript', ['-e', 'tell application "System Events" to keystroke "c" using command down'], { timeout: 2000 });
    }
    await new Promise(r => setTimeout(r, 110));
    const next = clipboard.readText();
    return (next || '').trim().slice(0, 400);
  } catch {
    return '';
  } finally {
    if (prev) {
      setTimeout(() => {
        try { clipboard.writeText(prev); } catch {}
      }, 60);
    }
  }
}

async function getCapabilities() {
  if (process.platform === 'linux') {
    const [wtype, ydotool, xdotool, wlCopy] = await Promise.all([
      hasCmd('wtype'),
      hasCmd('ydotool'),
      hasCmd('xdotool'),
      hasCmd('wl-copy')
    ]);
    return {
      platform: 'linux',
      isWayland: Boolean(process.env.WAYLAND_DISPLAY),
      wtype,
      ydotool,
      xdotool,
      wlCopy,
      canAutoPaste: wtype || ydotool || xdotool
    };
  }
  return {
    platform: process.platform,
    isWayland: false,
    canAutoPaste: true
  };
}

/**
 * Detect the currently focused application name and window title across Linux, Windows, and macOS.
 * Fast-fails within ~350ms so it never delays dictation.
 */
async function getActiveAppContext() {
  try {
    if (process.platform === 'linux') {
      if (process.env.HYPRLAND_INSTANCE_SIGNATURE && await hasCmd('hyprctl')) {
        const { stdout } = await execFileAsync('hyprctl', ['activewindow', '-j'], { timeout: 350 });
        const info = JSON.parse(stdout || '{}');
        return {
          appName: info.class || info.initialClass || '',
          title: info.title || ''
        };
      }
      if (await hasCmd('xdotool')) {
        const { stdout: idOut } = await execFileAsync('xdotool', ['getactivewindow'], { timeout: 300 });
        const winId = idOut.trim();
        if (winId) {
          const [clsRes, nameRes] = await Promise.all([
            execFileAsync('xdotool', ['getwindowclassname', winId], { timeout: 300 }).catch(() => ({ stdout: '' })),
            execFileAsync('xdotool', ['getwindowname', winId], { timeout: 300 }).catch(() => ({ stdout: '' }))
          ]);
          return {
            appName: (clsRes.stdout || '').trim(),
            title: (nameRes.stdout || '').trim()
          };
        }
      }
    } else if (process.platform === 'win32') {
      const ps = [
        '$sig = \'[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);\';',
        '$t = Add-Type -MemberDefinition $sig -Name W -Namespace V -PassThru;',
        '$h = $t::GetForegroundWindow(); $p = 0; $null = $t::GetWindowThreadProcessId($h, [ref]$p);',
        '$proc = Get-Process -Id $p -ErrorAction SilentlyContinue;',
        'if ($proc) { "$($proc.ProcessName)|$($proc.MainWindowTitle)" }'
      ].join(' ');
      const { stdout } = await execFileAsync('powershell', ['-NoProfile', '-Command', ps], { timeout: 450, windowsHide: true });
      const [appName = '', title = ''] = (stdout || '').trim().split('|');
      return { appName: appName.trim(), title: title.trim() };
    } else if (process.platform === 'darwin') {
      const script = 'tell application "System Events" to get {name, title of front window} of (first application process whose frontmost is true)';
      const { stdout } = await execFileAsync('osascript', ['-e', script], { timeout: 350 });
      const [appName = '', title = ''] = (stdout || '').trim().split(',').map((s) => s.trim());
      return { appName, title };
    }
  } catch {
    // Best-effort context detection
  }
  return { appName: '', title: '' };
}

function inferToneFromApp({ appName = '', title = '' } = {}) {
  const hay = `${appName} ${title}`.toLowerCase();
  if (!hay.trim()) return null;
  if (/\b(code|cursor|windsurf|zed|intellij|pycharm|webstorm|neovim|nvim|vim|kitty|alacritty|ghostty|wezterm|iterm2?|terminal|windowsterminal|powershell|cmd|warp)\b/.test(hay)) {
    return 'code';
  }
  if (/\b(gmail|outlook|thunderbird|mailspring|spark|superhuman|apple mail|proton mail)\b/.test(hay)) {
    return 'email';
  }
  if (/\b(obsidian|notion|logseq|onenote|evernote|apple notes|bear|roam)\b/.test(hay)) {
    return 'notes';
  }
  return null;
}

const activeHyprBinds = [];

function acceleratorToHyprKey(acc) {
  if (!acc || acc === 'Escape') return null;
  const parts = acc.split('+').map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  const out = parts.map((p) => {
    const low = p.toLowerCase();
    if (low === 'commandorcontrol' || low === 'ctrl' || low === 'control') return 'CTRL';
    if (low === 'shift') return 'SHIFT';
    if (low === 'alt') return 'ALT';
    if (low === 'super' || low === 'meta') return 'SUPER';
    if (low === 'space') return 'space';
    return p.length === 1 ? p.toUpperCase() : p;
  });
  return out.join('+');
}

async function unregisterHyprBinds() {
  if (process.platform !== 'linux' || !activeHyprBinds.length) return;
  while (activeHyprBinds.length) {
    const k = activeHyprBinds.pop();
    await execFileAsync('hyprctl', ['eval', `hl.unbind('${k}')`], { timeout: 1000 }).catch(() => {});
  }
}

async function registerHyprBinds(bindings) {
  if (process.platform !== 'linux' || !process.env.WAYLAND_DISPLAY || !process.env.HYPRLAND_INSTANCE_SIGNATURE) return false;
  if (!(await hasCmd('hyprctl')) || !(await hasCmd('curl'))) return false;
  try {
    // Probe Lua hl.dsp.exec_cmd support before registering any live keybinds
    await execFileAsync('hyprctl', ['eval', 'assert(hl and hl.bind and hl.dsp and hl.dsp.exec_cmd)'], { timeout: 1000 });
  } catch {
    return false;
  }
  await unregisterHyprBinds();
  for (const { acc, url, holdToTalk, releaseUrl } of bindings) {
    const hk = acceleratorToHyprKey(acc);
    if (!hk) continue;
    try {
      await execFileAsync(
        'hyprctl',
        ['eval', `hl.bind('${hk}', hl.dsp.exec_cmd('curl -s "${url}" >/dev/null'))`],
        { timeout: 1500 }
      );
      activeHyprBinds.push(hk);
      if (holdToTalk && releaseUrl) {
        // Register release bind (bindr) on Hyprland for Hold-to-Talk
        await execFileAsync(
          'hyprctl',
          ['eval', `if hl.bindr then hl.bindr('${hk}', hl.dsp.exec_cmd('curl -s "${releaseUrl}" >/dev/null')) end`],
          { timeout: 1500 }
        ).catch(() => {});
      }
    } catch {
      // Ignore individual bind failure
    }
  }
  return activeHyprBinds.length > 0;
}

async function getPrimarySelection() {
  try {
    if (process.platform === 'linux') {
      if (process.env.WAYLAND_DISPLAY && await hasCmd('wl-paste')) {
        const { stdout } = await execFileAsync('wl-paste', ['--primary', '--no-newline'], { timeout: 600 });
        return (stdout || '').trim().slice(0, 400);
      }
      if (await hasCmd('xclip')) {
        const { stdout } = await execFileAsync('xclip', ['-o', '-selection', 'primary'], { timeout: 600 });
        return (stdout || '').trim().slice(0, 400);
      }
    }
  } catch {
    // No primary selection available
  }
  return '';
}

async function readClipboard() {
  try {
    if (process.platform === 'linux' && process.env.WAYLAND_DISPLAY && await hasCmd('wl-paste')) {
      const { stdout } = await execFileAsync('wl-paste', ['--no-newline'], { timeout: 600 });
      if (stdout) return stdout;
    }
  } catch {
    // Fallback to Electron clipboard
  }
  try {
    return clipboard.readText() || '';
  } catch {
    return '';
  }
}

module.exports = {
  writeClipboard,
  readClipboard,
  pasteTextAtCursor,
  pressEnterKey,
  grabSelectedText,
  getPrimarySelection,
  getCapabilities,
  getActiveAppContext,
  inferToneFromApp,
  acceleratorToHyprKey,
  registerHyprBinds,
  unregisterHyprBinds
};
