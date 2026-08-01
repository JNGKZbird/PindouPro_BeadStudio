import type { ProjectFile } from '@/types/project';
import { useProjectStore } from '@/store/useProjectStore';
import { useHistoryStore } from '@/store/useHistoryStore';
import { DEFAULT_CONFIG } from '@/lib/constants';

const PROJECT_VERSION = '1.0';
const META_KEY = 'pingdou-saved-meta';

interface SavedMeta { name: string; w: number; h: number; beads: number; colors: number; }

function loadMeta(): SavedMeta[] {
  try { return JSON.parse(localStorage.getItem(META_KEY) || '[]'); } catch { return []; }
}
function saveMetaEntry(m: SavedMeta) {
  const list = loadMeta();
  list.push(m);
  try { localStorage.setItem(META_KEY, JSON.stringify(list)); } catch {}
}

export async function saveProject(): Promise<boolean> {
  const state = useProjectStore.getState();
  if (!state.pattern) return false;

  const name = state.pattern.sourceImageName?.replace(/\.[^.]+$/, '') || '未命名';
  const w = state.config.width;
  const h = state.config.height;
  const beads = state.pattern.totalBeads || 0;
  const colors = state.pattern.totalColors || 0;

  // Duplicate check
  const meta = loadMeta();
  let warn: string | null = null;
  for (const m of meta) {
    if (m.w === w && m.h === h && m.beads === beads && m.colors === colors) {
      warn = `蓝图书架中已有相同的蓝图（${w}×${h}，${beads}珠，${colors}色）。\n\n是否仍要保存？`;
      break;
    }
  }
  if (!warn) {
    for (const m of meta) {
      if (m.name === name) {
        warn = `蓝图书架中已有名为"${name}"的蓝图。\n\n是否仍要保存？`;
        break;
      }
    }
  }
  if (warn) {
    const ok = await useProjectStore.getState().showConfirm(warn);
    if (!ok) return false;
  }

  try { localStorage.removeItem('pingdou-autosave'); localStorage.setItem('pingdou-last-saved', String(Date.now())); } catch {}

  const project: ProjectFile = {
    version: PROJECT_VERSION,
    pattern: state.pattern,
    config: state.config,
    sourceImageBase64: state.sourceImageDataUrl || undefined,
  };

  const result = await window.electronAPI?.saveProjectToBookshelf(project);
  if (result?.fileName) {
    saveMetaEntry({ name, w, h, beads, colors });
    return true;
  }

  const defaultName = name + '.bead';
  const filePath = await window.electronAPI?.saveBeadFile(defaultName);
  if (!filePath) return false;
  const ok = await window.electronAPI?.writeFileJson(filePath, project);
  if (ok) saveMetaEntry({ name, w, h, beads, colors });
  return ok || false;
}

export async function openProject(): Promise<boolean> {
  const filePath = await window.electronAPI?.pickBeadFile();
  if (!filePath) return false;

  const project = await window.electronAPI?.readFileJson(filePath) as ProjectFile | null;
  if (!project || !project.pattern) return false;

  try { localStorage.removeItem('pingdou-autosave'); localStorage.setItem('pingdou-skip-autosave', String(Date.now())); } catch {}

  const store = useProjectStore.getState();
  store.setConfig({ ...DEFAULT_CONFIG, ...(project.config || {}) });
  store.setPatternFull(project.pattern);

  if (project.sourceImageBase64) {
    store.setSourceImageFromDataUrl(project.sourceImageBase64, project.pattern.sourceImageName);
  }

  useHistoryStore.getState().clear();
  return true;
}
