import { useState, useRef, useCallback } from 'react';
import { Copy, Eye, EyeOff, Grid, Type, Hash, Columns, Gauge, ZoomIn } from 'lucide-react';
import { useBeadCounter } from '@/hooks/useBeadCounter';
import { useProjectStore } from '@/store/useProjectStore';
import { AnimatedNumber } from '../common/AnimatedNumber';
import { rgbToHex } from '@/lib/color';
import type { ColorCount } from '@/types/bead';

export function ColorSummary() {
  const { colorCounts, totalBeads, getTextList } = useBeadCounter();
  const { config, updateConfig, highlightedColorId, setHighlightedColorId } = useProjectStore();
  const [sortBy, setSortBy] = useState<'count' | 'code' | 'name'>('count');
  const [copied, setCopied] = useState(false);
  const [hovered, setHovered] = useState<{ item: ColorCount; rect: DOMRect } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const sorted = [...colorCounts].sort((a, b) => {
    if (sortBy === 'count') return b.count - a.count;
    if (sortBy === 'code') return a.color.code.localeCompare(b.color.code);
    return a.color.name.localeCompare(b.color.name);
  });

  const handleCopy = () => {
    const text = getTextList();
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleMouseEnter = useCallback((item: ColorCount, e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setHovered({ item, rect });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setHovered(null);
  }, []);

  return (
    <div className="space-y-2 relative">
      {/* Display toggles */}
      <div className="flex flex-wrap gap-1">
        <ToggleBtn icon={Grid} label="网格" active={config.showGrid} onClick={() => updateConfig({ showGrid: !config.showGrid })} />
        <ToggleBtn icon={Type} label="标签" active={config.showColorLabels} onClick={() => updateConfig({ showColorLabels: !config.showColorLabels })} />
        <ToggleBtn icon={Columns} label="底板" active={config.showBoardGuides} onClick={() => updateConfig({ showBoardGuides: !config.showBoardGuides })} />
      </div>

      {/* Label settings — only when 标签 is enabled */}
      {config.showColorLabels && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-surface-500 w-10 flex-shrink-0">字号</span>
            <input type="range" min="2" max="14" value={config.labelFontSize || 7}
              onChange={e => updateConfig({ labelFontSize: Number(e.target.value) })}
              className="flex-1 h-1 rounded-full appearance-none bg-surface-200 dark:bg-surface-700 cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-500" />
            <span className="text-[10px] text-surface-500 w-6 text-right">{config.labelFontSize || 7}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-surface-500 w-10 flex-shrink-0">深浅</span>
            <input type="range" min="0" max="100" value={config.labelOpacity ?? 100}
              onChange={e => updateConfig({ labelOpacity: Number(e.target.value) })}
              className="flex-1 h-1 rounded-full appearance-none bg-surface-200 dark:bg-surface-700 cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5
                [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-500" />
            <span className="text-[10px] text-surface-500 w-8 text-right">{(config.labelOpacity ?? 100)}%</span>
          </div>
        </div>
      )}

      {/* Drag sensitivity */}
      <div className="flex items-center gap-2">
        <Gauge size={12} className="text-surface-500 flex-shrink-0" />
        <input
          type="range"
          min="10"
          max="200"
          value={Math.round((config.dragSensitivity || 1) * 100)}
          onChange={(e) => updateConfig({ dragSensitivity: Number(e.target.value) / 100 })}
          className="flex-1 h-1 rounded-full appearance-none bg-surface-200 dark:bg-surface-700 cursor-pointer
            [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5
            [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-500"
        />
        <span className="text-[10px] text-surface-500 w-8 text-right tabular-nums">
          {Math.round((config.dragSensitivity || 1) * 100)}%
        </span>
      </div>
      <div className="flex items-center gap-2">
        <ZoomIn size={12} className="text-surface-500 flex-shrink-0" />
        <input
          type="range"
          min="10"
          max="200"
          value={Math.round((config.zoomSensitivity || 1) * 100)}
          onChange={(e) => updateConfig({ zoomSensitivity: Number(e.target.value) / 100 })}
          className="flex-1 h-1 rounded-full appearance-none bg-surface-200 dark:bg-surface-700 cursor-pointer
            [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5
            [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-500"
        />
        <span className="text-[10px] text-surface-500 w-8 text-right tabular-nums">
          {Math.round((config.zoomSensitivity || 1) * 100)}%
        </span>
      </div>

      {/* Sort buttons */}
      <div className="flex gap-1">
        {(['count', 'code', 'name'] as const).map((key) => (
          <button
            key={key}
            onClick={() => setSortBy(key)}
            className={`flex-1 text-[10px] py-0.5 rounded transition-colors
              ${sortBy === key ? 'bg-primary-600 text-white' : 'bg-surface-200 dark:bg-surface-700 text-surface-500 dark:text-surface-400 hover:bg-surface-300 dark:hover:bg-surface-600'}`}
          >
            {key === 'count' ? '数量' : key === 'code' ? '色号' : '名称'}
          </button>
        ))}
      </div>

      {/* Color table */}
      <div ref={listRef} className="space-y-0.5">
        {sorted.map((cc) => {
          const hex = rgbToHex(cc.color.rgb[0], cc.color.rgb[1], cc.color.rgb[2]);
          const isHL = highlightedColorId === cc.color.id;
          const nameCN = cc.color.name.split(' / ')[0];
          return (
            <button
              key={cc.color.id}
              onClick={() => setHighlightedColorId(isHL ? null : cc.color.id)}
              onMouseEnter={(e) => handleMouseEnter(cc, e)}
              onMouseLeave={handleMouseLeave}
              className={`w-full flex items-center gap-2 px-2 py-1 rounded-lg text-xs transition-all
                ${isHL ? 'bg-primary-500/20 border border-primary-500' : 'hover:bg-surface-100 dark:hover:bg-surface-800 border border-transparent'}`}
            >
              <div
                className="w-4 h-4 rounded-sm flex-shrink-0 border border-surface-300 dark:border-surface-600"
                style={{ backgroundColor: hex }}
              />
              <span className="text-surface-700 dark:text-surface-300 w-10 flex-shrink-0 font-mono">{cc.color.code}</span>
              <span className="text-surface-400 dark:text-surface-500 truncate flex-1 text-left">{nameCN}</span>
              <span className="text-surface-700 dark:text-surface-300 tabular-nums flex-shrink-0">
                <AnimatedNumber value={cc.count} duration={600} />
              </span>
            </button>
          );
        })}
      </div>

      {/* Hover tooltip - rendered at root level to avoid clipping */}
      {hovered && (() => {
        const { item, rect } = hovered;
        const hex = rgbToHex(item.color.rgb[0], item.color.rgb[1], item.color.rgb[2]);
        const nameParts = item.color.name.split(' / ');
        const nameCN = nameParts[0];
        const nameEN = nameParts[1] || '';
        const rgbStr = `rgb(${item.color.rgb[0]}, ${item.color.rgb[1]}, ${item.color.rgb[2]})`;

        // Position tooltip above the hovered row, anchored to the left of the sidebar
        return (
          <div
            className="fixed z-[9999] pointer-events-none"
            style={{
              left: `${rect.left}px`,
              bottom: `${window.innerHeight - rect.top + 8}px`,
            }}
          >
            <div className="bg-surface-800 dark:bg-surface-750 border border-surface-600 dark:border-surface-500 rounded-xl px-3 py-2.5 shadow-2xl">
              <div className="flex items-center gap-3 mb-1.5">
                <div
                  className="w-10 h-10 rounded-lg border-2 border-white/20 flex-shrink-0"
                  style={{ backgroundColor: hex }}
                />
                <div>
                  <div className="text-base font-bold text-white">{item.color.code}</div>
                  <div className="text-[10px] text-surface-400 font-mono">{rgbStr}</div>
                </div>
              </div>
              <div className="text-sm text-surface-100 font-medium">{nameCN}</div>
              {nameEN && <div className="text-[10px] text-surface-400">{nameEN}</div>}
              <div className="flex items-center gap-2 mt-1 pt-1 border-t border-surface-700">
                <span className="text-[10px] text-surface-400">
                  数量: <span className="text-surface-200 font-medium">{item.count}</span>
                </span>
                <span className="text-[10px] text-surface-400">
                  占比: <span className="text-surface-200 font-medium">{item.percentage.toFixed(1)}%</span>
                </span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Total row */}
      <div className="flex items-center justify-between pt-2 border-t border-surface-200 dark:border-surface-700 text-xs">
        <span className="text-surface-500 dark:text-surface-400">
          {colorCounts.length}色
        </span>
        <span className="text-surface-700 dark:text-surface-200 font-medium tabular-nums">
          <AnimatedNumber value={totalBeads} duration={800} />
          颗
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 px-2 py-1 rounded bg-surface-200 dark:bg-surface-700 text-surface-500 dark:text-surface-400 hover:text-surface-700 dark:hover:text-surface-200 transition-colors"
        >
          <Copy size={10} />
          {copied ? '已复制' : '复制清单'}
        </button>
      </div>
    </div>
  );
}

function ToggleBtn({ icon: Icon, label, active, onClick }: {
  icon: typeof Eye; label: string; active: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] transition-all
        ${active ? 'bg-primary-500/30 text-primary-300' : 'bg-surface-200 dark:bg-surface-700 text-surface-400 dark:text-surface-500 hover:bg-surface-300 dark:hover:bg-surface-600'}`}
    >
      <Icon size={10} />
      {label}
    </button>
  );
}
