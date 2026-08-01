import { create } from 'zustand';

interface SelectionBounds {
  minRow: number; minCol: number;
  maxRow: number; maxCol: number;
}

interface FloatingData {
  cells: Map<string, { row: number; col: number; colorId: string }>;
  bounds: { rows: number; cols: number };
}

interface SelectionState {
  selectedCells: Set<string>;
  selectionType: 'rectangle' | 'magic' | null;
  bounds: SelectionBounds | null;
  floating: boolean;
  floatingData: FloatingData | null;
  floatingOffset: { dRow: number; dCol: number };

  // Clipboard
  clipboard: FloatingData | null;

  // Actions
  setSelection: (keys: Set<string>, bounds: SelectionBounds, type: 'rectangle' | 'magic') => void;
  clearSelection: () => void;
  addToSelection: (keys: Set<string>, bounds: SelectionBounds) => void;
  removeFromSelection: (keys: Set<string>) => void;

  // Floating
  startFloating: (cells: Map<string, { row: number; col: number; colorId: string }>, bounds: { rows: number; cols: number }) => void;
  moveFloating: (dRow: number, dCol: number) => void;
  endFloating: () => void;
  cancelFloating: () => void;

  // Clipboard ops
  copySelection: (cells: Map<string, { row: number; col: number; colorId: string }>, bounds: { rows: number; cols: number }) => void;
  cutSelection: (cells: Map<string, { row: number; col: number; colorId: string }>, bounds: { rows: number; cols: number }) => void;
  pasteToFloating: () => void;
}

export const useSelectionStore = create<SelectionState>((set, get) => ({
  selectedCells: new Set(),
  selectionType: null,
  bounds: null,
  floating: false,
  floatingData: null,
  floatingOffset: { dRow: 0, dCol: 0 },
  clipboard: null,

  setSelection: (keys, bounds, type) => set({
    selectedCells: keys,
    bounds,
    selectionType: type,
    floating: false,
    floatingData: null,
  }),

  clearSelection: () => set({
    selectedCells: new Set(),
    bounds: null,
    selectionType: null,
    floating: false,
    floatingData: null,
  }),

  addToSelection: (keys, bounds) => set((s) => {
    const next = new Set(s.selectedCells);
    for (const k of keys) next.add(k);
    const oldBounds = s.bounds;
    const newBounds = oldBounds ? {
      minRow: Math.min(oldBounds.minRow, bounds.minRow),
      minCol: Math.min(oldBounds.minCol, bounds.minCol),
      maxRow: Math.max(oldBounds.maxRow, bounds.maxRow),
      maxCol: Math.max(oldBounds.maxCol, bounds.maxCol),
    } : bounds;
    return { selectedCells: next, bounds: newBounds };
  }),

  removeFromSelection: (keys) => set((s) => {
    const next = new Set(s.selectedCells);
    for (const k of keys) next.delete(k);
    // Recompute bounds
    let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
    for (const key of next) {
      const [r, c] = key.split(',').map(Number);
      if (r < minR) minR = r; if (r > maxR) maxR = r;
      if (c < minC) minC = c; if (c > maxC) maxC = c;
    }
    return {
      selectedCells: next,
      bounds: next.size > 0 ? { minRow: minR, minCol: minC, maxRow: maxR, maxCol: maxC } : null,
    };
  }),

  startFloating: (cells, bounds) => set({
    floating: true,
    floatingData: { cells, bounds },
    floatingOffset: { dRow: 0, dCol: 0 },
  }),

  moveFloating: (dRow, dCol) => set((s) => ({
    floatingOffset: { dRow: s.floatingOffset.dRow + dRow, dCol: s.floatingOffset.dCol + dCol },
  })),

  endFloating: () => {
    const { floatingData, floatingOffset } = get();
    if (!floatingData) return;
    // The caller handles applying cells, just clear state
    set({ floating: false, floatingData: null, floatingOffset: { dRow: 0, dCol: 0 } });
  },

  cancelFloating: () => set({
    floating: false, floatingData: null, floatingOffset: { dRow: 0, dCol: 0 },
  }),

  copySelection: (cells, bounds) => {
    const copy = new Map<string, { row: number; col: number; colorId: string }>();
    for (const [k, v] of cells) {
      copy.set(k, { ...v });
    }
    set({ clipboard: { cells: copy, bounds: { ...bounds } } });
  },

  cutSelection: (cells, bounds) => {
    const copy = new Map<string, { row: number; col: number; colorId: string }>();
    for (const [k, v] of cells) {
      copy.set(k, { ...v });
    }
    set({ clipboard: { cells: copy, bounds: { ...bounds } } });
  },

  pasteToFloating: () => {
    const { clipboard } = get();
    if (!clipboard) return;
    set({
      floating: true,
      floatingData: {
        cells: new Map(clipboard.cells),
        bounds: { ...clipboard.bounds },
      },
      floatingOffset: { dRow: 0, dCol: 0 },
    });
  },
}));
