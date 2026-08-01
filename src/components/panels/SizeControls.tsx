import { useState } from 'react';
import { Lock, Unlock, ArrowLeftRight } from 'lucide-react';
import { useProjectStore } from '@/store/useProjectStore';
import { useHistoryStore } from '@/store/useHistoryStore';
import { useColorQuantizer } from '@/hooks/useColorQuantizer';
import { useImageProcessor } from '@/hooks/useImageProcessor';
import { getPalette } from '@/lib/palettes';
import { simplifyPattern } from '@/lib/bead-pattern';
import { PRESET_SIZES, MIN_DIMENSION, MAX_DIMENSION, SIMPLIFY_THRESHOLDS } from '@/lib/constants';

export function SizeControls() {
  const { config, updateConfig, sourceImage, pattern } = useProjectStore();
  const { pushState } = useHistoryStore();
  const { quantize } = useColorQuantizer();
  const { getProcessedImageData } = useImageProcessor();
  const [locked, setLocked] = useState(true);
  const [aspectRatio, setAspectRatio] = useState(1);

  const updateSize = (w: number, h: number, saveHistory = true) => {
    const nw = Math.max(MIN_DIMENSION, Math.min(MAX_DIMENSION, Math.round(w)));
    const nh = Math.max(MIN_DIMENSION, Math.min(MAX_DIMENSION, Math.round(h)));
    if (saveHistory && pattern) {
      pushState('config-change', config, pattern.cells);
    }
    updateConfig({ width: nw, height: nh });
  };

  const handleWChange = (w: number) => {
    if (locked) {
      updateSize(w, Math.round(w / aspectRatio));
    } else {
      updateSize(w, config.height);
    }
  };

  const handleHChange = (h: number) => {
    if (locked) {
      updateSize(Math.round(h * aspectRatio), h);
    } else {
      updateSize(config.width, h);
    }
  };

  const toggleLock = () => {
    if (!locked && sourceImage) {
      setAspectRatio(config.width / Math.max(1, config.height));
    }
    setLocked(!locked);
  };

  const swapDimensions = () => {
    updateSize(config.height, config.width);
  };

  const boardW = config.pegboardSize.w;
  const boardH = config.pegboardSize.h;
  const bx = Math.ceil(config.width / boardW);
  const by = Math.ceil(config.height / boardH);

  const handleGenerate = async () => {
    const imageData = getProcessedImageData();
    if (!imageData) return;
    const palette = await getPalette(config.paletteId);
    if (!palette) return;

    const cells = await quantize(
      imageData,
      palette.colors,
      config.ditherMode,
      config.ditherStrength,
      config.brightness,
      config.contrast,
      config.saturation
    );

    // Apply simplification if level > 0
    const simplifyLevel = config.simplifyLevel || 0;
    const threshold = SIMPLIFY_THRESHOLDS[simplifyLevel] || 0;
    const finalCells = threshold > 0
      ? simplifyPattern(cells, palette.colors, threshold)
      : cells;

    useProjectStore.getState().setPattern(finalCells);
  };

  return (
    <div className="space-y-3">
      {/* Width/Height inputs */}
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <label className="text-[10px] text-surface-500 dark:text-surface-400 uppercase">宽度</label>
          <input
            type="number"
            value={config.width}
            min={MIN_DIMENSION}
            max={MAX_DIMENSION}
            onChange={(e) => handleWChange(Number(e.target.value))}
            className="w-full bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg px-2 py-1 text-sm text-surface-900 dark:text-surface-100 focus:border-primary-500 focus:outline-none"
          />
        </div>
        <button
          onClick={toggleLock}
          className={`p-1 mt-4 rounded-lg transition-colors ${locked ? 'text-primary-400' : 'text-surface-400 dark:text-surface-500'}`}
          title={locked ? '已锁定比例' : '未锁定比例'}
        >
          {locked ? <Lock size={14} /> : <Unlock size={14} />}
        </button>
        <div className="flex-1">
          <label className="text-[10px] text-surface-500 dark:text-surface-400 uppercase">高度</label>
          <input
            type="number"
            value={config.height}
            min={MIN_DIMENSION}
            max={MAX_DIMENSION}
            onChange={(e) => handleHChange(Number(e.target.value))}
            className="w-full bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg px-2 py-1 text-sm text-surface-900 dark:text-surface-100 focus:border-primary-500 focus:outline-none"
          />
        </div>
        <button
          onClick={swapDimensions}
          className="p-1 mt-4 rounded-lg text-surface-400 dark:text-surface-500 hover:text-surface-600 dark:hover:text-surface-300 transition-colors"
          title="交换宽高"
        >
          <ArrowLeftRight size={14} />
        </button>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-1">
        {PRESET_SIZES.map((preset) => (
          <button
            key={preset.label}
            onClick={() => updateSize(preset.w, preset.h)}
            className={`px-2 py-1 text-[10px] rounded-md border transition-colors
              ${config.width === preset.w && config.height === preset.h
                ? 'border-primary-500 bg-primary-500/20 text-primary-300'
                : 'border-surface-200 dark:border-surface-700 text-surface-500 dark:text-surface-400 hover:border-surface-300 dark:hover:border-surface-500'
              }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Board estimate */}
      <div className="text-xs text-surface-500 dark:text-surface-400">
        需要{' '}
        <span className="text-surface-700 dark:text-surface-200 font-medium">{bx}×{by}={bx * by}</span>
        {' '}块 {boardW}×{boardH} 底板
      </div>

      {/* Generate button */}
      <button
        onClick={handleGenerate}
        className="w-full py-2 rounded-lg bg-gradient-to-r from-primary-600 to-accent-600 text-white text-sm font-medium hover:from-primary-500 hover:to-accent-500 transition-all"
      >
        生成图纸
      </button>
    </div>
  );
}
