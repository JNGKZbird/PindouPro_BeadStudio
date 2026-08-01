// @author JNGKZbird
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // File dialogs
  pickImageFile: () => ipcRenderer.invoke('pick-image-file'),
  pickBeadFile: () => ipcRenderer.invoke('pick-bead-file'),
  saveBeadFile: (defaultName) => ipcRenderer.invoke('save-bead-file', defaultName),
  saveExportFile: (defaultName, filterExt, filterName) => ipcRenderer.invoke('save-export-file', defaultName, filterExt, filterName),

  // File I/O
  readFile: (filePath) => ipcRenderer.invoke('read-file', filePath),
  writeFile: (filePath, data, encoding) => ipcRenderer.invoke('write-file', filePath, data, encoding),
  readFileJson: (filePath) => ipcRenderer.invoke('read-file-json', filePath),
  writeFileJson: (filePath, data) => ipcRenderer.invoke('write-file-json', filePath, data),

  // Image
  imageToDataURL: (filePath) => ipcRenderer.invoke('image-to-data-url', filePath),

  // App state persistence
  getAppState: (key) => ipcRenderer.invoke('get-app-state', key),
  setAppState: (key, value) => ipcRenderer.invoke('set-app-state', key, value),

  // Bead projects
  listBeadProjects: () => ipcRenderer.invoke('list-bead-projects'),
  listShadowProjects: () => ipcRenderer.invoke('list-shadow-projects'),
  saveProjectToBookshelf: (data) => ipcRenderer.invoke('save-project-to-bookshelf', data),
  deleteBeadProject: (fileName) => ipcRenderer.invoke('delete-bead-project', fileName),
  restoreShadowProject: (fileName) => ipcRenderer.invoke('restore-shadow-project', fileName),
  permanentDeleteProject: (fileName) => ipcRenderer.invoke('permanent-delete-project', fileName),
  clearShadow: () => ipcRenderer.invoke('clear-shadow'),
  getBeadProjectsDir: () => ipcRenderer.invoke('get-bead-projects-dir'),
  getBlueprintMeta: () => ipcRenderer.invoke('get-blueprint-meta'),
  renameBlueprint: (fileName, newName) => ipcRenderer.invoke('rename-blueprint', fileName, newName),
  setBlueprintTags: (fileName, tags) => ipcRenderer.invoke('set-blueprint-tags', fileName, tags),
  setBlueprintOrder: (fileNames) => ipcRenderer.invoke('set-blueprint-order', fileNames),
  addCategory: (name) => ipcRenderer.invoke('add-category', name),
  deleteCategory: (catId) => ipcRenderer.invoke('delete-category', catId),
  renameCategory: (catId, newName) => ipcRenderer.invoke('rename-category', catId, newName),
  checkDuplicateBlueprint: (data) => ipcRenderer.invoke('check-duplicate-blueprint', data),

  // Workshop
  writeWorkshopProject: (filePath, data) => ipcRenderer.invoke('write-file-json', filePath, data),

  // System
  getTempPath: () => ipcRenderer.invoke('get-temp-path'),

  // Window controls (send: fire-and-forget, no response needed)
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  maximizeWindow: () => ipcRenderer.send('window-maximize'),
  closeWindow: () => ipcRenderer.send('window-close'),
});
