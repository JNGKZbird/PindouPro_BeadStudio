// @author JNGKZbird
// Launch 拼豆Pro BeadStudio directly using local electron binary
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const electronExe = path.join(__dirname, 'electron-bin', 'electron.exe');
const distIndex = path.join(__dirname, 'dist', 'index.html');

if (!fs.existsSync(electronExe)) {
  console.error('Electron not found. Run: npm install');
  process.exit(1);
}
if (!fs.existsSync(distIndex)) {
  console.log('Building frontend first...');
  const build = spawn('node', [path.join(__dirname, 'node_modules', 'vite', 'bin', 'vite.js'), 'build'], {
    cwd: __dirname, stdio: 'inherit',
  });
  build.on('close', (code) => {
    if (code !== 0) { console.error('Build failed'); process.exit(1); }
    launch();
  });
} else {
  launch();
}

function launch() {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  spawn(electronExe, [__dirname], { cwd: __dirname, stdio: 'inherit', env });
}
