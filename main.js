// @author JNGKZbird
const { app, BrowserWindow, ipcMain, dialog, protocol, shell } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;

// ── Window management ──

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    title: 'PindouPro',
    backgroundColor: '#0f172a',
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      plugins: true,
    },
    show: false,
  });
  mainWindow.once('ready-to-show', () => mainWindow.show());

  // Notify renderer of maximize state changes
  mainWindow.on('maximize', () => mainWindow?.webContents.send('window-state-changed', true));
  mainWindow.on('unmaximize', () => mainWindow?.webContents.send('window-state-changed', false));

  if (process.argv.includes('--dev')) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
  }
}

// ── App lifecycle ──

app.whenReady().then(() => {
  // Init user data directory (must be inside whenReady)
  const userDataDir = app.getPath('userData');
  globalThis.__userDataDir = userDataDir;
  const projectsDir = path.join(userDataDir, 'bead-projects');
  const shadowDir = path.join(getProjectsDir(), '.shadow');
  if (!fs.existsSync(projectsDir)) fs.mkdirSync(projectsDir, { recursive: true });
  if (!fs.existsSync(shadowDir)) fs.mkdirSync(shadowDir, { recursive: true });

  createMainWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createMainWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

// ── Window controls ──

ipcMain.on('window-minimize', () => mainWindow?.minimize());
ipcMain.on('window-maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.unmaximize();
  else mainWindow?.maximize();
});
ipcMain.on('window-close', () => mainWindow?.close());

// ── IPC helper ──

function handle(ch, fn) {
  ipcMain.handle(ch, async (_e, ...a) => { try { return await fn(...a); } catch (e) { console.error('IPC ' + ch, e); throw e; } });
}

// ── File dialogs ──

handle('pick-image-file', async () => {
  const r = await dialog.showOpenDialog(mainWindow, {
    title: '选择图片',
    filters: [{ name: '图片文件', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp'] }],
    properties: ['openFile'],
  });
  if (r.canceled || r.filePaths.length === 0) return null;
  return r.filePaths[0];
});

handle('pick-bead-file', async () => {
  const r = await dialog.showOpenDialog(mainWindow, {
    title: '打开拼豆项目',
    filters: [{ name: '拼豆项目', extensions: ['bead'] }],
    properties: ['openFile'],
  });
  if (r.canceled || r.filePaths.length === 0) return null;
  return r.filePaths[0];
});

handle('save-bead-file', async (defaultName) => {
  const r = await dialog.showSaveDialog(mainWindow, {
    title: '保存拼豆项目',
    defaultPath: defaultName || 'project.bead',
    filters: [{ name: '拼豆项目', extensions: ['bead'] }],
  });
  if (r.canceled) return null;
  return r.filePath;
});

handle('save-export-file', async (defaultName, filterExt, filterName) => {
  const r = await dialog.showSaveDialog(mainWindow, {
    title: '导出文件',
    defaultPath: defaultName || 'export',
    filters: [{ name: filterName || '文件', extensions: [filterExt || 'png'] }],
  });
  if (r.canceled) return null;
  return r.filePath;
});

// ── File I/O ──

handle('read-file', (filePath) => {
  if (!filePath || !fs.existsSync(filePath)) return null;
  return fs.readFileSync(filePath).toString('base64');
});

handle('write-file', (filePath, data, encoding) => {
  if (!filePath) return false;
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (encoding === 'base64') {
    fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
  } else if (encoding === 'utf8') {
    fs.writeFileSync(filePath, data, 'utf-8');
  } else {
    fs.writeFileSync(filePath, data);
  }
  return true;
});

handle('read-file-json', (filePath) => {
  if (!filePath) return null;
  const resolved = path.isAbsolute(filePath) ? filePath : path.join(app.getPath('userData'), filePath);
  if (!fs.existsSync(resolved)) return null;
  try {
    return JSON.parse(fs.readFileSync(resolved, 'utf-8'));
  } catch {
    return null;
  }
});

handle('write-file-json', (filePath, data) => {
  if (!filePath) return false;
  // Resolve bare filenames relative to userData
  const resolved = path.isAbsolute(filePath) ? filePath : path.join(app.getPath('userData'), filePath);
  const dir = path.dirname(resolved);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(resolved, JSON.stringify(data, null, 2), 'utf-8');
  return true;
});

// ── Bead projects (blueprint bookshelf) ──

function getProjectsDir() { return path.join(globalThis.__userDataDir || app.getPath('userData'), 'bead-projects'); }
function getShadowDir() { return path.join(getProjectsDir(), '.shadow'); }

handle('list-bead-projects', () => listProjects(getProjectsDir()));

handle('list-shadow-projects', () => listProjects(getShadowDir()));

function listProjects(dir) {
  try {
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.bead'));
    const projects = [];
    for (const file of files) {
      const fp = path.join(dir, file);
      try {
        const data = JSON.parse(fs.readFileSync(fp, 'utf-8'));
        // Support both legacy .bead and BEADPROJ format
        const isBeadproj = data.magic === 'BEADPROJ';
        projects.push({
          fileName: file,
          name: isBeadproj ? (data.metadata?.name || file.replace('.bead', '')) : (data.pattern?.sourceImageName || file.replace('.bead', '')),
          width: isBeadproj ? (data.canvas?.width || 0) : (data.pattern?.config?.width || 0),
          height: isBeadproj ? (data.canvas?.height || 0) : (data.pattern?.config?.height || 0),
          totalBeads: isBeadproj ? (data.metadata?.totalBeads || 0) : (data.pattern?.totalBeads || 0),
          totalColors: isBeadproj ? (data.metadata?.totalColors || 0) : (data.pattern?.totalColors || 0),
          createdAt: isBeadproj ? (data.metadata?.createdAt || '') : (data.pattern?.createdAt || ''),
          paletteId: isBeadproj ? (data.palette?.paletteId || '') : (data.config?.paletteId || ''),
          sourceImageBase64: isBeadproj ? null : (data.sourceImageBase64 || null),
          previewUrl: isBeadproj ? null : (data.pattern?.previewUrl || null),
          source: isBeadproj ? 'workshop' : (data.source || (data.pattern?.config?.workshopMode ? 'workshop' : 'image')),
        });
      } catch { /* skip */ }
    }
    return projects.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch { return []; }
}

handle('save-project-to-bookshelf', (projectData) => {
  const name = (projectData.pattern?.sourceImageName || 'project').replace(/\.[^.]+$/, '');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `${name}_${timestamp}.bead`;
  const filePath = path.join(getProjectsDir(), fileName);
  fs.writeFileSync(filePath, JSON.stringify(projectData, null, 2), 'utf-8');
  return { fileName, filePath };
});

// Soft-delete: move to .shadow/
handle('delete-bead-project', (fileName) => {
  const src = path.join(getProjectsDir(), fileName);
  const dst = path.join(getShadowDir(), fileName);
  if (fs.existsSync(src)) {
    // If a file with same name exists in shadow, add suffix
    let dstPath = dst;
    let counter = 1;
    while (fs.existsSync(dstPath)) {
      const p = path.parse(dst);
      dstPath = path.join(getShadowDir(), `${p.name}_${counter}${p.ext}`);
      counter++;
    }
    fs.renameSync(src, dstPath);
    return true;
  }
  return false;
});

// Restore: move from .shadow/ back to bead-projects/
handle('restore-shadow-project', (fileName) => {
  const src = path.join(getShadowDir(), fileName);
  const dst = path.join(getProjectsDir(), fileName);
  if (fs.existsSync(src)) {
    let dstPath = dst;
    let counter = 1;
    while (fs.existsSync(dstPath)) {
      const p = path.parse(dst);
      dstPath = path.join(getProjectsDir(), `${p.name}_${counter}${p.ext}`);
      counter++;
    }
    fs.renameSync(src, dstPath);
    return true;
  }
  return false;
});

// Permanent delete: send to system recycle bin
handle('permanent-delete-project', async (fileName) => {
  const filePath = path.join(getShadowDir(), fileName);
  if (fs.existsSync(filePath)) {
    try {
      await shell.trashItem(filePath);
      return true;
    } catch {
      // Fallback: just delete
      fs.unlinkSync(filePath);
      return true;
    }
  }
  return false;
});

// Clear all shadow
handle('clear-shadow', async () => {
  const files = fs.readdirSync(getShadowDir()).filter(f => f.endsWith('.bead'));
  for (const file of files) {
    const fp = path.join(getShadowDir(), file);
    try { await shell.trashItem(fp); } catch { try { fs.unlinkSync(fp); } catch {} }
  }
  return true;
});

// Check for duplicate content or name collision before saving
handle('check-duplicate-blueprint', (projectData) => {
  const files = fs.readdirSync(getProjectsDir()).filter(f => f.endsWith('.bead'));
  const name = (projectData.pattern?.sourceImageName || '未命名').replace(/\.[^.]+$/, '');
  let nameCollision = null;
  let contentDuplicate = null;
  for (const file of files) {
    const fp = path.join(getProjectsDir(), file);
    try {
      const existing = JSON.parse(fs.readFileSync(fp, 'utf-8'));
      const existingName = (existing.pattern?.sourceImageName || file.replace('.bead', '')).replace(/\.[^.]+$/, '');
      if (existingName === name) nameCollision = file;
      // Check content similarity: same dimensions + same config + same cell data
      if (existing.pattern && projectData.pattern &&
          existing.pattern.config?.width === projectData.pattern.config?.width &&
          existing.pattern.config?.height === projectData.pattern.config?.height &&
          existing.pattern.totalBeads === projectData.pattern.totalBeads &&
          existing.pattern.totalColors === projectData.pattern.totalColors) {
        contentDuplicate = file;
      }
    } catch {}
  }
  return { nameCollision, contentDuplicate };
});

handle('get-bead-projects-dir', () => getProjectsDir());

// Metadata: categories, sort order, rename
const metaPath = path.join(getProjectsDir(), '_blueprint-meta.json');
function loadMeta() {
  try { if (fs.existsSync(metaPath)) return JSON.parse(fs.readFileSync(metaPath, 'utf-8')); } catch {}
  return { categories: [], fileMeta: {} };
}
function saveMeta(meta) {
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');
}

handle('get-blueprint-meta', () => loadMeta());

handle('rename-blueprint', (fileName, newName) => {
  const meta = loadMeta();
  if (!meta.fileMeta[fileName]) meta.fileMeta[fileName] = {};
  meta.fileMeta[fileName].name = newName;
  saveMeta(meta);
  return true;
});

handle('set-blueprint-tags', (fileName, tags) => {
  const meta = loadMeta();
  if (!meta.fileMeta[fileName]) meta.fileMeta[fileName] = {};
  meta.fileMeta[fileName].tags = tags;
  saveMeta(meta);
  return true;
});

handle('set-blueprint-order', (orderedFileNames) => {
  const meta = loadMeta();
  for (let i = 0; i < orderedFileNames.length; i++) {
    if (!meta.fileMeta[orderedFileNames[i]]) meta.fileMeta[orderedFileNames[i]] = {};
    meta.fileMeta[orderedFileNames[i]].order = i;
  }
  saveMeta(meta);
  return true;
});

handle('add-category', (name) => {
  const meta = loadMeta();
  const id = 'cat_' + Date.now();
  meta.categories.push({ id, name });
  saveMeta(meta);
  return { id, name };
});

handle('delete-category', (catId) => {
  const meta = loadMeta();
  meta.categories = meta.categories.filter((c) => c.id !== catId);
  // Remove this category from all files
  for (const key of Object.keys(meta.fileMeta)) {
    if (meta.fileMeta[key].tags) {
      meta.fileMeta[key].tags = meta.fileMeta[key].tags.filter((t) => t !== catId);
    }
  }
  saveMeta(meta);
  return true;
});

handle('rename-category', (catId, newName) => {
  const meta = loadMeta();
  const cat = meta.categories.find((c) => c.id === catId);
  if (cat) { cat.name = newName; saveMeta(meta); return true; }
  return false;
});

// ── App state (localStorage bridge) ──

const statePath = path.join(app.getPath('userData'), 'app-state.json');

function loadState() {
  try {
    if (fs.existsSync(statePath)) return JSON.parse(fs.readFileSync(statePath, 'utf-8'));
  } catch {}
  return {};
}

function saveState(state) {
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf-8');
}

handle('get-app-state', (key) => {
  const state = loadState();
  return state[key] ?? null;
});

handle('set-app-state', (key, value) => {
  const state = loadState();
  state[key] = value;
  saveState(state);
});

// ── Image preprocessing (return base64 data URL for canvas-based resize in renderer) ──

handle('image-to-data-url', (filePath) => {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const data = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase().replace('.', '');
  const mime = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', gif: 'gif', webp: 'webp', bmp: 'bmp' }[ext] || 'png';
  return 'data:image/' + mime + ';base64,' + data.toString('base64');
});

// ── Get temp path for autosave ──

handle('get-temp-path', () => app.getPath('temp'));
