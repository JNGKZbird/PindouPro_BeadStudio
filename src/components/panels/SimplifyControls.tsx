import { useProjectStore } from '@/store/useProjectStore';
import { useHistoryStore } from '@/store/useHistoryStore';
import { SIMPLIFY_THRESHOLDS } from '@/lib/constants';

const LEVEL_LABELS = [
  { label: '关闭', desc: '保留所有颜色' },
  { label: '轻度', desc: '合并 < 0.1% 的零星色' },
  { label: '中等', desc: '合并 < 0.3% 的稀少色' },
  { label: '较强', desc: '合并 < 0.8% 的小众色' },
  { label: '强力', desc: '合并 < 2% 的少量色' },
  { label: '极简', desc: '合并 < 5% 的次要色' },
];

export function SimplifyControls() {
  const { config, updateConfig, pattern } = useProjectStore();
  const { pushState } = useHistoryStore();

  const setLevel = (level: number) => {
    if (pattern) {
      pushState('config-change', config, pattern.cells);
    }
    updateConfig({ simplifyLevel: level });
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-6 gap-0.5">
        {LEVEL_LABELS.map((item, i) => (
          <button
            key={i}
            onClick={() => setLevel(i)}
            className={`px-1 py-1.5 text-[10px] rounded-lg border transition-all text-center
              ${config.simplifyLevel === i
                ? 'border-primary-500 bg-primary-500/20 text-primary-300'
                : 'border-surface-200 dark:border-surface-700 text-surface-500 dark:text-surface-400 hover:border-surface-300 dark:hover:border-surface-500'
              }`}
            title={`${item.label}: ${item.desc}`}
          >
            <div className="font-medium">{i === 0 ? '0' : i}</div>
            <div className="text-[8px] opacity-70">{item.label}</div>
          </button>
        ))}
      </div>
      <p className="text-[10px] text-surface-500 dark:text-surface-400">
        {LEVEL_LABELS[config.simplifyLevel].desc}
      </p>
    </div>
  );
}
