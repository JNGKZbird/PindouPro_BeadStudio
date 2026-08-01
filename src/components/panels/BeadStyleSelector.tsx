import { Square, Circle, CircleDot } from 'lucide-react';
import { useProjectStore } from '@/store/useProjectStore';
import type { BeadStyle } from '@/types/bead';

const STYLES: { id: BeadStyle; label: string; icon: typeof Square; desc: string }[] = [
  { id: 'square', label: '方珠', icon: Square, desc: '经典像素风，彩色方块+网格线' },
  { id: 'round', label: '圆珠', icon: Circle, desc: '模拟真实珠子俯视效果' },
  { id: 'hollow-round', label: '中空圆珠', icon: CircleDot, desc: '省墨打印版，描边+标签' },
];

export function BeadStyleSelector() {
  const { config, updateConfig } = useProjectStore();

  const setStyle = (style: BeadStyle) => {
    updateConfig({ beadStyle: style });
    // Hollow-round forces color labels on
    if (style === 'hollow-round') {
      updateConfig({ showColorLabels: true });
    }
  };

  return (
    <div className="space-y-1.5">
      {STYLES.map((s) => {
        const Icon = s.icon;
        const active = config.beadStyle === s.id;
        return (
          <button
            key={s.id}
            onClick={() => setStyle(s.id)}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border transition-all text-left
              ${active
                ? 'border-primary-500 bg-primary-500/20 text-primary-700 dark:text-primary-200'
                : 'border-surface-200 dark:border-surface-700 text-surface-500 dark:text-surface-400 hover:border-surface-300 dark:hover:border-surface-500'
              }`}
          >
            <Icon size={18} className={active ? 'text-primary-400' : 'text-surface-400 dark:text-surface-500'} />
            <div>
              <div className="text-sm font-medium">{s.label}</div>
              <div className="text-[10px] text-surface-500">{s.desc}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
