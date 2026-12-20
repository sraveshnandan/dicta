const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const electronBin = require('electron');

let child = null;
let restartTimer = null;

function startElectron() {
  const env = { ...process.env, VOXA_DEV: '1' };
  delete env.ELECTRON_RUN_AS_NODE;

  console.log('[dev] Starting Dicta in dev mode...');
  child = spawn(electronBin, ['.', '--dev'], {
    cwd: rootDir,
    env,
    stdio: 'inherit'
  });

  child.on('exit', (code, signal) => {
    if (restarting) return;
    if (signal !== 'SIGTERM' && code !== null) {
      console.log(`[dev] Electron exited (code=${code}). If a window was already open, close it first and re-run npm run dev.`);
      process.exit(code);
    }
  });
}

let restarting = false;
function restartElectron() {
  clearTimeout(restartTimer);
  restartTimer = setTimeout(() => {
    console.log('[dev] Main/preload changed — restarting Electron...');
    if (child && !child.killed) {
      restarting = true;
      child.once('exit', () => {
        restarting = false;
        startElectron();
      });
      child.kill('SIGTERM');
    } else {
      startElectron();
    }
  }, 200);
}

for (const dir of ['src/main', 'src/preload']) {
  fs.watch(path.join(rootDir, dir), { recursive: true }, (_, filename) => {
    if (filename) restartElectron();
  });
}

process.on('SIGINT', () => {
  if (child && !child.killed) child.kill('SIGTERM');
  process.exit(0);
});

startElectron();
