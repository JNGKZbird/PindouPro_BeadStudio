import { useRef, useEffect, useCallback, useState } from 'react';
import { Stage, Layer, Rect, Line, Text, Shape } from 'react-konva';
import type Konva from 'konva';
import { useProjectStore } from '@/store/useProjectStore';

export function BeadCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const { pattern, config, zoom, setZoom, highlightedColorId } = useProjectStore();

  // ── Workshop drawing (via Konva native events, not React props) ──
  const sourceImageDataUrl = useProjectStore((s) => s.sourceImageDataUrl);
  const [containerSize, setContainerSize] = useState({ w: 800, h: 600 });
  const [canvasHover, setCanvasHover] = useState<{
    cell: { color: { code: string; name: string; rgb: [number, number, number] } };
    mouseX: number; mouseY: number;
  } | null>(null);

  // Refs for momentum + ghost values (not reactive, stable across renders)
  const momentumRaf = useRef(0);
  const velocity = useRef({ x: 0, y: 0 });
  const lastDragPos = useRef({ x: 0, y: 0 });
  const centeredOnce = useRef(false);
  const lastHoverCellRef = useRef<string | null>(null);
  const gridMetricsRef = useRef({ offsetX: 0, offsetY: 0, gridW: 0, gridH: 0, cellSize: 0, rows: 0, cols: 0 });

  // ── Resize ──
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        setContainerSize({ w: Math.max(400, e.contentRect.width), h: Math.max(300, e.contentRect.height) });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── Compute grid metrics (stable ref, read by handlers without re-render) ──
  const computeGridMetrics = useCallback(() => {
    const p = useProjectStore.getState().pattern;
    const cfg = useProjectStore.getState().config;
    if (!p?.cells?.length) return null;
    const rows = p.cells.length;
    const cols = p.cells[0]?.length || 0;
    const ruleSize = cfg.showRowColNumbers ? 30 : 0;
    const cw = containerRef.current?.clientWidth || 800;
    const ch = containerRef.current?.clientHeight || 600;
    const cellSize = Math.max(4, Math.min(32,
      Math.floor(Math.min((cw - ruleSize - 60) / cols, (ch - ruleSize - 40) / rows))
    ));
    return {
      rows, cols, cellSize,
      gridW: cols * cellSize,
      gridH: rows * cellSize,
      offsetX: ruleSize + 30,
      offsetY: ruleSize + 10,
      ruleSize,
    };
  }, []);

  // ── Center grid once per pattern ──
  // Imperative via ref — no React state, no re-render, no batchDraw race
  useEffect(() => {
    if (!pattern?.cells?.length) { centeredOnce.current = false; return; }
    if (centeredOnce.current) return;
    const metrics = computeGridMetrics();
    if (!metrics) return;
    const stage = stageRef.current;
    if (!stage) return;
    const cw = containerRef.current?.clientWidth || 800;
    const ch = containerRef.current?.clientHeight || 600;
    const zoomVal = useProjectStore.getState().zoom;
    const cx = cw / 2 - (metrics.offsetX + metrics.gridW / 2) * zoomVal;
    const cy = ch / 2 - (metrics.offsetY + metrics.gridH / 2) * zoomVal;
    stage.position({ x: cx, y: cy });
    stage.batchDraw();
    centeredOnce.current = true;
  }, [pattern, computeGridMetrics]);

  // ── Momentum animation loop ──
  const stopMomentum = useCallback(() => {
    if (momentumRaf.current) { cancelAnimationFrame(momentumRaf.current); momentumRaf.current = 0; }
  }, []);

  const startMomentum = useCallback(() => {
    stopMomentum();
    const stage = stageRef.current;
    if (!stage) return;
    const friction = 0.90;
    const loop = () => {
      const metrics = computeGridMetrics();
      if (!metrics) return;
      velocity.current.x *= friction;
      velocity.current.y *= friction;
      if (Math.abs(velocity.current.x) < 0.1 && Math.abs(velocity.current.y) < 0.1) {
        const cw = containerRef.current?.clientWidth || 800;
        const ch = containerRef.current?.clientHeight || 600;
        const zoomVal = useProjectStore.getState().zoom;
        const centerX = cw / 2 - (metrics.offsetX + metrics.gridW / 2) * zoomVal;
        const centerY = ch / 2 - (metrics.offsetY + metrics.gridH / 2) * zoomVal;
        const rangeX = metrics.gridW * zoomVal * 0.5;
        const rangeY = metrics.gridH * zoomVal * 0.5;
        const sx = stage.x(), sy = stage.y();
        const ox = sx < centerX - rangeX || sx > centerX + rangeX;
        const oy = sy < centerY - rangeY || sy > centerY + rangeY;
        if (ox || oy) {
          const tgtX = ox ? centerX : sx;
          const tgtY = oy ? centerY : sy;
          const t0 = performance.now();
          const x0 = sx, y0 = sy;
          const snap = (t: number) => {
            const p = Math.min(1, (t - t0) / 400);
            const e = 1 - Math.pow(1 - p, 3);
            stage.x(x0 + (tgtX - x0) * e);
            stage.y(y0 + (tgtY - y0) * e);
            stage.batchDraw();
            if (p < 1) momentumRaf.current = requestAnimationFrame(snap);
          };
          momentumRaf.current = requestAnimationFrame(snap);
        }
        return;
      }
      stage.x(stage.x() + velocity.current.x);
      stage.y(stage.y() + velocity.current.y);
      stage.batchDraw();
      momentumRaf.current = requestAnimationFrame(loop);
    };
    momentumRaf.current = requestAnimationFrame(loop);
  }, [stopMomentum, computeGridMetrics]);

  useEffect(() => () => stopMomentum(), [stopMomentum]);

  // ── Mouse hover (stable, no stage mutation) ──
  const handleMouseMove = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    const p = useProjectStore.getState().pattern;
    if (!p?.cells?.length) { setCanvasHover(null); lastHoverCellRef.current = null; return; }
    const stage = stageRef.current;
    const container = containerRef.current;
    if (!stage || !container) return;
    const rect = container.getBoundingClientRect();
    const lx = (e.evt.clientX - rect.left - stage.x()) / stage.scaleX();
    const ly = (e.evt.clientY - rect.top - stage.y()) / stage.scaleY();
    const m = computeGridMetrics();
    if (!m) return;
    const col = Math.floor((lx - m.offsetX) / m.cellSize);
    const row = Math.floor((ly - m.offsetY) / m.cellSize);
    if (row >= 0 && row < m.rows && col >= 0 && col < m.cols) {
      const cell = p.cells[row][col];
      if (cell.color.id === '_EMPTY') { setCanvasHover(null); lastHoverCellRef.current = null; return; }
      const key = `${row}-${col}`;
      if (lastHoverCellRef.current !== key) {
        lastHoverCellRef.current = key;
        setCanvasHover({ cell: { color: cell.color }, mouseX: e.evt.clientX, mouseY: e.evt.clientY });
      } else {
        setCanvasHover(prev => prev ? { ...prev, mouseX: e.evt.clientX, mouseY: e.evt.clientY } : prev);
      }
    } else if (lastHoverCellRef.current !== null) {
      lastHoverCellRef.current = null;
      setCanvasHover(null);
    }
  }, [computeGridMetrics]);

  // ── Drag handlers ──
  const boundFunc = useCallback((pos: { x: number; y: number }) => {
    const s = stageRef.current;
    if (!s) return pos;
    const sens = (useProjectStore.getState().config.dragSensitivity || 1);
    const dx = pos.x - s.x();
    const dy = pos.y - s.y();
    lastDragPos.current = { x: s.x(), y: s.y() };
    return {
      x: s.x() + dx * sens,
      y: s.y() + dy * sens,
    };
  }, []);

  const onDragEnd = useCallback(() => {
    const s = stageRef.current;
    if (s) {
      velocity.current = { x: s.x() - lastDragPos.current.x, y: s.y() - lastDragPos.current.y };
      lastDragPos.current = { x: s.x(), y: s.y() };
    }
    startMomentum();
  }, [startMomentum]);

  // ── Zoom with momentum ──
  const zoomVelocity = useRef(0);
  const zoomTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zoomMomentumRaf = useRef(0);

  const applyZoom = useCallback((stage: Konva.Stage, direction: number, steps: number, syncState: boolean) => {
    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const pct = Math.round(oldScale * 100);
    const newPct = Math.max(10, Math.min(800, pct + direction * steps));
    const newScale = newPct / 100;
    if (syncState) setZoom(newScale);
    const anchor = { x: (pointer.x - stage.x()) / oldScale, y: (pointer.y - stage.y()) / oldScale };
    stage.scale({ x: newScale, y: newScale });
    stage.position({ x: pointer.x - anchor.x * newScale, y: pointer.y - anchor.y * newScale });
    stage.batchDraw();
  }, [setZoom]);

  const handleWheel = useCallback((e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const dir = e.evt.deltaY < 0 ? 1 : -1;
    const zs = useProjectStore.getState().config.zoomSensitivity || 1;
    const steps = Math.max(1, Math.round(Math.abs(e.evt.deltaY) / 20 * zs));
    applyZoom(stage, dir, steps, true);

    zoomVelocity.current += dir * Math.min(4, steps);
    zoomVelocity.current = Math.max(-6, Math.min(6, zoomVelocity.current));

    if (zoomTimer.current) clearTimeout(zoomTimer.current);
    if (zoomMomentumRaf.current) cancelAnimationFrame(zoomMomentumRaf.current);

    zoomTimer.current = setTimeout(() => {
      const stage2 = stageRef.current;
      const v = Math.abs(zoomVelocity.current);
      if (!stage2 || v < 0.3) { zoomVelocity.current = 0; return; }
      const loop = () => {
        const s3 = stageRef.current;
        const av = Math.abs(zoomVelocity.current);
        if (!s3 || av < 0.1) { setZoom(s3.scaleX()); zoomVelocity.current = 0; return; }
        const st = Math.max(1, Math.round(av));
        applyZoom(s3, zoomVelocity.current > 0 ? 1 : -1, st, false);
        zoomVelocity.current *= 0.75;
        zoomMomentumRaf.current = requestAnimationFrame(loop);
      };
      zoomMomentumRaf.current = requestAnimationFrame(loop);
    }, 120);
  }, [applyZoom, setZoom]);

  useEffect(() => () => {
    if (zoomTimer.current) clearTimeout(zoomTimer.current);
    if (zoomMomentumRaf.current) cancelAnimationFrame(zoomMomentumRaf.current);
  }, []);

  // ── Early return: import stage ──
  if (!pattern?.cells?.length) {
    return (
      <div ref={containerRef} className="w-full h-full flex items-center justify-center bg-white dark:bg-surface-900">
        {sourceImageDataUrl ? (
          <div className="relative">
            <img src={sourceImageDataUrl} alt="preview"
              className="max-w-full max-h-full object-contain opacity-60"
              style={{ maxWidth: containerSize.w - 40, maxHeight: containerSize.h - 40 }} />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="bg-white/80 dark:bg-surface-900/80 px-6 py-3 rounded-xl border border-surface-200 dark:border-surface-700">
                <p className="text-surface-700 dark:text-surface-300 text-sm">在右侧面板调整参数后</p>
                <p className="text-primary-500 text-sm font-medium">点击"生成图纸"</p>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-surface-400 dark:text-surface-500 text-sm">导入图片开始创作</p>
        )}
      </div>
    );
  }

  // ── Grid metrics for this render ──
  const m = computeGridMetrics();
  if (!m) {
    return <div ref={containerRef} className="w-full h-full bg-white dark:bg-surface-900" />;
  }
  gridMetricsRef.current = m;
  const { rows, cols, cellSize, gridW, gridH, offsetX, offsetY } = m;
  const beadCells = pattern.cells;
  const gap = config.beadStyle === 'square' ? 1 : 1.5;
  const showLabels = config.showColorLabels;
  const labelsVisible = showLabels && cellSize >= 4;
  const labelFontSize = config.labelFontSize || 7;
  const labelOpacity = (config.labelOpacity ?? 100) / 100;
  const beadStyle = config.beadStyle;
  const showGrid = config.showGrid;
  return (
    <div ref={containerRef} className="w-full h-full overflow-hidden bg-white dark:bg-surface-900">
      <Stage
        ref={stageRef}
        width={containerSize.w}
        height={containerSize.h}
        scaleX={zoom}
        scaleY={zoom}
        onWheel={handleWheel}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setCanvasHover(null)}
        onClick={() => {
          const stage = stageRef.current;
          if (!stage) return;
          const pos = stage.getPointerPosition();
          if (!pos) return;
          const m = computeGridMetrics();
          if (!m) return;
          const tx = (pos.x - stage.x()) / stage.scaleX();
          const ty = (pos.y - stage.y()) / stage.scaleY();
          const col = Math.floor((tx - m.offsetX) / m.cellSize);
          const row = Math.floor((ty - m.offsetY) / m.cellSize);
          const p = useProjectStore.getState().pattern;
          if (!p?.cells?.[row]?.[col]) return;
          const cellColor = p.cells[row][col].color;
          if (cellColor.id === '_EMPTY') return;
          const curHL = useProjectStore.getState().highlightedColorId;
          useProjectStore.getState().setHighlightedColorId(curHL === cellColor.id ? null : cellColor.id);
        }}
        draggable
        dragBoundFunc={boundFunc}
        onDragStart={() => {
          stopMomentum();
          const s = stageRef.current;
          if (s) lastDragPos.current = { x: s.x(), y: s.y() };
        }}
        onDragEnd={onDragEnd}
      >
        {/* Bead grid as single Shape */}
        <Layer>
          <Shape
            x={offsetX} y={offsetY} width={gridW} height={gridH}
            listening={false}
            sceneFunc={(ctx) => {
              ctx.fillStyle = '#f8fafc';
              ctx.fillRect(0, 0, gridW, gridH);
              for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                  const { color } = beadCells[r][c];
                  if (color.id === '_EMPTY') continue;
                  const isDimmed = highlightedColorId && color.id !== highlightedColorId;
                  const x = c * cellSize, y = r * cellSize;
                  const [cr, cg, cb] = color.rgb;
                  const hex = '#' + [cr, cg, cb].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
                  ctx.save();
                  if (isDimmed) ctx.globalAlpha = 0.35;
                  if (beadStyle === 'square') {
                    ctx.fillStyle = hex;
                    ctx.fillRect(x + gap / 2, y + gap / 2, cellSize - gap, cellSize - gap);
                  } else if (beadStyle === 'round') {
                    const cx = x + cellSize / 2, cy = y + cellSize / 2;
                    const radius = (cellSize - gap) * 0.42;
                    ctx.fillStyle = hex;
                    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = `rgb(${Math.max(0,cr-30)},${Math.max(0,cg-30)},${Math.max(0,cb-30)})`;
                    ctx.lineWidth = 1; ctx.stroke();
                  } else {
                    const cx = x + cellSize / 2, cy = y + cellSize / 2;
                    const radius = (cellSize - gap) * 0.42;
                    ctx.fillStyle = '#f5f0e8';
                    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = hex; ctx.lineWidth = 1.5; ctx.stroke();
                  }
                  ctx.restore();
                }
              }
              if (showGrid) {
                for (let r = 0; r <= rows; r++) {
                  const y = r * cellSize;
                  ctx.strokeStyle = r % 10 === 0 ? '#94a3b8' : '#cbd5e1';
                  ctx.lineWidth = r % 10 === 0 ? 1.5 : 0.5;
                  ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(gridW, y); ctx.stroke();
                }
                for (let c = 0; c <= cols; c++) {
                  const x = c * cellSize;
                  ctx.strokeStyle = c % 10 === 0 ? '#94a3b8' : '#cbd5e1';
                  ctx.lineWidth = c % 10 === 0 ? 1.5 : 0.5;
                  ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, gridH); ctx.stroke();
                }
              }
              if (labelsVisible) {
                const fs = labelFontSize;
                ctx.save();
                ctx.globalAlpha = labelOpacity;
                ctx.font = `${fs}px "JetBrains Mono", monospace`;
                ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                for (let r = 0; r < rows; r++) {
                  for (let c = 0; c < cols; c++) {
                    const cell = beadCells[r][c];
                    const cx = c * cellSize + cellSize / 2, cy = r * cellSize + cellSize / 2;
                    const [cr2,cg2,cb2] = cell.color.rgb;
                    if (beadStyle === 'hollow-round') {
                      ctx.fillStyle = `rgb(${Math.max(0,cr2-20)},${Math.max(0,cg2-20)},${Math.max(0,cb2-20)})`;
                    } else {
                      ctx.strokeStyle = `rgb(${Math.max(0,cr2-30)},${Math.max(0,cg2-30)},${Math.max(0,cb2-30)})`;
                      ctx.lineWidth = 1; ctx.strokeText(cell.color.code, cx, cy);
                      ctx.fillStyle = '#ffffff';
                    }
                    ctx.fillText(cell.color.code, cx, cy);
                  }
                }
                ctx.restore();
              }
            }}
          />
        </Layer>

        {/* Rulers */}
        {config.showRowColNumbers && (
          <Layer listening={false}>
            <Rect x={offsetX} y={0} width={gridW} height={config.showRowColNumbers ? 30 : 0} fill="#f1f5f9" opacity={0.95} />
            {Array.from({ length: cols }, (_, c) => {
              if (c % Math.max(1, Math.floor(40 / cellSize)) !== 0) return null;
              const x = offsetX + c * cellSize + cellSize / 2;
              return (
                <Text key={`col-${c}`} x={x} y={15} text={String(c + 1)} fontSize={10}
                  fontFamily="JetBrains Mono, monospace"
                  fill={c > 0 && c % config.pegboardSize.w === 0 ? '#6366f1' : '#64748b'}
                  fontStyle={c > 0 && c % config.pegboardSize.w === 0 ? 'bold' : 'normal'}
                  align="center" verticalAlign="middle"
                  offsetX={String(c + 1).length * 3} offsetY={5} />
              );
            })}
            <Rect x={0} y={offsetY} width={config.showRowColNumbers ? 30 : 0} height={gridH} fill="#f1f5f9" opacity={0.95} />
            {Array.from({ length: rows }, (_, r) => {
              if (r % Math.max(1, Math.floor(40 / cellSize)) !== 0) return null;
              const y = offsetY + r * cellSize + cellSize / 2;
              return (
                <Text key={`row-${r}`} x={26} y={y} text={String(r + 1)} fontSize={10}
                  fontFamily="JetBrains Mono, monospace"
                  fill={r > 0 && r % config.pegboardSize.h === 0 ? '#6366f1' : '#64748b'}
                  fontStyle={r > 0 && r % config.pegboardSize.h === 0 ? 'bold' : 'normal'}
                  align="right" verticalAlign="middle" offsetY={5} />
              );
            })}
          </Layer>
        )}

        {/* Board guides */}
        {config.showBoardGuides && (
          <Layer listening={false}>
            {Array.from({ length: Math.ceil(cols / config.pegboardSize.w) - 1 }, (_, i) => (
              <Line key={`bgv-${i}`}
                points={[offsetX + (i + 1) * config.pegboardSize.w * cellSize, offsetY,
                  offsetX + (i + 1) * config.pegboardSize.w * cellSize, offsetY + gridH]}
                stroke="#ef4444" strokeWidth={1} dash={[6, 6]} />
            ))}
            {Array.from({ length: Math.ceil(rows / config.pegboardSize.h) - 1 }, (_, i) => (
              <Line key={`bgh-${i}`}
                points={[offsetX, offsetY + (i + 1) * config.pegboardSize.h * cellSize,
                  offsetX + gridW, offsetY + (i + 1) * config.pegboardSize.h * cellSize]}
                stroke="#ef4444" strokeWidth={1} dash={[6, 6]} />
            ))}
          </Layer>
        )}
      </Stage>

      {/* Hover tooltip */}
      {canvasHover && (
        <div className="fixed z-[9999] pointer-events-none"
          style={{ left: canvasHover.mouseX + 15, top: canvasHover.mouseY + 15 }}>
          <div className="bg-surface-800 dark:bg-surface-700 border border-surface-600 dark:border-surface-500 rounded-xl px-3 py-2.5 shadow-2xl">
            <div className="flex items-center gap-3 mb-1.5">
              <div className="w-10 h-10 rounded-lg border-2 border-white/20 flex-shrink-0"
                style={{ backgroundColor: '#' + canvasHover.cell.color.rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('') }} />
              <div>
                <div className="text-base font-bold text-white">{canvasHover.cell.color.code}</div>
                <div className="text-[10px] text-surface-400 font-mono">
                  rgb({canvasHover.cell.color.rgb.join(', ')})
                </div>
              </div>
            </div>
            <div className="text-sm text-surface-100 font-medium">
              {canvasHover.cell.color.name.split(' / ')[0]}
            </div>
            {canvasHover.cell.color.name.split(' / ')[1] && (
              <div className="text-[10px] text-surface-400">
                {canvasHover.cell.color.name.split(' / ')[1]}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
