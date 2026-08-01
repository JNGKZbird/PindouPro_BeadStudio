import { useEffect } from 'react';
import { useProjectStore } from '@/store/useProjectStore';
import { useHistoryStore } from '@/store/useHistoryStore';

export function useKeyboardShortcuts(
  onSave?: () => void,
  onOpen?: () => void,
  onExport?: () => void,
  onShowHelp?: () => void,
) {
  const { zoom, setZoom } = useProjectStore();
  const { undo, redo, undoStack, redoStack } = useHistoryStore();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey;

      // Ctrl+Z: undo
      if (ctrl && !e.shiftKey && e.key === 'z') {
        e.preventDefault();
        const entry = undo();
        if (entry) {
          useProjectStore.getState().setConfig(entry.config);
          if (entry.cells) {
            useProjectStore.getState().setPattern(entry.cells);
          }
        }
        return;
      }

      // Ctrl+Shift+Z or Ctrl+Y: redo
      if ((ctrl && e.shiftKey && e.key === 'z') || (ctrl && e.key === 'y')) {
        e.preventDefault();
        const entry = redo();
        if (entry) {
          useProjectStore.getState().setConfig(entry.config);
          if (entry.cells) {
            useProjectStore.getState().setPattern(entry.cells);
          }
        }
        return;
      }

      // Ctrl+S: save
      if (ctrl && e.key === 's') {
        e.preventDefault();
        onSave?.();
        return;
      }

      // Ctrl+O: open
      if (ctrl && e.key === 'o') {
        e.preventDefault();
        onOpen?.();
        return;
      }

      // Ctrl+E: export
      if (ctrl && e.key === 'e') {
        e.preventDefault();
        onExport?.();
        return;
      }

      // ?: keyboard help
      if (e.key === '?' && !ctrl) {
        e.preventDefault();
        onShowHelp?.();
        return;
      }

      // Ctrl+= or Ctrl++: zoom in
      if (ctrl && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setZoom(Math.min(5, zoom + 0.1));
        return;
      }

      // Ctrl+-: zoom out
      if (ctrl && e.key === '-') {
        e.preventDefault();
        setZoom(Math.max(0.1, zoom - 0.1));
        return;
      }

      // Ctrl+0: reset zoom
      if (ctrl && e.key === '0') {
        e.preventDefault();
        setZoom(1);
        return;
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [zoom, setZoom, undo, redo, onSave, onOpen, onExport, onShowHelp]);

  return { canUndo: undoStack.length > 0, canRedo: redoStack.length > 0 };
}
