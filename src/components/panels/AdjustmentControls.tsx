import { useProjectStore } from '@/store/useProjectStore';
import { useHistoryStore } from '@/store/useHistoryStore';

export function AdjustmentControls() {
  const { config, updateConfig, pattern } = useProjectStore();
  const { pushState } = useHistoryStore();

  const adjust = (key: 'brightness' | 'contrast' | 'saturation', value: number) => {
    if (pattern) {
      pushState('config-change', config, pattern.cells);
    }
    updateConfig({ [key]: value });
  };

  return (
    <div className="space-y-3">
      <SliderControl
        label="亮度"
        value={config.brightness}
        min={-50}
        max={50}
        onChange={(v) => adjust('brightness', v)}
      />
      <SliderControl
        label="对比度"
        value={config.contrast}
        min={-50}
        max={50}
        onChange={(v) => adjust('contrast', v)}
      />
      <SliderControl
        label="饱和度"
        value={config.saturation}
        min={-50}
        max={50}
        onChange={(v) => adjust('saturation', v)}
      />
    </div>
  );
}

function SliderControl({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="flex justify-between items-center mb-1">
        <span className="text-[10px] text-surface-500 dark:text-surface-400 uppercase">{label}</span>
        <span className="text-[10px] text-surface-700 dark:text-surface-300 tabular-nums">{value}</span>
      </div>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-1 rounded-full appearance-none bg-surface-200 dark:bg-surface-700 cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-500
          [&::-webkit-slider-thumb]:cursor-pointer"
      />
    </div>
  );
}
