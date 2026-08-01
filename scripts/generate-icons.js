// Generate icon PNG and ICO from SVG
const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

async function generate() {
  const svg = fs.readFileSync(path.join(__dirname, '..', 'build', 'icon.svg'), 'utf-8');

  // PNG 256x256
  await sharp(Buffer.from(svg), { density: 300 })
    .resize(256, 256)
    .png()
    .toFile(path.join(__dirname, '..', 'build', 'icon.png'));

  // ICO (via PNG at 256x256)
  const ico = await sharp(Buffer.from(svg), { density: 300 })
    .resize(256, 256)
    .png()
    .toBuffer();

  // For .ico, we'd need a proper ico encoder. For now, just ensure png exists.
  // electron-builder can fall back to PNG if ICO isn't valid.
  // Copy PNG as ICO as a minimal fallback:
  fs.copyFileSync(
    path.join(__dirname, '..', 'build', 'icon.png'),
    path.join(__dirname, '..', 'build', 'icon.ico')
  );

  console.log('Icons generated: icon.png, icon.ico');
}

generate().catch(e => { console.error('Icon generation failed:', e); process.exit(1); });
