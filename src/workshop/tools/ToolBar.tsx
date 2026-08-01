import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Pencil, Brush, Eraser, PaintBucket, Square, Minus, SprayCan, MousePointer2, Wand2 } from 'lucide-react';
import { useToolStore } from '../stores/useToolStore';
import { useSelectionStore } from '../stores/useSelectionStore';
import type { WorkshopToolId } from '../types/tools';

interface ToolButton {
  id: WorkshopToolId;
  icon: React.ElementType;
  label: string;
  shortcut: string;
  category: string;
}

const TOOLS: ToolButton[] = [
  { id: 'pen', icon: Pencil, label: '铅笔', shortcut: 'P', category: 'draw' },
  { id: 'brush', icon: Brush, label: '画刷', shortcut: 'B', category: 'draw' },
  { id: 'eraser', icon: Eraser, label: '橡皮擦', shortcut: 'E', category: 'erase' },
  { id: 'fill', icon: PaintBucket, label: '油漆桶', shortcut: 'G', category: 'draw' },
  { id: 'line', icon: Minus, label: '直线', shortcut: 'L', category: 'shape' },
  { id: 'rectangle', icon: Square, label: '矩形', shortcut: 'R', category: 'shape' },
  { id: 'spray', icon: SprayCan, label: '喷枪', shortcut: 'A', category: 'draw' },
  { id: 'rect-select', icon: MousePointer2, label: '矩形选择', shortcut: 'M', category: 'select' },
  { id: 'magic-wand', icon: Wand2, label: '魔术棒', shortcut: 'W', category: 'select' },
];

const sliderCls = "flex-1 h-1 rounded-full appearance-none bg-surface-600 cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-500";

function ToolPopover({ toolId, buttonEl, onEnter, onLeave }: { toolId: WorkshopToolId; buttonEl: HTMLButtonElement | null; onEnter: () => void; onLeave: () => void }) {
  const brushSize = useToolStore((s) => s.brushSize);
  const brushShape = useToolStore((s) => s.brushShape);
  const tolerance = useToolStore((s) => s.tolerance);
  const lineWidth = useToolStore((s) => s.lineWidth);
  const sprayDensity = useToolStore((s) => s.sprayDensity);
  const sprayScatter = useToolStore((s) => s.sprayScatter);
  const setOption = useToolStore((s) => s.setOption);
  const setBrushSize = useToolStore((s) => s.setBrushSize);
  const [pos, setPos] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!buttonEl) return;
    const r = buttonEl.getBoundingClientRect();
    setPos({ top: r.top + 4, left: r.right + 8 });
  }, [buttonEl]);

  const content = (
    <div className="fixed z-[9999] p-2.5 bg-white dark:bg-surface-800 text-surface-700 dark:text-surface-200 rounded-lg shadow-xl min-w-[150px] border border-surface-200 dark:border-surface-700 animate-in fade-in zoom-in-95"
      style={{ top: pos.top, left: pos.left, animation: 'popoverIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)' }}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}>
      <div className="space-y-2">
        {/* Brush / Eraser: size (3-level, shared) */}
        {(toolId === 'brush' || toolId === 'eraser') && (
          <div>
            <span className="text-[10px] text-surface-500 dark:text-surface-400 block mb-1">大小</span>
            <div className="flex gap-1">
              {[1, 3, 5].map(v => (
                <button key={v}
                  onClick={() => setBrushSize(v)}
                  className={`flex-1 py-1 text-[10px] rounded border transition-colors
                    ${brushSize === v
                      ? 'border-primary-500 bg-primary-500/20 text-primary-500'
                      : 'border-surface-200 dark:border-surface-600 text-surface-500 dark:text-surface-400 hover:border-surface-400'}`}>
                  {v}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* Brush: shape */}
        {toolId === 'brush' && (
          <div>
            <span className="text-[10px] text-surface-500 dark:text-surface-400 block mb-0.5">形状</span>
            <select value={brushShape} onChange={e => setOption('brushShape', e.target.value)}
              className="w-full text-[11px] bg-surface-100 dark:bg-surface-700 border border-surface-200 dark:border-surface-600 rounded px-1.5 py-1 text-surface-700 dark:text-surface-200">
              <option value="square">方形</option>
              <option value="circle">圆形</option>
            </select>
          </div>
        )}
        {/* Fill / Magic-wand: tolerance */}
        {(toolId === 'fill' || toolId === 'magic-wand') && (
          <div>
            <div className="flex items-center justify-between mb-0.5">
              <span className="text-[10px] text-surface-500 dark:text-surface-400">容差</span>
              <span className="text-[11px] text-surface-600 dark:text-surface-300 tabular-nums font-medium">{tolerance}</span>
            </div>
            <input type="range" min="0" max="100" value={tolerance}
              onChange={e => setOption('tolerance', Number(e.target.value))} className={sliderCls} />
          </div>
        )}
        {/* Line: line width */}
        {toolId === 'line' && (
          <div>
            <div className="flex items-center justify-between mb-0.5">
              <span className="text-[10px] text-surface-500 dark:text-surface-400">线宽</span>
              <span className="text-[11px] text-surface-600 dark:text-surface-300 tabular-nums font-medium">{lineWidth}</span>
            </div>
            <input type="range" min="1" max="8" value={lineWidth}
              onChange={e => setOption('lineWidth', Number(e.target.value))} className={sliderCls} />
          </div>
        )}
        {/* Spray: density + scatter */}
        {toolId === 'spray' && (
          <>
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[10px] text-surface-500 dark:text-surface-400">密度</span>
                <span className="text-[11px] text-surface-600 dark:text-surface-300 tabular-nums font-medium">{sprayDensity}</span>
              </div>
              <input type="range" min="10" max="100" value={sprayDensity}
                onChange={e => setOption('sprayDensity', Number(e.target.value))} className={sliderCls} />
            </div>
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <span className="text-[10px] text-surface-500 dark:text-surface-400">散布</span>
                <span className="text-[11px] text-surface-600 dark:text-surface-300 tabular-nums font-medium">{sprayScatter}</span>
              </div>
              <input type="range" min="1" max="8" value={sprayScatter}
                onChange={e => setOption('sprayScatter', Number(e.target.value))} className={sliderCls} />
            </div>
          </>
        )}
      </div>
    </div>
  );
  return createPortal(content, document.body);
}

const toolsWithOptions = new Set<WorkshopToolId>(['brush', 'eraser', 'fill', 'magic-wand', 'line', 'spray']);
const toolsWithPopover = new Set<WorkshopToolId>([...toolsWithOptions, 'eyedropper']);

export function ToolBar() {
  const activeToolId = useToolStore((s) => s.activeToolId);
  const setTool = useToolStore((s) => s.setTool);
  const foregroundColor = useToolStore((s) => s.foregroundColor);
  const backgroundColor = useToolStore((s) => s.backgroundColor);
  const symmetryMode = useToolStore((s) => s.symmetryMode);
  const setOption = useToolStore((s) => s.setOption);
  const drawingMode = useToolStore((s) => s.drawingMode);
  const setDrawingMode = useToolStore((s) => s.setDrawingMode);
  const [hoveredTool, setHoveredTool] = useState<WorkshopToolId | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const buttonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const handleToolEnter = (id: WorkshopToolId) => {
    if (hoverTimer.current) { clearTimeout(hoverTimer.current); hoverTimer.current = null; }
    setHoveredTool(id);
  };
  const handleToolLeave = () => {
    hoverTimer.current = setTimeout(() => { setHoveredTool(null); hoverTimer.current = null; }, 150);
  };

  const symmetryIcons: Record<string, string> = {
    'none': '⊟',
    'horizontal': '⸻',
    'vertical': '┃',
    'quad': '╋',
    'radial-4': '⊕',
    'radial-8': '⊛',
  };

  const fgHex = foregroundColor
    ? '#' + foregroundColor.rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
    : '#cccccc';
  const bgHex = backgroundColor
    ? '#' + backgroundColor.rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')
    : '#ffffff';

  return (
    <div className="w-12 flex-shrink-0 bg-surface-100 dark:bg-surface-950 border-r border-surface-200 dark:border-surface-700 flex flex-col items-center py-2 gap-1 overflow-y-auto">
      {TOOLS.map((tool) => {
        const Icon = tool.icon;
        const isActive = activeToolId === tool.id;
        const showOptionsPopover = activeToolId === tool.id && toolsWithOptions.has(tool.id);
        return (
          <div key={tool.id} className="relative">
            <button
              ref={(el) => { if (el) buttonRefs.current.set(tool.id, el); else buttonRefs.current.delete(tool.id); }}
              onMouseEnter={() => handleToolEnter(tool.id)}
              onMouseLeave={handleToolLeave}
              onClick={() => {
                const next = activeToolId === tool.id ? 'pen' : tool.id;
                if (next !== activeToolId) useSelectionStore.getState().clearSelection();
                setTool(next);
                setDrawingMode('draw');
              }}
              className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all group
                ${isActive
                  ? 'bg-primary-500/20 text-primary-500 ring-1 ring-primary-500/50'
                  : 'text-surface-500 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-800 hover:text-surface-700 dark:hover:text-surface-200'
                } ${drawingMode === 'pan' ? 'opacity-50' : ''}`}
              title={`${tool.label} (${tool.shortcut})`}
            >
              <Icon size={18} />
              <div className="absolute left-14 top-1/2 -translate-y-1/2 z-40 px-2 py-1 bg-surface-800 text-white text-[10px] rounded whitespace-nowrap pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity">
                {tool.label} ({tool.shortcut})
              </div>
            </button>
            {showOptionsPopover && <ToolPopover toolId={tool.id} buttonEl={buttonRefs.current.get(tool.id) || null} onEnter={() => {}} onLeave={() => {}} />}
          </div>
        );
      })}

      {/* Symmetry toggle */}
      <div className="w-8 border-t border-surface-200 dark:border-surface-700 my-1" />
      <button
        onClick={() => {
          const modes = ['none', 'horizontal', 'vertical', 'quad', 'radial-4', 'radial-8'];
          const cur = symmetryMode;
          const idx = modes.indexOf(cur);
          setOption('symmetryMode', modes[(idx + 1) % modes.length]);
        }}
        className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all text-xs font-bold
          ${symmetryMode !== 'none'
            ? 'bg-primary-500/20 text-primary-500 ring-1 ring-primary-500/50'
            : 'text-surface-500 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-800'
          }`}
        title={`对称: ${symmetryMode} (S)`}
      >
        {symmetryIcons[symmetryMode] || '⊟'}
      </button>

      {/* Color indicators */}
      <div className="mt-auto flex flex-col items-center gap-1 pb-1">
        <div
          className="w-8 h-8 rounded-lg border-2 border-surface-300 dark:border-surface-600 cursor-pointer"
          style={{ backgroundColor: fgHex }}
          title={`前景色: ${foregroundColor?.code || '无'}`}
        />
        <div
          className="w-7 h-7 rounded-lg border-2 border-surface-300 dark:border-surface-600 cursor-pointer -mt-1"
          style={{ backgroundColor: bgHex }}
          title={`背景色: ${backgroundColor?.code || '无'}`}
        />
      </div>
    </div>
  );
}
