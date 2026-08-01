import { useState, useEffect, useCallback } from 'react';
import { Check } from 'lucide-react';
import { useProjectStore } from '@/store/useProjectStore';
import { useHistoryStore } from '@/store/useHistoryStore';
import { useColorQuantizer } from '@/hooks/useColorQuantizer';
import { useImageProcessor } from '@/hooks/useImageProcessor';
import { getPalette, getFilteredUniversal, loadPalette } from '@/lib/palettes';
import type { PaletteBrand } from '@/types/palette';

const BRANDS = [
  { id: 'universal', name: '通用综合', count: '362色' },
  { id: 'artkal', name: 'Artkal S', count: '199色' },
  { id: 'artkal_c', name: 'Artkal C', count: '174色' },
  { id: 'perler', name: 'Perler', count: '105色' },
  { id: 'hama', name: 'Hama', count: '92色' },
  { id: 'nabbi', name: 'Nabbi', count: '33色' },
];

const SUB_BRANDS = ['artkal', 'artkal_c', 'perler', 'hama', 'nabbi'];

export function PaletteSelector() {
  const { config, updateConfig, pattern } = useProjectStore();
  const { pushState } = useHistoryStore();
  const { quantize } = useColorQuantizer();
  const { getProcessedImageData } = useImageProcessor();
  const [palette, setPalette] = useState<PaletteBrand | null>(null);
  const [showAll, setShowAll] = useState(false);
  // Which sub-brands are active in universal mode
  const [activeBrands, setActiveBrands] = useState<string[]>([...SUB_BRANDS]);

  useEffect(() => {
    loadPalette(config.paletteId, activeBrands).then(setPalette);
  }, [config.paletteId, activeBrands]);

  const handleChange = async (brandId: string) => {
    try {
      if (brandId === config.paletteId) return;
      if (pattern) pushState('config-change', config, pattern.cells);
      updateConfig({ paletteId: brandId });

      const imageData = getProcessedImageData();
      if (!imageData) return;

      const p = brandId === 'universal'
        ? await getFilteredUniversal(activeBrands)
        : await getPalette(brandId);
      if (!p || !p.colors?.length) return;

      const cells = await quantize(imageData, p.colors,
        config.ditherMode, config.ditherStrength,
        config.brightness, config.contrast, config.saturation);
      if (cells?.length) useProjectStore.getState().setPattern(cells);
    } catch (err: any) {
      console.error('PaletteSelector error:', err?.message || err);
    }
  };

  const toggleBrand = useCallback(async (brandId: string) => {
    const next = activeBrands.includes(brandId)
      ? activeBrands.filter(b => b !== brandId)
      : [...activeBrands, brandId];
    if (next.length === 0) return; // at least 1
    setActiveBrands(next);

    if (config.paletteId === 'universal') {
      const p = await getFilteredUniversal(next);
      if (!p?.colors?.length) return;
      const imageData = getProcessedImageData();
      if (!imageData) return;
      if (pattern) pushState('config-change', config, pattern.cells);
      const cells = await quantize(imageData, p.colors,
        config.ditherMode, config.ditherStrength,
        config.brightness, config.contrast, config.saturation);
      if (cells?.length) useProjectStore.getState().setPattern(cells);
    }
  }, [activeBrands, config, pattern, pushState, quantize, getProcessedImageData]);

  const selectAll = useCallback(() => setActiveBrands([...SUB_BRANDS]), []);
  const selectNone = useCallback(() => setActiveBrands(['artkal']), []); // keep at least 1

  const previewColors = palette ? (showAll ? palette.colors : palette.colors.slice(0, 24)) : [];

  return (
    <div className="space-y-2">
      {/* Brand select — horizontally scrollable */}
      <div className="flex gap-1 overflow-x-auto pb-1 -mr-3 pr-3 scrollbar-none">
        {BRANDS.map((b) => (
          <button
            key={b.id}
            onClick={() => handleChange(b.id)}
            className={`flex-shrink-0 px-2.5 py-1.5 text-xs rounded-lg border transition-all whitespace-nowrap
              ${config.paletteId === b.id
                ? 'border-primary-500 bg-primary-500/20 text-primary-300'
                : 'border-surface-200 dark:border-surface-700 text-surface-500 dark:text-surface-400 hover:border-surface-300 dark:hover:border-surface-500'
              }`}
          >
            <span className="font-medium">{b.name}</span>
            <span className="ml-1 text-[9px] opacity-60">{b.count}</span>
          </button>
        ))}
      </div>

      {/* Universal sub-brand filter */}
      {config.paletteId === 'universal' && (
        <div className="space-y-1.5 bg-surface-100 dark:bg-surface-800/50 rounded-lg p-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-surface-500 dark:text-surface-400">包含品牌</span>
            <div className="flex gap-1">
              <button onClick={selectAll}
                className="text-[9px] px-1.5 py-0.5 rounded bg-surface-200 dark:bg-surface-700 text-surface-500 dark:text-surface-400 hover:bg-surface-300 dark:hover:bg-surface-600">
                全选
              </button>
              <button onClick={selectNone}
                className="text-[9px] px-1.5 py-0.5 rounded bg-surface-200 dark:bg-surface-700 text-surface-500 dark:text-surface-400 hover:bg-surface-300 dark:hover:bg-surface-600">
                仅Artkal
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {SUB_BRANDS.map((bid) => {
              const active = activeBrands.includes(bid);
              const brand = BRANDS.find(b => b.id === bid);
              return (
                <button
                  key={bid}
                  onClick={() => toggleBrand(bid)}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] transition-all
                    ${active
                      ? 'bg-primary-500/20 border border-primary-500 text-primary-300'
                      : 'bg-surface-200 dark:bg-surface-700 border border-transparent text-surface-500 dark:text-surface-400'
                    }`}
                >
                  {active && <Check size={10} />}
                  {brand?.name || bid}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Current brand info */}
      {palette && (
        <div className="text-xs text-surface-500 dark:text-surface-400">
          {palette.name} · {palette.colors.length}色
        </div>
      )}

      {/* Color preview grid */}
      {palette && (
        <div className="flex flex-wrap gap-0.5">
          {previewColors.map((c) => (
            <div
              key={c.id}
              className="w-5 h-5 rounded-sm"
              style={{ backgroundColor: `rgb(${c.rgb[0]},${c.rgb[1]},${c.rgb[2]})` }}
              title={`${c.code} ${c.name}`}
            />
          ))}
          {palette.colors.length > 24 && (
            <button
              onClick={() => setShowAll(!showAll)}
              className="w-5 h-5 rounded-sm bg-surface-200 dark:bg-surface-700 flex items-center justify-center text-[8px] text-surface-500 dark:text-surface-400 hover:bg-surface-300 dark:hover:bg-surface-600"
            >
              {showAll ? '-' : '+'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
