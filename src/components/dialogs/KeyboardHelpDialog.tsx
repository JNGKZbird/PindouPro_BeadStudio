import { X } from 'lucide-react';

interface Props { onClose: () => void; }

const SHORTCUTS = [
  { key: 'Ctrl+Z', desc: '撤销' },
  { key: 'Ctrl+Shift+Z / Ctrl+Y', desc: '重做' },
  { key: 'Ctrl+S', desc: '保存项目' },
  { key: 'Ctrl+O', desc: '打开项目' },
  { key: 'Ctrl+E', desc: '导出' },
  { key: 'Ctrl+滚轮', desc: '缩放画布' },
  { key: 'Ctrl+= / Ctrl+-', desc: '放大 / 缩小' },
  { key: 'Ctrl+0', desc: '重置缩放 100%' },
  { key: '鼠标拖拽', desc: '平移画布' },
  { key: '?', desc: '显示/隐藏快捷键帮助' },
  { key: 'Ctrl+V（导入页）', desc: '粘贴图片' },
];

export function KeyboardHelpDialog({ onClose }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-white dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-2xl shadow-2xl w-full max-w-sm p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-100">快捷键</h2>
          <button onClick={onClose} className="p-1 rounded-lg text-surface-400 dark:text-surface-500 hover:text-surface-700 dark:hover:text-surface-200 transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-1">
          {SHORTCUTS.map((s) => (
            <div key={s.key} className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-surface-800">
              <span className="text-sm text-surface-700 dark:text-surface-300">{s.desc}</span>
              <kbd className="px-2 py-0.5 text-xs rounded-md bg-surface-100 dark:bg-surface-700 text-surface-500 dark:text-surface-400 font-mono border border-surface-200 dark:border-surface-600">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          className="w-full mt-4 py-2 rounded-xl bg-surface-200 dark:bg-surface-700 text-surface-700 dark:text-surface-300 hover:bg-surface-300 dark:hover:bg-surface-600 transition-colors text-sm"
        >
          关闭
        </button>
      </div>
    </div>
  );
}
