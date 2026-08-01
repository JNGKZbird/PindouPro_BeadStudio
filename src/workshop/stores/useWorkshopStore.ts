import { create } from 'zustand';
import type { BeadColor } from '@/types/bead';
import { EMPTY_COLOR } from '@/types/bead';
import type { IWorkshopCanvas } from '../types/canvas';
import type { PatternConfig } from '@/types/bead';
import { DEFAULT_CONFIG } from '@/lib/constants';
import { getPalette } from '@/lib/palettes';
import { useLayerStore } from './useLayerStore';
import { recordCellTimestamp } from '../lib/cell-timestamps';

export type CellChange = { row: number; col: number; colorId: string };

function syncAndRebuild(row: number, col: number, colorId: string) {
  const { activeLayerId } = useLayerStore.getState();
  if (!activeLayerId) return false;
  useLayerStore.getState().setLayerCell(activeLayerId, row, col, colorId);
  const composite = useLayerStore.getState().buildComposite();
  useWorkshopStore.setState({ cells: composite });
  recordCellTimestamp(row, col);
  return true;
}

function syncEraseAndRebuild(row: number, col: number) {
  const { activeLayerId } = useLayerStore.getState();
  if (!activeLayerId) return false;
  useLayerStore.getState().eraseLayerCell(activeLayerId, row, col);
  const composite = useLayerStore.getState().buildComposite();
  useWorkshopStore.setState({ cells: composite });
  return true;
}

function syncCellsAndRebuild(changes: CellChange[]) {
  const { activeLayerId } = useLayerStore.getState();
  if (!activeLayerId) return false;
  useLayerStore.getState().setLayerCells(activeLayerId, changes);
  const composite = useLayerStore.getState().buildComposite();
  useWorkshopStore.setState({ cells: composite });
  for (const ch of changes) recordCellTimestamp(ch.row, ch.col);
  return true;
}

interface WorkshopState {
  canvas: IWorkshopCanvas;
  cells: Map<string, { row: number; col: number; colorId: string }>;
  colorTable: Map<string, BeadColor>;
  activeColorId: string | null;

  // Init
  initCanvas: (w: number, h: number, paletteId: string, freeMode?: boolean) => Promise<void>;

  // Cell ops
  setCell: (row: number, col: number, colorId: string) => void;
  setCells: (changes: CellChange[]) => void;
  eraseCell: (row: number, col: number) => void;
  getCell: (row: number, col: number) => BeadColor | null;
  getCellColorId: (row: number, col: number) => string | null;

  // Canvas ops
  expandCanvas: (direction: 'top' | 'bottom' | 'left' | 'right', count: number) => void;
  cropToContent: () => void;
  clearCanvas: () => void;

  // Color table
  addColorToTable: (color: BeadColor) => void;
  getColorFromTable: (colorId: string) => BeadColor | undefined;

  // Viewport state (for auto-save)
  zoom: number;
  viewportX: number;
  viewportY: number;
  setZoom: (v: number) => void;
  setViewport: (x: number, y: number) => void;

  // Source image name
  projectName: string;
  setProjectName: (name: string) => void;

  // Source file tracking (for overwrite-on-save)
  sourceFile: string | null;
  setSourceFile: (f: string | null) => void;

  // Toast
  toast: string | null;
  showToast: (msg: string) => void;
  dismissToast: () => void;
}

export const useWorkshopStore = create<WorkshopState>((set, get) => ({
  canvas: {
    width: 50,
    height: 50,
    paletteId: 'perler',
    origin: { row: 0, col: 0 },
    freeMode: false,
    showGrid: true,
    showRulers: false,
    showBoardGuides: false,
    pegboardSize: { w: 29, h: 29 },
    backgroundColor: '#f8fafc',
  },
  cells: new Map(),
  colorTable: new Map(),
  activeColorId: null,
  zoom: 1,
  viewportX: 0,
  viewportY: 0,
  projectName: '未命名工坊项目',
  toast: null,

  initCanvas: async (w, h, paletteId, freeMode = false) => {
    const palette = await getPalette(paletteId);
    if (!palette) return;
    const colorTable = new Map<string, BeadColor>();
    for (const c of palette.colors) {
      colorTable.set(c.id, c);
    }
    const firstColor = palette.colors[0];
    set({
      canvas: {
        width: w,
        height: h,
        paletteId,
        origin: freeMode ? { row: Math.floor(h / 2), col: Math.floor(w / 2) } : { row: 0, col: 0 },
        freeMode,
        showGrid: true,
        showRulers: false,
        showBoardGuides: false,
        pegboardSize: palette.pegboardSize,
        backgroundColor: '#f8fafc',
      },
      cells: new Map(),
      colorTable,
      activeColorId: firstColor?.id || null,
      sourceFile: null,
      zoom: 1,
      viewportX: 0,
      viewportY: 0,
      projectName: '未命名工坊项目',
    });
  },

  setCell: (row, col, colorId) => {
    if (syncAndRebuild(row, col, colorId)) return;
    // Fallback: no active layer → direct update
    const key = `${row},${col}`;
    set((s) => {
      const next = new Map(s.cells);
      if (colorId === '_EMPTY' || colorId === '') {
        next.delete(key);
      } else {
        next.set(key, { row, col, colorId });
      }
      return { cells: next };
    });
  },

  setCells: (changes) => {
    if (syncCellsAndRebuild(changes)) return;
    set((s) => {
      const next = new Map(s.cells);
      for (const { row, col, colorId } of changes) {
        const key = `${row},${col}`;
        if (colorId === '_EMPTY' || colorId === '') {
          next.delete(key);
        } else {
          next.set(key, { row, col, colorId });
        }
      }
      return { cells: next };
    });
  },

  eraseCell: (row, col) => {
    if (syncEraseAndRebuild(row, col)) return;
    const key = `${row},${col}`;
    set((s) => {
      const next = new Map(s.cells);
      next.delete(key);
      return { cells: next };
    });
  },

  getCell: (row, col) => {
    const key = `${row},${col}`;
    const cell = get().cells.get(key);
    if (!cell) return null;
    return get().colorTable.get(cell.colorId) || null;
  },

  getCellColorId: (row, col) => {
    const key = `${row},${col}`;
    const cell = get().cells.get(key);
    return cell?.colorId || null;
  },

  expandCanvas: (direction, count) => {
    set((s) => {
      const { canvas } = s;
      const { width, height, origin } = canvas;
      let newCanvas = canvas;

      if (direction === 'bottom') {
        newCanvas = { ...canvas, height: height + count };
      } else if (direction === 'right') {
        newCanvas = { ...canvas, width: width + count };
      } else if (direction === 'top') {
        newCanvas = { ...canvas, height: height + count, origin: { row: origin.row + count, col: origin.col } };
      } else if (direction === 'left') {
        newCanvas = { ...canvas, width: width + count, origin: { row: origin.row, col: origin.col + count } };
      }
      return { canvas: newCanvas };
    });
    // Shift cells in layers for top/left expansions
    if (direction === 'top' || direction === 'left') {
      const { layers } = useLayerStore.getState();
      const dRow = direction === 'top' ? count : 0;
      const dCol = direction === 'left' ? count : 0;
      useLayerStore.setState({
        layers: layers.map((l) => {
          if (l.isReference) return l;
          const shifted = new Map<string, { row: number; col: number; colorId: string }>();
          for (const [key, cell] of l.cells) {
            const [r, c] = key.split(',').map(Number);
            shifted.set(`${r + dRow},${c + dCol}`, { row: r + dRow, col: c + dCol, colorId: cell.colorId });
          }
          return { ...l, cells: shifted };
        }),
      });
      // Rebuild composite cells
      const composite = useLayerStore.getState().buildComposite();
      useWorkshopStore.setState({ cells: composite });
    }
  },

  cropToContent: () => {
    const { canvas } = get();
    const composite = useLayerStore.getState().buildComposite();
    if (composite.size === 0) return;
    let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
    for (const [key] of composite) {
      const [r, c] = key.split(',').map(Number);
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
      if (c < minC) minC = c;
      if (c > maxC) maxC = c;
    }
    const dRow = minR, dCol = minC;
    // Shift cells in all layers
    const { layers } = useLayerStore.getState();
    useLayerStore.setState({
      layers: layers.map((l) => {
        if (l.isReference) return l;
        const shifted = new Map<string, { row: number; col: number; colorId: string }>();
        for (const [key, cell] of l.cells) {
          const [r, c] = key.split(',').map(Number);
          shifted.set(`${r - dRow},${c - dCol}`, { row: r - dRow, col: c - dCol, colorId: cell.colorId });
        }
        return { ...l, cells: shifted };
      }),
    });
    const newComposite = useLayerStore.getState().buildComposite();
    set({
      cells: newComposite,
      canvas: {
        ...canvas,
        width: Math.max(5, maxC - minC + 1),
        height: Math.max(5, maxR - minR + 1),
        origin: { row: canvas.origin.row + dRow, col: canvas.origin.col + dCol },
      },
    });
  },

  clearCanvas: () => {
    set((s) => ({ cells: new Map(), canvas: { ...s.canvas } }));
    // Also clear the active layer
    const { activeLayerId, layers } = useLayerStore.getState();
    if (activeLayerId) {
      useLayerStore.setState({
        layers: layers.map((l) => (l.id === activeLayerId ? { ...l, cells: new Map() } : l)),
      });
    }
  },

  addColorToTable: (color) => {
    set((s) => {
      const next = new Map(s.colorTable);
      next.set(color.id, color);
      return { colorTable: next };
    });
  },

  getColorFromTable: (colorId) => {
    return get().colorTable.get(colorId);
  },

  setZoom: (v) => set({ zoom: v }),
  setViewport: (x, y) => set({ viewportX: x, viewportY: y }),
  setProjectName: (name) => set({ projectName: name }),
  sourceFile: null,
  setSourceFile: (f) => set({ sourceFile: f }),
  showToast: (msg) => set({ toast: msg }),
  dismissToast: () => set({ toast: null }),
  autoSave: () => {
    const s = useWorkshopStore.getState();
    if (s.cells.size === 0) return;
    try {
      const ls = useLayerStore.getState();
      const data: any = {
        canvas: s.canvas, projectName: s.projectName, zoom: s.zoom,
        viewportX: s.viewportX, viewportY: s.viewportY,
        cells: Array.from(s.cells.entries()),
        colorTableIds: Array.from(s.colorTable.keys()),
        layers: ls.layers.map((l) => ({
          id: l.id, name: l.name, visible: l.visible, locked: l.locked,
          opacity: l.opacity, blendMode: l.blendMode, isReference: l.isReference,
          order: l.order,
          cells: Array.from(l.cells.values()).map((c) => ({ row: c.row, col: c.col, colorId: c.colorId })),
          imageDataBase64: (l as any).imageDataBase64 || null,
        })),
        activeLayerId: ls.activeLayerId,
      };
      localStorage.setItem('pingdou-workshop-autosave', JSON.stringify(data));
      try { window.electronAPI?.writeFileJson?.('__pingdou-workshop-autosave.json', data); } catch {}
    } catch {}
  },
  restoreAutosave: async () => {
    try {
      const raw = localStorage.getItem('pingdou-workshop-autosave');
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data.canvas || !data.cells) return false;
      const palette = await getPalette(data.canvas.paletteId || 'perler');
      if (!palette) return false;
      const colorTable = new Map<string, any>();
      for (const c of palette.colors) colorTable.set(c.id, c);
      const cells = new Map<string, { row: number; col: number; colorId: string }>(data.cells);
      set({
        canvas: data.canvas, cells, colorTable,
        projectName: data.projectName || '未命名工坊项目',
        zoom: data.zoom || 1, viewportX: data.viewportX || 0, viewportY: data.viewportY || 0,
        activeColorId: palette.colors[0]?.id || null,
      });
      // Restore layers
      if (data.layers && data.layers.length > 0) {
        const restoredLayers: Array<{ id: string; name: string; cells: Map<string, { row: number; col: number; colorId: string }>; visible: boolean; locked: boolean; opacity: number; blendMode: string; isReference: boolean; order: number }> = [];
        for (const sl of data.layers) {
          const lc = new Map<string, { row: number; col: number; colorId: string }>();
          for (const c of sl.cells || []) {
            lc.set(`${c.row},${c.col}`, { row: c.row, col: c.col, colorId: c.colorId });
          }
          restoredLayers.push({
            id: sl.id, name: sl.name, cells: lc,
            visible: sl.visible, locked: sl.locked,
            opacity: sl.opacity, blendMode: sl.blendMode,
            isReference: sl.isReference, order: sl.order,
          } as any);
        }
        useLayerStore.setState({ layers: restoredLayers as any, activeLayerId: data.activeLayerId || restoredLayers[0]?.id || '' });
      }
      try { localStorage.setItem('pingdou-workshop-resume', '1'); } catch {}
      return true;
    } catch { return false; }
  },
}));
