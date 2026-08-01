import { create } from 'zustand';
import type { HistoryEntry } from '@/types/project';
import type { PatternConfig, BeadCell } from '@/types/bead';

const MAX_HISTORY = 50;

interface HistoryState {
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
  pushState: (type: HistoryEntry['type'], config: PatternConfig, cells: BeadCell[][] | null) => void;
  undo: () => HistoryEntry | null;
  redo: () => HistoryEntry | null;
  clear: () => void;
}

export const useHistoryStore = create<HistoryState>((set, get) => ({
  undoStack: [],
  redoStack: [],

  pushState: (type, config, cells) => {
    set((s) => {
      const entry: HistoryEntry = { type, config: { ...config }, cells: cells ? cells.map(r => [...r]) : null, timestamp: Date.now() };
      const newUndo = [...s.undoStack, entry];
      if (newUndo.length > MAX_HISTORY) newUndo.shift();
      return { undoStack: newUndo, redoStack: [] };
    });
  },

  undo: () => {
    const { undoStack } = get();
    if (undoStack.length === 0) return null;
    const entry = undoStack[undoStack.length - 1];
    set((s) => ({
      undoStack: s.undoStack.slice(0, -1),
      redoStack: [...s.redoStack, entry],
    }));
    return entry;
  },

  redo: () => {
    const { redoStack } = get();
    if (redoStack.length === 0) return null;
    const entry = redoStack[redoStack.length - 1];
    set((s) => ({
      redoStack: s.redoStack.slice(0, -1),
      undoStack: [...s.undoStack, entry],
    }));
    return entry;
  },

  clear: () => set({ undoStack: [], redoStack: [] }),
}));
