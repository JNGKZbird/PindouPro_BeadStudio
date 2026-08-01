import { useProjectStore } from '@/store/useProjectStore';
import { useBeadCounter } from '@/hooks/useBeadCounter';

export function StatusBar() {
  const { pattern, stage, isProcessing, processingProgress, zoom, config } = useProjectStore();
  const { totalBeads, totalColors, boardsRequired } = useBeadCounter();

  return (
    <footer className="h-7 flex items-center gap-4 px-4 bg-surface-100 dark:bg-surface-950 border-t border-surface-200 dark:border-surface-700 text-xs text-surface-500 dark:text-surface-400">
      {stage === 'import' && (
        <span>导入图片开始创作</span>
      )}
      {isProcessing && (
        <span className="flex items-center gap-2">
          <span className="w-3 h-3 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
          处理中... {processingProgress}%
        </span>
      )}
      {stage === 'edit' && pattern && (
        <>
          <span>尺寸: <span className="text-surface-700 dark:text-surface-200">{config.width}×{config.height}</span></span>
          <span className="text-surface-300 dark:text-surface-600">|</span>
          <span>总珠子: <span className="text-surface-700 dark:text-surface-200">{totalBeads.toLocaleString()}</span></span>
          <span className="text-surface-300 dark:text-surface-600">|</span>
          <span>颜色: <span className="text-surface-700 dark:text-surface-200">{totalColors}</span></span>
          <span className="text-surface-300 dark:text-surface-600">|</span>
          <span>底板: <span className="text-surface-700 dark:text-surface-200">{boardsRequired.x}×{boardsRequired.y}={boardsRequired.total}块</span></span>
          <span className="text-surface-300 dark:text-surface-600">|</span>
          <span>调色板: <span className="text-surface-700 dark:text-surface-200">{pattern.config.paletteId}</span></span>
          <span className="flex-1" />
          <span>缩放: <span className="text-surface-700 dark:text-surface-200">{Math.round(zoom * 100)}%</span></span>
        </>
      )}
    </footer>
  );
}
