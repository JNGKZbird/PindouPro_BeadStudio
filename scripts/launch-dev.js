// Launch dev mode: starts Electron with --dev flag pointing to Vite dev server
const { spawn } = require('child_process');
const path = require('path');

const electronExe = path.join(__dirname, '..', 'electron-bin', 'electron.exe');

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

spawn(electronExe, [path.join(__dirname, '..'), '--dev'], {
  cwd: path.join(__dirname, '..'),
  stdio: 'inherit',
  env,
});
