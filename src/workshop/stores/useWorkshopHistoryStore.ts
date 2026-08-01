import { create } from 'zustand';

interface HistoryChange {
  key: string;        // "${row},${col}"
  prevColorId: string | null;  // null = was empty, '' = deleted
  newColorId: string | null;
}

interface HistoryEntry {
  changes: HistoryChange[];
  timestamp: number;
}

const MAX_HISTORY = 50;

interface WorkshopHistoryState {
  undoStack: HistoryEntry[];
  redoStack: HistoryEntry[];
  isUndoRedoing: boolean;

  pushState: (changes: HistoryChange[]) => void;
  undo: () => HistoryChange[] | null;
  redo: () => HistoryChange[] | null;
  clear: () => void;
  setIsUndoRedoing: (v: boolean) => void;
}

export const useWorkshopHistoryStore = create<WorkshopHistoryState>((set, get) => ({
  undoStack: [],
  redoStack: [],
  isUndoRedoing: false,

  pushState: (changes) => {
    if (get().isUndoRedoing) return;
    // Filter out no-ops
    const meaningful = changes.filter(
      (c) => c.prevColorId !== c.newColorId
    );
    if (meaningful.length === 0) return;
    set((s) => {
      const entry: HistoryEntry = {
        changes: meaningful,
        timestamp: Date.now(),
      };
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
    // Return reversed changes (swap prev and new)
    return entry.changes.map((c) => ({
      key: c.key,
      prevColorId: c.newColorId,
      newColorId: c.prevColorId,
    }));
  },

  redo: () => {
    const { redoStack } = get();
    if (redoStack.length === 0) return null;
    const entry = redoStack[redoStack.length - 1];
    set((s) => ({
      redoStack: s.redoStack.slice(0, -1),
      undoStack: [...s.undoStack, entry],
    }));
    return entry.changes.map((c) => ({
      key: c.key,
      prevColorId: c.prevColorId,
      newColorId: c.newColorId,
    }));
  },

  clear: () => set({ undoStack: [], redoStack: [] }),
  setIsUndoRedoing: (v) => set({ isUndoRedoing: v }),
}));
