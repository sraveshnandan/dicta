const { clipboard } = require('electron');
const { execFile, execFileSync, spawn } = require('child_process');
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
let winWorkerReady = null;
let winWorkerQueue = [];

function getWinWorker() {
  if (process.platform !== 'win32') return null;
  if (winWorker && !winWorker.killed) return { proc: winWorker, ready: winWorkerReady };
  const script = `
Add-Type -AssemblyName System.Windows.Forms
$sig = '[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);'
$fgType = Add-Type -MemberDefinition $sig -Name DictaWin -Namespace Dicta -PassThru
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
  } elseif ($line -eq "ENTER") {
    [System.Windows.Forms.SendKeys]::SendWait("{ENTER}")
    [Console]::Out.WriteLine("OK")
  } elseif ($line -eq "CTX") {
    try {
      $h = $fgType::GetForegroundWindow(); $p = 0; $null = $fgType::GetWindowThreadProcessId($h, [ref]$p)
      $proc = Get-Process -Id $p -ErrorAction SilentlyContinue
      if ($proc) { [Console]::Out.WriteLine("CTX:" + $proc.ProcessName + "|" + $proc.MainWindowTitle) }
      else { [Console]::Out.WriteLine("CTX:|") }
    } catch { [Console]::Out.WriteLine("CTX:|") }
  }
}`;
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  winWorker = spawn('powershell', ['-NoProfile', '-NoLogo', '-NonInteractive', '-EncodedCommand', encoded], {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore']
  });
  let resolveReady;
  winWorkerReady = new Promise((r) => {
    resolveReady = r;
    setTimeout(() => r(false), 4000);
  });
  let buf = '';
  winWorker.stdout.on('data', (chunk) => {
    buf += chunk.toString('utf8');
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line === 'READY') {
        resolveReady(true);
      } else if (line === 'OK' && winWorkerQueue.length) {
        const resolve = winWorkerQueue.shift();
        resolve(true);
      } else if (line.startsWith('CTX:') && winWorkerQueue.length) {
        const resolve = winWorkerQueue.shift();
        resolve(line.slice(4));
      }
    }
  });
  winWorker.on('exit', () => {
    winWorker = null;
    winWorkerReady = null;
    resolveReady(false);
    while (winWorkerQueue.length) {
      const resolve = winWorkerQueue.shift();
      resolve(false);
    }
  });
  return { proc: winWorker, ready: winWorkerReady };
}

async function sendWinKey(cmd, timeoutMs = 2500) {
  const w = getWinWorker();
  if (!w || !w.proc || !w.proc.stdin.writable) return false;
  await w.ready;
  if (!w.proc || w.proc.killed || !w.proc.stdin.writable) return false;
  return new Promise((resolve) => {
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
    w.proc.stdin.write(`${cmd}\n`);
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

      if (isWayland && process.env.HYPRLAND_INSTANCE_SIGNATURE && await hasCmd('hyprctl')) {
        try {
          const mods = isTerminal ? 'CTRL SHIFT' : 'CTRL';
          await execFileAsync(
            'hyprctl',
            ['eval', `hl.dispatch(hl.dsp.send_shortcut({ mods = "${mods}", key = "v", window = "activewindow" }))`],
            { timeout: 2500 }
          );
          return { pasted: true, method: isTerminal ? 'hyprctl (Ctrl+Shift+V)' : 'hyprctl (Ctrl+V)' };
        } catch {
          // Fall through to wtype / ydotool / xdotool
        }
      }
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
    const isMacPerm = process.platform === 'darwin' && /1002|not allowed assistive access|System Events/i.test(err.message || '');
    return {
      pasted: false,
      method: 'clipboard-only',
      note: isMacPerm
        ? 'Copied to clipboard. Enable Dicta in System Settings -> Privacy & Security -> Accessibility for auto-paste.'
        : `Copied to clipboard (auto-paste failed: ${err.message})`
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
      if (process.env.WAYLAND_DISPLAY && process.env.HYPRLAND_INSTANCE_SIGNATURE && await hasCmd('hyprctl')) {
        await execFileAsync('hyprctl', ['eval', 'hl.dispatch(hl.dsp.send_shortcut({ mods = "", key = "Return", window = "activewindow" }))'], { timeout: 2000 });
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
      const fastOk = await sendWinKey('ENTER', 2500);
      if (fastOk) return true;
      await execFileAsync(
        'powershell',
        ['-NoProfile', '-Command', "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait('{ENTER}')"],
        { timeout: 2500, windowsHide: true }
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
  const prev = await readClipboard();
  try {
    await writeClipboard('');
    if (process.platform === 'linux') {
      if (process.env.WAYLAND_DISPLAY && await hasCmd('wtype')) {
        await execFileAsync('wtype', ['-M', 'ctrl', '-k', 'c', '-m', 'ctrl'], { timeout: 2000 });
      } else if (process.env.WAYLAND_DISPLAY && process.env.HYPRLAND_INSTANCE_SIGNATURE && await hasCmd('hyprctl')) {
        await execFileAsync('hyprctl', ['eval', 'hl.dispatch(hl.dsp.send_shortcut({ mods = "CTRL", key = "c", window = "activewindow" }))'], { timeout: 2000 });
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
    const next = await readClipboard();
    return (next || '').trim().slice(0, 400);
  } catch {
    return '';
  } finally {
    if (prev) {
      setTimeout(() => {
        writeClipboard(prev).catch(() => {});
      }, 60);
    }
  }
}

async function getCapabilities() {
  if (process.platform === 'linux') {
    const [wtype, hyprctl, ydotool, xdotool, wlCopy] = await Promise.all([
      hasCmd('wtype'),
      process.env.HYPRLAND_INSTANCE_SIGNATURE ? hasCmd('hyprctl') : Promise.resolve(false),
      hasCmd('ydotool'),
      hasCmd('xdotool'),
      hasCmd('wl-copy')
    ]);
    return {
      platform: 'linux',
      isWayland: Boolean(process.env.WAYLAND_DISPLAY),
      wtype,
      hyprctl,
      ydotool,
      xdotool,
      wlCopy,
      canAutoPaste: wtype || hyprctl || ydotool || xdotool
    };
  }
  if (process.platform === 'darwin') {
    let accTrusted = true;
    try {
      const { systemPreferences } = require('electron');
      if (systemPreferences && typeof systemPreferences.isTrustedAccessibilityClient === 'function') {
        accTrusted = systemPreferences.isTrustedAccessibilityClient(false);
      }
    } catch {}
    return {
      platform: 'darwin',
      isWayland: false,
      accessibilityTrusted: accTrusted,
      canAutoPaste: accTrusted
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
      const res = await sendWinKey('CTX', 1200);
      if (typeof res === 'string' && res.includes('|')) {
        const [appName = '', ...rest] = res.split('|');
        return { appName: appName.trim(), title: rest.join('|').trim() };
      }
    } else if (process.platform === 'darwin') {
      const script = [
        'tell application "System Events"',
        '  set p to first application process whose frontmost is true',
        '  set appN to name of p',
        '  set winT to ""',
        '  try',
        '    set winT to title of front window of p',
        '  end try',
        '  return appN & "|||" & winT',
        'end tell'
      ].join('\n');
      const { stdout } = await execFileAsync('osascript', ['-e', script], { timeout: 450 });
      const [appName = '', title = ''] = (stdout || '').trim().split('|||');
      return { appName: appName.trim(), title: title.trim() };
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

const HYPR_KEY_MAP = {
  commandorcontrol: 'CTRL',
  ctrl: 'CTRL',
  control: 'CTRL',
  shift: 'SHIFT',
  alt: 'ALT',
  super: 'SUPER',
  meta: 'SUPER',
  space: 'space',
  enter: 'Return',
  return: 'Return',
  backspace: 'BackSpace',
  delete: 'Delete',
  tab: 'Tab',
  up: 'Up',
  down: 'Down',
  left: 'Left',
  right: 'Right',
  plus: 'plus'
};

function acceleratorToHyprKey(acc) {
  if (!acc || acc === 'Escape') return null;
  const parts = acc.split('+').map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return null;
  const out = parts.map((p) => {
    const low = p.toLowerCase();
    if (HYPR_KEY_MAP[low]) return HYPR_KEY_MAP[low];
    const clean = p.replace(/[^A-Za-z0-9_]/g, '');
    if (!clean) return null;
    return clean.length === 1 ? clean.toUpperCase() : clean;
  });
  if (out.some((k) => !k)) return null;
  return out.join('+');
}

async function unregisterHyprBinds() {
  if (process.platform !== 'linux' || !activeHyprBinds.length) return;
  while (activeHyprBinds.length) {
    const k = activeHyprBinds.pop();
    await execFileAsync('hyprctl', ['eval', `hl.unbind('${k}')`], { timeout: 1000 }).catch(() => {});
  }
}

function unregisterHyprBindsSync() {
  if (process.platform !== 'linux' || !activeHyprBinds.length) return;
  while (activeHyprBinds.length) {
    const k = activeHyprBinds.pop();
    try {
      execFileSync('hyprctl', ['eval', `hl.unbind('${k}')`], { timeout: 800, stdio: 'ignore' });
    } catch {}
  }
}

let hyprBindQueue = Promise.resolve(false);

function registerHyprBinds(bindings) {
  const run = async () => {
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
      if (!/^http:\/\/127\.0\.0\.1:\d+\/[a-z-]+$/.test(url || '')) continue;
      if (releaseUrl && !/^http:\/\/127\.0\.0\.1:\d+\/[a-z-]+$/.test(releaseUrl)) continue;
      try {
        // Clear any stale bind for this key left behind by an ungraceful exit
        await execFileAsync('hyprctl', ['eval', `hl.unbind('${hk}')`], { timeout: 1000 }).catch(() => {});
        if (holdToTalk && releaseUrl) {
          // Hyprland Lua hl.bind supports { release = true } with a `held` guard (same pattern as Omarchy bind_hold)
          const lua = [
            'do',
            '  local held = false',
            `  hl.bind('${hk}', function()`,
            '    held = true',
            `    hl.exec_cmd('curl -s "${url}" >/dev/null')`,
            '  end)',
            `  hl.bind('${hk}', function()`,
            '    if held then',
            '      held = false',
            `      hl.exec_cmd('curl -s "${releaseUrl}" >/dev/null')`,
            '    end',
            '  end, { release = true, transparent = true, ignore_mods = true, non_consuming = true })',
            'end'
          ].join('\n');
          await execFileAsync('hyprctl', ['eval', lua], { timeout: 1500 });
        } else {
          await execFileAsync(
            'hyprctl',
            ['eval', `hl.bind('${hk}', hl.dsp.exec_cmd('curl -s "${url}" >/dev/null'))`],
            { timeout: 1500 }
          );
        }
        activeHyprBinds.push(hk);
      } catch {
        // Ignore individual bind failure
      }
    }
    return activeHyprBinds.length > 0;
  };
  hyprBindQueue = hyprBindQueue.then(run, run);
  return hyprBindQueue;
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
  unregisterHyprBinds,
  unregisterHyprBindsSync
};
