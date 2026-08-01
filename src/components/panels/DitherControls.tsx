import { useProjectStore } from '@/store/useProjectStore';
import { useHistoryStore } from '@/store/useHistoryStore';
import type { DitherMode } from '@/types/bead';

const DITHER_MODES: { id: DitherMode; label: string; desc: string }[] = [
  { id: 'none', label: '无抖动', desc: '最清晰色块' },
  { id: 'floyd-steinberg', label: 'Floyd-Steinberg', desc: '适合照片' },
  { id: 'atkinson', label: 'Atkinson', desc: '高对比度' },
  { id: 'ordered', label: '有序抖动', desc: '像素风格' },
];

export function DitherControls() {
  const { config, updateConfig, pattern } = useProjectStore();
  const { pushState } = useHistoryStore();

  const setMode = (mode: DitherMode) => {
    if (pattern) {
      pushState('config-change', config, pattern.cells);
    }
    updateConfig({ ditherMode: mode });
  };

  const setStrength = (v: number) => {
    if (pattern) {
      pushState('config-change', config, pattern.cells);
    }
    updateConfig({ ditherStrength: v });
  };

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-1">
        {DITHER_MODES.map((m) => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={`px-2 py-1.5 text-xs rounded-lg border transition-all text-left
              ${config.ditherMode === m.id
                ? 'border-primary-500 bg-primary-500/20 text-primary-300'
                : 'border-surface-200 dark:border-surface-700 text-surface-500 dark:text-surface-400 hover:border-surface-300 dark:hover:border-surface-500'
              }`}
          >
            <div className="font-medium">{m.label}</div>
          </button>
        ))}
      </div>

      {config.ditherMode !== 'none' && (
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className="text-[10px] text-surface-500 dark:text-surface-400">抖动强度</label>
            <span className="text-[10px] text-surface-400 tabular-nums">{Math.round(config.ditherStrength * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={Math.round(config.ditherStrength * 100)}
            onChange={(e) => setStrength(Number(e.target.value) / 100)}
            className="w-full h-1.5 bg-surface-200 dark:bg-surface-700 rounded-full appearance-none cursor-pointer
              [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-500 [&::-webkit-slider-thumb]:shadow-sm"
          />
        </div>
      )}

      <p className="text-[10px] text-surface-500">
        {DITHER_MODES.find(m => m.id === config.ditherMode)?.desc}
      </p>
    </div>
  );
}
