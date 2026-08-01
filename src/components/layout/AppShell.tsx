import { useCallback, useState, useEffect } from 'react';
import { useProjectStore } from '@/store/useProjectStore';
import { useHistoryStore } from '@/store/useHistoryStore';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { Toolbar } from './Toolbar';
import { StatusBar } from './StatusBar';
import { Sidebar } from '../panels/Sidebar';
import { BeadCanvas } from '../canvas/BeadCanvas';
import { ImageImport } from '../panels/ImageImport';
import { BlueprintPage } from '../blueprint/BlueprintPage';
import { ExportDialog } from '../dialogs/ExportDialog';
import { KeyboardHelpDialog } from '../dialogs/KeyboardHelpDialog';
import { saveProject, openProject } from '@/lib/project-io';

export function AppShell() {
  const stage = useProjectStore((s) => s.stage);
  const toast = useProjectStore((s) => s.toast);
  const dismissToast = useProjectStore((s) => s.dismissToast);
  const confirmMsg = useProjectStore((s) => s.confirmMsg);
  const confirmResolve = useProjectStore((s) => s.confirmResolve);
  const [showExport, setShowExport] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(dismissToast, 2500);
    const id = setTimeout(() => {
      window.addEventListener('click', dismissToast, { once: true });
      window.addEventListener('keydown', dismissToast, { once: true });
    }, 200);
    return () => { clearTimeout(t); clearTimeout(id); };
  }, [toast, dismissToast]);

  const handleSave = useCallback(async () => {
    const s = useProjectStore.getState();
    const name = s.pattern?.sourceImageName || '未命名';
    const ok = await saveProject();
    if (ok) {
      s.showToast(`蓝图"${name}"已保存`);
    }
  }, []);

  const handleOpen = useCallback(async () => { await openProject(); }, []);
  const handleExport = useCallback(() => setShowExport(true), []);
  const handleShowHelp = useCallback(() => setShowHelp(true), []);

  // Auto-save on state changes
  useEffect(() => {
    const unsub = useProjectStore.subscribe((state, prev) => {
      if (state.sourceImageDataUrl && (
        state.sourceImageDataUrl !== prev.sourceImageDataUrl ||
        state.config !== prev.config ||
        (state.pattern && state.pattern !== prev.pattern)
      )) state.autoSave();
    });
    return unsub;
  }, []);

  useKeyboardShortcuts(handleSave, handleOpen, handleExport, handleShowHelp);

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-white text-surface-900 dark:bg-surface-900 dark:text-surface-100">
      <Toolbar onSave={handleSave} onOpen={handleOpen} onExport={handleExport} onShowHelp={handleShowHelp} />
      <div className="flex flex-1 overflow-auto">
        {stage === 'import' ? (
          <main className="flex-1 flex items-start justify-center bg-surface-50 dark:bg-surface-900 overflow-auto py-8">
            <ImageImport />
          </main>
        ) : stage === 'blueprint' ? (
          <main className="flex-1 overflow-hidden"><BlueprintPage /></main>
        ) : (
          <>
            <main className="flex-1 relative overflow-hidden">
              <BeadCanvas />
            </main>
            <Sidebar />
          </>
        )}
      </div>
      <StatusBar />
      {confirmMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => { confirmResolve?.(false); useProjectStore.setState({ confirmMsg: null, confirmResolve: null }); }}>
          <div className="bg-white dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-2xl shadow-2xl p-6 max-w-sm w-full mx-4" onClick={e => e.stopPropagation()}>
            <p className="text-sm text-surface-700 dark:text-surface-300 mb-4">{confirmMsg}</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => { confirmResolve?.(false); useProjectStore.setState({ confirmMsg: null, confirmResolve: null }); }}
                className="px-4 py-2 rounded-lg border border-surface-200 dark:border-surface-700 text-surface-500 text-sm">取消</button>
              <button onClick={() => { confirmResolve?.(true); useProjectStore.setState({ confirmMsg: null, confirmResolve: null }); }}
                className="px-4 py-2 rounded-lg bg-primary-600 text-white text-sm">确认保存</button>
            </div>
          </div>
        </div>
      )}
      {showExport && <ExportDialog onClose={() => setShowExport(false)} mode="blueprint" />}
      {showHelp && <KeyboardHelpDialog onClose={() => setShowHelp(false)} />}
      {/* Duplicate / name-conflict dialog — local state, exact same pattern as ExportDialog */}
      {toast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[9999] px-6 py-3 rounded-xl bg-primary-500 text-white text-sm font-medium shadow-lg shadow-primary-500/30"
          onClick={e => e.stopPropagation()}>{toast}</div>
      )}
    </div>
  );
}
