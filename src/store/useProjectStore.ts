// @author JNGKZbird
import { create } from 'zustand';
import type { PatternConfig, BeadCell, BeadColor, BeadStyle, DitherMode, AppStage, ColorCount } from '@/types/bead';
import type { BeadPattern } from '@/types/project';
import { DEFAULT_CONFIG } from '@/lib/constants';

interface ProjectState {
  // Workflow stage
  stage: AppStage;
  // Source image
  sourceImage: HTMLImageElement | null;
  sourceImageDataUrl: string | null;
  sourceImageName: string | null;
  // Pattern data
  pattern: BeadPattern | null;
  // Config
  config: PatternConfig;
  // Processing state
  isProcessing: boolean;
  processingProgress: number;
  // Viewport
  zoom: number;
  canvasWidth: number;
  canvasHeight: number;
  // Selected cell
  selectedCell: [number, number] | null;
  highlightedColorId: string | null;

  // Actions
  setSourceImage: (img: HTMLImageElement, dataUrl: string, name?: string) => void;
  updateConfig: (partial: Partial<PatternConfig>) => void;
  setPattern: (cells: BeadCell[][], colorCounts?: ColorCount[]) => void;
  setStage: (s: AppStage) => void;
  setIsProcessing: (v: boolean) => void;
  setProcessingProgress: (v: number) => void;
  setZoom: (v: number) => void;
  setCanvasSize: (w: number, h: number) => void;
  setSelectedCell: (cell: [number, number] | null) => void;
  setHighlightedColorId: (id: string | null) => void;
  clearAll: () => void;
  setConfig: (config: PatternConfig) => void;
  setSourceImageFromDataUrl: (dataUrl: string, name?: string) => void;
  setPatternFull: (pattern: BeadPattern) => void;
  toast: string | null;
  showToast: (msg: string) => void;
  dismissToast: () => void;
  autoSave: () => void;
  cameFromBlueprint: boolean;
  setCameFromBlueprint: (v: boolean) => void;
  confirmMsg: string | null;
  confirmResolve: ((v: boolean) => void) | null;
  showConfirm: (msg: string) => Promise<boolean>;
}

export const useProjectStore = create<ProjectState>((set) => ({
  stage: 'import',
  sourceImage: null,
  sourceImageDataUrl: null,
  sourceImageName: null,
  pattern: null,
  config: { ...DEFAULT_CONFIG },
  isProcessing: false,
  processingProgress: 0,
  zoom: 1,
  canvasWidth: 800,
  canvasHeight: 600,
  selectedCell: null,
  highlightedColorId: null,

  setSourceImage: (img, dataUrl, name) =>
    set({ sourceImage: img, sourceImageDataUrl: dataUrl, sourceImageName: name || null, pattern: null, stage: 'edit' }),

  updateConfig: (partial) =>
    set((s) => ({ config: { ...s.config, ...partial } })),

  setPattern: (cells, colorCounts) => {
    const config = useProjectStore.getState().config;
    const computeColorCounts = (): ColorCount[] => {
      if (colorCounts && colorCounts.length > 0) return colorCounts;
      const map = new Map<string, { color: BeadColor; count: number }>();
      for (const row of cells) {
        for (const cell of row) {
          const existing = map.get(cell.color.id);
          if (existing) { existing.count++; }
          else { map.set(cell.color.id, { color: cell.color, count: 1 }); }
        }
      }
      const total = cells.length * (cells[0]?.length || 0);
      return Array.from(map.values())
        .map(({ color, count }) => ({ color, count, percentage: (count / total) * 100 }))
        .sort((a, b) => b.count - a.count);
    };
    const counts = computeColorCounts();
    const totalBeads = cells.length * (cells[0]?.length || 0);
    const pw = config.pegboardSize.w;
    const ph = config.pegboardSize.h;
    const bx = Math.ceil(config.width / pw);
    const by = Math.ceil(config.height / ph);
    const pattern: BeadPattern = {
      config,
      cells,
      colorCounts: counts,
      totalBeads,
      totalColors: counts.length,
      boardsRequired: { x: bx, y: by, total: bx * by },
      previewUrl: '',
      sourceImageName: useProjectStore.getState().sourceImageName || '',
      createdAt: new Date().toISOString(),
    };
    set({ pattern });
  },

  setPatternFull: (pattern) => set({ pattern }),

  setStage: (stage) => set({ stage }),
  setIsProcessing: (v) => set({ isProcessing: v }),
  setProcessingProgress: (v) => set({ processingProgress: v }),
  setZoom: (v) => set({ zoom: v }),
  setCanvasSize: (w, h) => set({ canvasWidth: w, canvasHeight: h }),
  setSelectedCell: (cell) => set({ selectedCell: cell }),
  setHighlightedColorId: (id) => set({ highlightedColorId: id }),
  clearAll: () => set({
    stage: 'import', sourceImage: null, sourceImageDataUrl: null,
    sourceImageName: null, pattern: null, isProcessing: false,
    processingProgress: 0, zoom: 1, selectedCell: null, highlightedColorId: null,
  }),
  setConfig: (config) => set({ config }),
  getCroppedPattern: (): BeadPattern | null => {
    const s = get();
    if (!s.pattern?.cells) return null;
    const cells = s.pattern.cells;
    let minR = cells.length, maxR = 0, minC = cells[0]?.length || 0, maxC = 0;
    for (let r = 0; r < cells.length; r++) {
      for (let c = 0; c < cells[r].length; c++) {
        if (cells[r][c].color.id !== '_EMPTY') {
          if (r < minR) minR = r;
          if (r > maxR) maxR = r;
          if (c < minC) minC = c;
          if (c > maxC) maxC = c;
        }
      }
    }
    if (minR > maxR || minC > maxC) return s.pattern; // All empty
    const cropped: BeadCell[][] = [];
    for (let r = minR; r <= maxR; r++) {
      const row: BeadCell[] = [];
      for (let c = minC; c <= maxC; c++) {
        row.push({ ...cells[r][c], row: r - minR, col: c - minC });
      }
      cropped.push(row);
    }
    const totalBeads = cropped.flat().filter(c => c.color.id !== '_EMPTY').length;
    const uniqueColors = new Set(cropped.flat().filter(c => c.color.id !== '_EMPTY').map(c => c.color.id));
    return {
      ...s.pattern,
      cells: cropped,
      config: { ...s.pattern.config, width: cropped[0]?.length || 1, height: cropped.length },
      totalBeads,
      totalColors: uniqueColors.size,
    };
  },
  setSourceImageFromDataUrl: (dataUrl, name) => {
    const img = new Image();
    img.onload = () => set({ sourceImage: img, sourceImageDataUrl: dataUrl, sourceImageName: name || null, stage: 'edit' });
    img.src = dataUrl;
  },
  toast: null,
  showToast: (msg) => set({ toast: msg }),
  dismissToast: () => set({ toast: null }),
  dupDialog: null as { type: 'content' | 'name' } | null,
  _dupSaveAction: null as (() => void) | null,
  showDupDialog: (type: 'content' | 'name', onConfirm: () => void) => set({ dupDialog: { type }, _dupSaveAction: onConfirm }),
  dismissDupDialog: () => set({ dupDialog: null, _dupSaveAction: null }),
  // Workshop cell-level edits
  setWorkshopCell: (row: number, col: number, color: BeadColor) => {
    const s = get();
    if (!s.pattern?.cells) return;
    const cells = s.pattern.cells.map(r => [...r]);
    if (row >= 0 && row < cells.length && col >= 0 && col < cells[0].length) {
      cells[row][col] = { row, col, color };
    }
    const totalBeads = cells.flat().filter(c => c.color.id !== '_EMPTY').length;
    const uniqueColors = new Set(cells.flat().filter(c => c.color.id !== '_EMPTY').map(c => c.color.id));
    const pattern = { ...s.pattern, cells, totalBeads, totalColors: uniqueColors.size };
    set({ pattern });
  },
  setWorkshopCells: (changes: Array<{row: number; col: number; color: BeadColor}>) => {
    const s = get();
    if (!s.pattern?.cells) return;
    const cells = s.pattern.cells.map(r => [...r]);
    for (const { row, col, color } of changes) {
      if (row >= 0 && row < cells.length && col >= 0 && col < cells[0].length) {
        cells[row][col] = { row, col, color };
      }
    }
    const totalBeads = cells.flat().filter(c => c.color.id !== '_EMPTY').length;
    const uniqueColors = new Set(cells.flat().filter(c => c.color.id !== '_EMPTY').map(c => c.color.id));
    const pattern = { ...s.pattern, cells, totalBeads, totalColors: uniqueColors.size };
    set({ pattern });
  },
  expandWorkshopGrid: (direction: 'top' | 'bottom' | 'left' | 'right', count: number) => {
    const s = get();
    if (!s.pattern?.cells) return;
    const cells = s.pattern.cells.map(r => [...r]);
    const rows = cells.length;
    const cols = cells[0]?.length || 0;
    if (direction === 'bottom') {
      for (let i = 0; i < count; i++) {
        const row: BeadCell[] = [];
        for (let c = 0; c < cols; c++) row.push({ row: rows + i, col: c, color: EMPTY_COLOR });
        cells.push(row);
      }
    } else if (direction === 'right') {
      for (let r = 0; r < rows; r++) {
        for (let i = 0; i < count; i++) cells[r].push({ row: r, col: cols + i, color: EMPTY_COLOR });
      }
    } else if (direction === 'top') {
      for (let i = 0; i < count; i++) {
        const row: BeadCell[] = [];
        for (let c = 0; c < cols; c++) row.push({ row: 0, col: c, color: EMPTY_COLOR });
        cells.unshift(row);
      }
      // Reindex rows
      for (let r = 0; r < cells.length; r++) for (let c = 0; c < cells[r].length; c++) cells[r][c].row = r;
    } else if (direction === 'left') {
      for (let r = 0; r < rows; r++) {
        for (let i = 0; i < count; i++) cells[r].unshift({ row: r, col: 0, color: EMPTY_COLOR });
        for (let c = 0; c < cells[r].length; c++) cells[r][c].col = c;
      }
    }
    const newW = cells[0]?.length || cols;
    const newH = cells.length;
    const pattern = {
      ...s.pattern,
      cells,
      config: { ...s.pattern.config, width: newW, height: newH },
      totalBeads: s.pattern.totalBeads,
      totalColors: s.pattern.totalColors,
    };
    set({ pattern, config: { ...s.config, width: newW, height: newH } });
  },
  initWorkshopGrid: (w: number, h: number, paletteId: string, freeMode?: boolean) => {
    import('@/lib/palettes').then(({ getPalette }) => {
      getPalette(paletteId).then(palette => {
        if (!palette) return;
        const cells: BeadCell[][] = [];
        for (let r = 0; r < h; r++) {
          cells[r] = [];
          for (let c = 0; c < w; c++) {
            cells[r][c] = { row: r, col: c, color: EMPTY_COLOR };
          }
        }
        const origin = freeMode ? { row: Math.floor(h / 2), col: Math.floor(w / 2) } : null;
        const firstBrgb = palette.colors[0]?.rgb || [128,128,128];
        const config = { ...DEFAULT_CONFIG, workshopMode: true, workshopFreeMode: !!freeMode, workshopShowCoordinates: !!freeMode, workshopOrigin: origin, paletteId, width: w, height: h, workshopBrushRgb: firstBrgb as [number,number,number] };
        const pattern: BeadPattern = {
          config, cells, totalBeads: 0, totalColors: 0,
          sourceImageName: '未命名工坊图纸',
          createdAt: new Date().toISOString(),
        };
        set({ pattern, config, stage: 'workshop', highlightedColorId: palette.colors[0]?.id || null });
      });
    });
  },
  cameFromBlueprint: false,
  setCameFromBlueprint: (v) => set({ cameFromBlueprint: v }),
  confirmMsg: null,
  confirmResolve: null,
  showConfirm: (msg) => new Promise<boolean>((resolve) => {
    set({ confirmMsg: msg, confirmResolve: resolve });
  }),
  autoSave: () => {
    const s = useProjectStore.getState();
    if (!s.sourceImageDataUrl) return;
    // Skip if user explicitly saved or opened a blueprint within last 3 seconds
    try {
      const lastSaved = localStorage.getItem('pingdou-last-saved');
      if (lastSaved && Date.now() - Number(lastSaved) < 3000) return;
      const skipUntil = localStorage.getItem('pingdou-skip-autosave');
      if (skipUntil && Date.now() - Number(skipUntil) < 3000) return;
    } catch {}
    const data: any = {
      config: s.config,
      sourceImageBase64: s.sourceImageDataUrl,
      zoom: s.zoom,
      stage: s.stage,
      sourceImageName: s.sourceImageName,
    };
    if (s.pattern) data.pattern = s.pattern;
    try { localStorage.setItem('pingdou-autosave', JSON.stringify(data)); } catch {}
    // Also save to file for persistence
    try { window.electronAPI?.writeFileJson?.('__pingdou-autosave.json', data); } catch {}
  },
}));
