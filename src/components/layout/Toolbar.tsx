import {
  FolderOpen, Save, Undo2, Redo2, ZoomIn, ZoomOut, Maximize2, ArrowLeft,
  Download, HelpCircle, Sun, Moon, BookOpen, Minus, Square, Copy, X
} from 'lucide-react';
import { useProjectStore } from '@/store/useProjectStore';
import { useHistoryStore } from '@/store/useHistoryStore';
import { useState, useEffect } from 'react';

interface ToolbarProps {
  onSave: () => void;
  onOpen: () => void;
  onExport: () => void;
  onShowHelp: () => void;
}

export function Toolbar({ onSave, onOpen, onExport, onShowHelp }: ToolbarProps) {
  const { zoom, setZoom, stage, clearAll, setStage, cameFromBlueprint, setCameFromBlueprint } = useProjectStore();
  const { undo, redo, undoStack, redoStack, pushState } = useHistoryStore();
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    window.electronAPI?.getAppState('theme').then((saved) => {
      if (saved === 'light') setTheme('light');
    });
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    window.electronAPI?.setAppState('theme', next);
  };

  const handleUndo = () => {
    const entry = undo();
    if (entry) {
      useProjectStore.getState().setConfig(entry.config);
      if (entry.cells) {
        useProjectStore.getState().setPattern(entry.cells);
      }
    }
  };

  const handleRedo = () => {
    const entry = redo();
    if (entry) {
      useProjectStore.getState().setConfig(entry.config);
      if (entry.cells) {
        useProjectStore.getState().setPattern(entry.cells);
      }
    }
  };

  const btn = "p-2 rounded-lg text-surface-500 dark:text-surface-300 hover:text-surface-700 dark:hover:text-surface-100 hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors";
  const disabledBtn = "p-2 rounded-lg text-surface-300 dark:text-surface-700 cursor-not-allowed";

  return (
    <header className="h-12 flex items-center gap-1 px-3 bg-surface-100 dark:bg-surface-950 border-b border-surface-200 dark:border-surface-700">
      {/* Logo */}
      <div className="flex items-center gap-2 mr-2">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
          <span className="text-white text-xs font-bold">B</span>
        </div>
        <span className="text-sm font-semibold text-surface-900 dark:text-surface-100 hidden sm:inline">拼豆Pro</span>
      </div>

      {/* Back to bookshelf (when opened from blueprint) */}
      {cameFromBlueprint && (
        <button className="p-2 rounded-lg text-surface-500 dark:text-surface-300 hover:text-surface-700 dark:hover:text-surface-100 hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors"
          onClick={() => { setCameFromBlueprint(false); setStage('import'); }}
          title="返回主界面">
          <ArrowLeft size={18} />
        </button>
      )}

      <div className="w-px h-6 bg-surface-200 dark:bg-surface-700 mx-1" />

      {/* File operations */}
      <button className={btn} onClick={onOpen} title="打开项目 (Ctrl+O)">
        <FolderOpen size={18} />
      </button>
      <button className={btn} onClick={onSave} title="保存为蓝图 (Ctrl+S)" disabled={stage !== 'edit'}>
        <Save size={18} />
      </button>

      <div className="w-px h-6 bg-surface-200 dark:bg-surface-700 mx-1" />

      {/* Blueprint */}
      <button className={btn} onClick={() => setStage('blueprint')} title="蓝图">
        <BookOpen size={18} />
      </button>

      <div className="w-px h-6 bg-surface-200 dark:bg-surface-700 mx-1" />

      {/* Undo/redo */}
      <button className={undoStack.length > 0 ? btn : disabledBtn} onClick={handleUndo} title="撤销 (Ctrl+Z)">
        <Undo2 size={18} />
      </button>
      <button className={redoStack.length > 0 ? btn : disabledBtn} onClick={handleRedo} title="重做 (Ctrl+Shift+Z)">
        <Redo2 size={18} />
      </button>

      <div className="w-px h-6 bg-surface-200 dark:bg-surface-700 mx-1" />

      {/* Zoom */}
      <button className={btn} onClick={() => setZoom(Math.max(0.1, zoom - 0.25))} title="缩小 (Ctrl+-)">
        <ZoomOut size={18} />
      </button>
      <span className="text-xs text-surface-500 dark:text-surface-400 w-12 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
      <button className={btn} onClick={() => setZoom(Math.min(5, zoom + 0.25))} title="放大 (Ctrl+=)">
        <ZoomIn size={18} />
      </button>
      <button className={btn} onClick={() => setZoom(1)} title="重置缩放 (Ctrl+0)">
        <Maximize2 size={18} />
      </button>

      <div className="flex-1" />

      {/* Export */}
      <button className={btn} onClick={onExport} title="导出 (Ctrl+E)" disabled={stage !== 'edit'}>
        <Download size={18} />
      </button>

      {/* Help */}
      <button className={btn} onClick={onShowHelp} title="快捷键 (?)">
        <HelpCircle size={18} />
      </button>

      {/* Theme */}
      <button className={btn} onClick={toggleTheme} title="切换主题">
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      <div className="w-px h-6 bg-surface-200 dark:bg-surface-700 mx-1" />

      {/* Window controls */}
      <button className={btn} onClick={() => window.electronAPI?.minimizeWindow()} title="最小化">
        <Minus size={16} />
      </button>
      <button className={btn} onClick={() => window.electronAPI?.maximizeWindow()} title="最大化">
        <Square size={14} />
      </button>
      <button className="p-2 rounded-lg text-surface-500 dark:text-surface-300 hover:text-red-500 hover:bg-red-500/10 transition-colors"
        onClick={() => window.electronAPI?.closeWindow()} title="关闭">
        <X size={16} />
      </button>
    </header>
  );
}
