import { useState, useEffect, useMemo } from 'react';
import { Search, ChevronDown, Pencil, Hand, MousePointer2, ZoomIn, Settings2, ChevronUp } from 'lucide-react';
import { useToolStore } from '../stores/useToolStore';
import { useWorkshopStore } from '../stores/useWorkshopStore';
import { getPalette } from '@/lib/palettes';
import type { PaletteBrand } from '@/types/palette';

const BRANDS: { id: string; name: string }[] = [
  { id: 'perler', name: 'Perler' },
  { id: 'hama', name: 'Hama' },
  { id: 'artkal', name: 'Artkal S' },
  { id: 'artkal_c', name: 'Artkal C' },
  { id: 'nabbi', name: 'Nabbi' },
  { id: 'universal', name: '通用综合' },
];

export function PaletteBrowser() {
  const canvas = useWorkshopStore((s) => s.canvas);
  const [brandId, setBrandId] = useState(canvas.paletteId || 'perler');
  const [palette, setPalette] = useState<PaletteBrand | null>(null);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [showSensitivity, setShowSensitivity] = useState(false);
  const [sortMode, setSortMode] = useState<'lightness' | 'code'>('lightness');

  const foregroundColor = useToolStore((s) => s.foregroundColor);
  const backgroundColor = useToolStore((s) => s.backgroundColor);
  const setForegroundColor = useToolStore((s) => s.setForegroundColor);
  const setBackgroundColor = useToolStore((s) => s.setBackgroundColor);
  const drawingMode = useToolStore((s) => s.drawingMode);
  const toggleDrawingMode = useToolStore((s) => s.toggleDrawingMode);
  const setDrawingMode = useToolStore((s) => s.setDrawingMode);
  const panSensitivity = useToolStore((s) => s.panSensitivity);
  const zoomSensitivity = useToolStore((s) => s.zoomSensitivity);
  const setOption = useToolStore((s) => s.setOption);
  const setTool = useToolStore((s) => s.setTool);

  useEffect(() => {
    getPalette(brandId).then((p) => {
      setPalette(p);
      if (p && p.colors.length > 0 && !foregroundColor) {
        setForegroundColor(p.colors[0]);
      }
    });
  }, [brandId]);

  useEffect(() => {
    if (!palette) return;
    for (const c of palette.colors) {
      useWorkshopStore.getState().addColorToTable(c);
    }
  }, [palette]);

  const categories = useMemo(() => {
    if (!palette) return [];
    const cats = new Set(palette.colors.map(c => c.category));
    return Array.from(cats).sort();
  }, [palette]);

  const filteredColors = useMemo(() => {
    if (!palette) return [];
    let colors = palette.colors;
    if (search.trim()) {
      const q = search.toLowerCase();
      colors = colors.filter(c =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q)
      );
    }
    if (categoryFilter) {
      colors = colors.filter(c => c.category === categoryFilter);
    }
    // Sort
    if (sortMode === 'lightness') {
      colors = [...colors].sort((a, b) => {
        const aL = 0.299 * a.rgb[0] + 0.587 * a.rgb[1] + 0.114 * a.rgb[2];
        const bL = 0.299 * b.rgb[0] + 0.587 * b.rgb[1] + 0.114 * b.rgb[2];
        return bL - aL;
      });
    } else {
      colors = [...colors].sort((a, b) => a.code.localeCompare(b.code));
    }
    return colors;
  }, [palette, search, categoryFilter, sortMode]);

  const fgHex = foregroundColor
    ? '#' + foregroundColor.rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
    : '#ccc';
  const bgHex = backgroundColor
    ? '#' + backgroundColor.rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
    : '#fff';

  const handleColorClick = (color: typeof palette.colors[0]) => {
    setForegroundColor(color);
    useWorkshopStore.setState({ activeColorId: color.id });
    setDrawingMode('draw');
    setTool('pen');
  };

  const handleColorRightClick = (e: React.MouseEvent, color: typeof palette.colors[0]) => {
    e.preventDefault();
    setBackgroundColor(color);
  };

  return (
    <div className="w-60 flex-shrink-0 bg-surface-50 dark:bg-surface-950 border-l border-surface-200 dark:border-surface-700 flex flex-col overflow-hidden">
      {/* Mode toggle */}
      <div className="p-2 border-b border-surface-200 dark:border-surface-700">
        <div
          onClick={toggleDrawingMode}
          className={`relative h-11 rounded-xl cursor-pointer transition-all duration-300 overflow-hidden
            ${drawingMode === 'draw'
              ? 'bg-primary-500/15 border-2 border-primary-500/40'
              : 'bg-amber-500/10 border-2 border-amber-500/30'}`}
        >
          <div
            className={`absolute top-1 h-9 w-[calc(50%-4px)] rounded-lg transition-all duration-300 ease-out
              ${drawingMode === 'draw'
                ? 'left-1 bg-primary-500 shadow-lg shadow-primary-500/30'
                : 'left-[calc(50%+2px)] bg-amber-500 shadow-lg shadow-amber-500/30'}`}
          />
          <div className="relative h-full flex items-center">
            <div className={`flex-1 flex items-center justify-center gap-1.5 z-10 transition-colors duration-300
              ${drawingMode === 'draw' ? 'text-white' : 'text-surface-600 dark:text-surface-400'}`}>
              <Pencil size={14} />
              <span className="text-[11px] font-semibold">绘制</span>
            </div>
            <div className={`flex-1 flex items-center justify-center gap-1.5 z-10 transition-colors duration-300
              ${drawingMode === 'pan' ? 'text-white' : 'text-surface-600 dark:text-surface-400'}`}>
              <Hand size={14} />
              <span className="text-[11px] font-semibold">移动</span>
            </div>
          </div>
        </div>

        {/* Sensitivity toggle button */}
        <div
          onClick={() => setShowSensitivity(!showSensitivity)}
          className={`mt-2 flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-[10px] cursor-pointer transition-colors select-none
            ${showSensitivity
              ? 'bg-primary-500/10 text-primary-500'
              : 'bg-surface-100 dark:bg-surface-800 text-surface-500 hover:text-surface-700 dark:hover:text-surface-300 hover:bg-surface-200 dark:hover:bg-surface-700'}`}
        >
          <Settings2 size={11} />
          <span className="flex-1">灵敏度调节</span>
          <span className="text-[9px] text-surface-400 tabular-nums">{panSensitivity}/{zoomSensitivity}</span>
          <ChevronUp
            size={11}
            className={`transition-transform duration-200 ${showSensitivity ? '' : 'rotate-180'}`}
          />
        </div>

        {/* Collapsible sensitivity sliders */}
        <div
          className={`grid transition-all duration-250 ease-out ${showSensitivity ? 'grid-rows-[1fr] opacity-100 mt-2' : 'grid-rows-[0fr] opacity-0 mt-0'}`}
        >
          <div className="overflow-hidden">
            <div className="space-y-2 px-0.5">
              <div>
                <div className="flex items-center justify-between text-[10px] text-surface-500 mb-0.5">
                  <span className="flex items-center gap-1"><MousePointer2 size={10} /> 平移</span>
                  <span className="tabular-nums text-surface-400">{panSensitivity}%</span>
                </div>
                <input
                  type="range" min={10} max={200} value={panSensitivity}
                  onChange={(e) => setOption('panSensitivity', Number(e.target.value))}
                  className="w-full h-1.5 rounded-full appearance-none bg-surface-200 dark:bg-surface-700 accent-primary-500 cursor-pointer"
                />
              </div>
              <div>
                <div className="flex items-center justify-between text-[10px] text-surface-500 mb-0.5">
                  <span className="flex items-center gap-1"><ZoomIn size={10} /> 缩放</span>
                  <span className="tabular-nums text-surface-400">{zoomSensitivity}%</span>
                </div>
                <input
                  type="range" min={10} max={200} value={zoomSensitivity}
                  onChange={(e) => setOption('zoomSensitivity', Number(e.target.value))}
                  className="w-full h-1.5 rounded-full appearance-none bg-surface-200 dark:bg-surface-700 accent-primary-500 cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Brand selector */}
      <div className="px-2 pt-2 pb-1">
        <div className="relative">
          <select
            value={brandId}
            onChange={(e) => {
              const id = e.target.value;
              setBrandId(id);
              useWorkshopStore.setState((s) => ({ canvas: { ...s.canvas, paletteId: id } }));
            }}
            className="w-full bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-lg px-2 py-1.5 text-xs text-surface-900 dark:text-surface-100 focus:border-primary-500 focus:outline-none appearance-none"
          >
            {BRANDS.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-surface-400 pointer-events-none" />
        </div>
      </div>

      {/* Search */}
      <div className="px-2 pb-1">
        <div className="relative">
          <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-surface-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索色号..."
            className="w-full pl-6 pr-2 py-1.5 text-[10px] rounded-lg bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 text-surface-900 dark:text-surface-100 focus:border-primary-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Category filter */}
      {categories.length > 0 && (
        <div className="px-2 pt-0.5 pb-1 flex items-center gap-1 flex-wrap">
          <button onClick={() => setCategoryFilter(null)}
            className={`px-2 py-1 text-[10px] rounded-full ${!categoryFilter ? 'bg-primary-500 text-white' : 'bg-surface-100 dark:bg-surface-800 text-surface-500'}`}>
            全部
          </button>
          {categories.map((cat) => (
            <button key={cat} onClick={() => setCategoryFilter(categoryFilter === cat ? null : cat)}
              className={`px-2 py-1 text-[10px] rounded-full truncate max-w-[80px] ${categoryFilter === cat ? 'bg-primary-500 text-white' : 'bg-surface-100 dark:bg-surface-800 text-surface-500'}`}>
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Sort mode */}
      <div className="px-2 pb-1 flex items-center gap-2">
        <span className="text-[9px] text-surface-500">排列</span>
        <button onClick={() => setSortMode('lightness')}
          className={`px-2.5 py-1 text-[10px] rounded-md transition-all
            ${sortMode === 'lightness' ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-800 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-700'}`}>
          ☀ 明暗
        </button>
        <button onClick={() => setSortMode('code')}
          className={`px-2.5 py-1 text-[10px] rounded-md transition-all
            ${sortMode === 'code' ? 'bg-primary-500 text-white shadow-sm' : 'bg-surface-100 dark:bg-surface-800 text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-700'}`}>
          # 编号
        </button>
      </div>

      {/* Color grid */}
      <div className="flex-1 overflow-y-auto p-2">
        <div className="grid grid-cols-5 gap-1">
          {filteredColors.map((color) => {
            const hex = '#' + color.rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
            const isFg = foregroundColor?.id === color.id;
            const isBg = backgroundColor?.id === color.id;
            return (
              <button
                key={color.id}
                onClick={() => handleColorClick(color)}
                onContextMenu={(e) => handleColorRightClick(e, color)}
                className={`relative w-full aspect-square rounded-md border-2 transition-all hover:scale-110 active:scale-95
                  ${isFg ? 'border-primary-500 ring-2 ring-primary-500/40 scale-105' : 'border-surface-200 dark:border-surface-700'}
                  ${isBg ? 'ring-1 ring-green-500/50' : ''}`}
                style={{ backgroundColor: hex }}
                title={`${color.code} ${color.name}`}
              >
                {isBg && (
                  <div className="absolute bottom-0 right-0 w-2 h-2 bg-green-500 rounded-tl-sm" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Foreground / Background indicators */}
      <div className="p-2 border-t border-surface-200 dark:border-surface-700 flex items-center gap-2">
        <div className="flex items-center gap-1.5 flex-1">
          <div className="w-5 h-5 rounded border border-surface-300 dark:border-surface-600 flex-shrink-0" style={{ backgroundColor: fgHex }} />
          <span className="text-[9px] text-surface-500 truncate">{foregroundColor?.code || '前景'}</span>
        </div>
        <button
          onClick={() => useToolStore.getState().swapColors()}
          className="text-[11px] text-surface-400 hover:text-surface-600 px-1 font-bold"
          title="交换前景/背景色 (X)"
        >
          ⇄
        </button>
        <div className="flex items-center gap-1.5 flex-1 justify-end">
          <span className="text-[9px] text-surface-500 truncate">{backgroundColor?.code || '背景'}</span>
          <div className="w-5 h-5 rounded border border-surface-300 dark:border-surface-600 flex-shrink-0" style={{ backgroundColor: bgHex }} />
        </div>
      </div>
    </div>
  );
}
