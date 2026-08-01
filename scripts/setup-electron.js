// Download Electron binary if not present
const { download } = require('@electron/get');
const path = require('path');
const fs = require('fs');

const electronDir = path.join(__dirname, '..', 'electron-bin');

async function setup() {
  if (fs.existsSync(path.join(electronDir, 'electron.exe'))) {
    console.log('Electron already installed.');
    return;
  }

  console.log('Downloading Electron 31.7.7...');
  try {
    const zipPath = await download('31.7.7');
    const extract = require('extract-zip');
    fs.mkdirSync(electronDir, { recursive: true });
    await extract(zipPath, { dir: electronDir });
    console.log('Electron installed to electron-bin/');
  } catch (e) {
    console.error('Failed to download Electron:', e.message);
    console.error('Please run: npx @electron/get --version=31.7.7 --dir=electron-bin');
  }
}

setup();
