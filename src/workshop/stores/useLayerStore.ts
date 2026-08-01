import { create } from 'zustand';
import { v4 as uuid } from 'uuid';
import type { IWorkshopLayer, IReferenceLayer, WorkshopBlendMode } from '../types/layer';

interface LayerState {
  layers: IWorkshopLayer[];
  activeLayerId: string;

  addLayer: (name?: string) => string;
  removeLayer: (id: string) => void;
  duplicateLayer: (id: string) => string | null;
  setActiveLayer: (id: string) => void;
  setLayerVisibility: (id: string, visible: boolean) => void;
  setLayerLock: (id: string, locked: boolean) => void;
  setLayerOpacity: (id: string, opacity: number) => void;
  setLayerBlendMode: (id: string, mode: WorkshopBlendMode) => void;
  setLayerName: (id: string, name: string) => void;
  setLayerReference: (id: string, isReference: boolean) => void;
  moveLayerUp: (id: string) => void;
  moveLayerDown: (id: string) => void;
  mergeDown: (id: string) => void;
  mergeAllVisible: () => void;
  getActiveLayer: () => IWorkshopLayer | undefined;
  initDefaultLayer: () => void;
  addReferenceLayer: (name: string, imageDataBase64: string) => string;

  // Cell-level operations on a specific layer
  setLayerCell: (layerId: string, row: number, col: number, colorId: string) => void;
  eraseLayerCell: (layerId: string, row: number, col: number) => void;
  setLayerCells: (layerId: string, changes: Array<{ row: number; col: number; colorId: string }>) => void;

  // Composite all visible layers into a flat cell map
  buildComposite: () => Map<string, { row: number; col: number; colorId: string }>;
}

export const useLayerStore = create<LayerState>((set, get) => ({
  layers: [],
  activeLayerId: '',

  initDefaultLayer: () => {
    const id = uuid();
    const layer: IWorkshopLayer = {
      id,
      name: '图层 1',
      cells: new Map(),
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      isReference: false,
      order: 0,
    };
    set({ layers: [layer], activeLayerId: id });
  },

  addReferenceLayer: (name, imageDataBase64) => {
    const id = uuid();
    const order = get().layers.length;
    const refLayer = {
      id,
      name,
      cells: new Map(),
      visible: true,
      locked: true,
      opacity: 0.5,
      blendMode: 'normal' as WorkshopBlendMode,
      isReference: true,
      order,
      imageDataBase64,
      fitMode: 'fit' as const,
      imageScaleX: 1,
      imageScaleY: 1,
      imageOffsetX: 0,
      imageOffsetY: 0,
    } satisfies IReferenceLayer;
    set((s) => ({ layers: [...s.layers, refLayer as IWorkshopLayer], activeLayerId: id }));
    return id;
  },

  addLayer: (name) => {
    const id = uuid();
    const order = get().layers.length;
    const layer: IWorkshopLayer = {
      id,
      name: name || `图层 ${order + 1}`,
      cells: new Map(),
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      isReference: false,
      order,
    };
    set((s) => ({ layers: [...s.layers, layer], activeLayerId: id }));
    return id;
  },

  removeLayer: (id) => {
    const { layers } = get();
    if (layers.length <= 1) return;
    const idx = layers.findIndex((l) => l.id === id);
    if (idx === -1) return;
    const next = layers.filter((l) => l.id !== id);
    const newActive = get().activeLayerId === id
      ? next[Math.min(idx, next.length - 1)]?.id || ''
      : get().activeLayerId;
    set({ layers: next, activeLayerId: newActive });
  },

  duplicateLayer: (id) => {
    const layer = get().layers.find((l) => l.id === id);
    if (!layer) return null;
    const newId = uuid();
    const newCells = new Map<string, { row: number; col: number; colorId: string }>();
    for (const [k, v] of layer.cells) newCells.set(k, { ...v });
    const newLayer: IWorkshopLayer = {
      ...layer,
      id: newId,
      name: `${layer.name} 副本`,
      cells: newCells,
      order: get().layers.length,
    };
    set((s) => ({ layers: [...s.layers, newLayer], activeLayerId: newId }));
    return newId;
  },

  setActiveLayer: (id) => set({ activeLayerId: id }),

  setLayerVisibility: (id, visible) => set((s) => ({
    layers: s.layers.map((l) => (l.id === id ? { ...l, visible } : l)),
  })),

  setLayerLock: (id, locked) => set((s) => ({
    layers: s.layers.map((l) => (l.id === id ? { ...l, locked } : l)),
  })),

  setLayerOpacity: (id, opacity) => set((s) => ({
    layers: s.layers.map((l) => (l.id === id ? { ...l, opacity } : l)),
  })),

  setLayerBlendMode: (id, mode) => set((s) => ({
    layers: s.layers.map((l) => (l.id === id ? { ...l, blendMode: mode } : l)),
  })),

  setLayerName: (id, name) => set((s) => ({
    layers: s.layers.map((l) => (l.id === id ? { ...l, name } : l)),
  })),

  setLayerReference: (id, isReference) => set((s) => ({
    layers: s.layers.map((l) => {
      if (l.id !== id) return l;
      return { ...l, isReference, locked: true, opacity: isReference ? 0.35 : 1 };
    }),
  })),

  moveLayerUp: (id) => set((s) => {
    const idx = s.layers.findIndex((l) => l.id === id);
    if (idx >= s.layers.length - 1) return s;
    const next = [...s.layers];
    [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
    next[idx].order = idx;
    next[idx + 1].order = idx + 1;
    return { layers: next };
  }),

  moveLayerDown: (id) => set((s) => {
    const idx = s.layers.findIndex((l) => l.id === id);
    if (idx <= 0) return s;
    const next = [...s.layers];
    [next[idx], next[idx - 1]] = [next[idx - 1], next[idx]];
    next[idx].order = idx;
    next[idx - 1].order = idx - 1;
    return { layers: next };
  }),

  mergeDown: (id) => {
    const { layers } = get();
    const idx = layers.findIndex((l) => l.id === id);
    if (idx <= 0) return;
    const upper = layers[idx];
    const lower = layers[idx - 1];
    const merged = new Map(lower.cells);
    for (const [k, v] of upper.cells) merged.set(k, { ...v });
    const remaining = layers.filter((l) => l.id !== id);
    remaining[idx - 1] = { ...lower, cells: merged };
    set({ layers: remaining, activeLayerId: lower.id });
  },

  mergeAllVisible: () => set((s) => {
    const visible = s.layers.filter((l) => l.visible && !l.isReference);
    if (visible.length <= 1) return s;
    const merged = new Map<string, { row: number; col: number; colorId: string }>();
    for (const layer of visible) {
      for (const [k, v] of layer.cells) merged.set(k, { ...v });
    }
    const refOnly = s.layers.filter((l) => l.isReference || !l.visible);
    const base: IWorkshopLayer = {
      id: uuid(), name: '合并图层', cells: merged,
      visible: true, locked: false, opacity: 1,
      blendMode: 'normal', isReference: false, order: 0,
    };
    return { layers: [base, ...refOnly], activeLayerId: base.id };
  }),

  getActiveLayer: () => {
    const { layers, activeLayerId } = get();
    return layers.find((l) => l.id === activeLayerId);
  },

  setLayerCell: (layerId, row, col, colorId) => {
    set((s) => ({
      layers: s.layers.map((l) => {
        if (l.id !== layerId) return l;
        const next = new Map(l.cells);
        const key = `${row},${col}`;
        if (colorId === '_EMPTY' || colorId === '') {
          next.delete(key);
        } else {
          next.set(key, { row, col, colorId });
        }
        return { ...l, cells: next };
      }),
    }));
  },

  eraseLayerCell: (layerId, row, col) => {
    set((s) => ({
      layers: s.layers.map((l) => {
        if (l.id !== layerId) return l;
        const next = new Map(l.cells);
        next.delete(`${row},${col}`);
        return { ...l, cells: next };
      }),
    }));
  },

  setLayerCells: (layerId, changes) => {
    set((s) => ({
      layers: s.layers.map((l) => {
        if (l.id !== layerId) return l;
        const next = new Map(l.cells);
        for (const { row, col, colorId } of changes) {
          const key = `${row},${col}`;
          if (colorId === '_EMPTY' || colorId === '') {
            next.delete(key);
          } else {
            next.set(key, { row, col, colorId });
          }
        }
        return { ...l, cells: next };
      }),
    }));
  },

  buildComposite: () => {
    const { layers } = get();
    const composite = new Map<string, { row: number; col: number; colorId: string }>();
    // Iterate bottom-to-top (lower order first, higher order overwrites)
    const sorted = [...layers].sort((a, b) => a.order - b.order);
    for (const layer of sorted) {
      if (!layer.visible || layer.isReference) continue;
      for (const [key, cell] of layer.cells) {
        composite.set(key, { ...cell });
      }
    }
    return composite;
  },
}));
