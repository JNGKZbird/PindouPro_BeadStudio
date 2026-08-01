// @author JNGKZbird
import { useRef, useEffect, useLayoutEffect, useCallback, useState } from 'react';
import { Stage, Layer, Shape, Rect, Line, Circle } from 'react-konva';
import type Konva from 'konva';
import { useWorkshopStore } from '../stores/useWorkshopStore';
import { useToolStore } from '../stores/useToolStore';
import { useWorkshopHistoryStore } from '../stores/useWorkshopHistoryStore';
import { useLayerStore } from '../stores/useLayerStore';
import type { WorkshopBlendMode } from '../types/layer';
import { computeGridMetrics } from '../lib/canvas-ops';
import { useDrawingTool } from '../hooks/useDrawingTool';
import { getBrushOffsets } from '../lib/drawing-algorithms';
import { useSelectionStore } from '../stores/useSelectionStore';
import { SelectionOverlay } from '../selection/SelectionOverlay';
import { flipHorizontal, flipVertical, rotateClockwise90, rotateCounterClockwise90, moveCells } from '../lib/transform-ops';
import { rgbToLab, deltaE2000, findNearestColor } from '@/lib/color';
import { cellTimestamps, FADE_MS, setAnimStarter } from '../lib/cell-timestamps';

const imageCache = new Map<string, HTMLImageElement>(); // ms

export function WorkshopCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const isDrawing = useRef(false);
  const [, setImageTick] = useState(0);
  const [, setAnimTick] = useState(0);
  const animRaf = useRef(0);
  // React subscription: triggers re-render + forces Konva remount when layer props change
  const layerRenderKey = useLayerStore((s) => s.layers.map((l) => `${l.id}-${l.visible}-${l.opacity}-${l.blendMode}-${l.order}-${l.isReference}`).join('|'));
  // Rebuild composite cells BEFORE paint when layer structure/properties change
  useLayoutEffect(() => {
    const composite = useLayerStore.getState().buildComposite();
    useWorkshopStore.setState({ cells: composite });
  }, [layerRenderKey]);

  // Wire cell timestamps for gradient fill
  useEffect(() => {
    setAnimStarter(() => startAnimRaf());
    return () => { setAnimStarter(null); };
  }, []);

  // Gradient fill: rAF-driven animation tick
  const startAnimRaf = useCallback(() => {
    if (animRaf.current) return;
    const loop = () => {
      const t = performance.now();
      let hasActive = false;
      for (const [k, ts] of cellTimestamps) {
        if (t - ts > FADE_MS) cellTimestamps.delete(k);
        else hasActive = true;
      }
      if (hasActive) {
        setAnimTick((n) => n + 1);
        animRaf.current = requestAnimationFrame(loop);
      } else {
        animRaf.current = 0;
      }
    };
    animRaf.current = requestAnimationFrame(loop);
  }, []);

  const drawStartPos = useRef<{ row: number; col: number } | null>(null);
  const momentumRaf = useRef(0);
  const velocity = useRef({ x: 0, y: 0 });
  const lastPos = useRef({ x: 0, y: 0 });
  const centeredOnce = useRef(false);

  // Zoom inertia
  const zoomVelocity = useRef(0);
  const zoomInertiaRaf = useRef(0);
  const zoomTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Magnifier
  const magnifierRaf = useRef(0);
  const magnifierCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Offscreen canvas for per-layer blend compositing
  const layerOffscreenRef = useRef<HTMLCanvasElement | null>(null);

  const blendToCompositeOp = (mode: WorkshopBlendMode): GlobalCompositeOperation => {
    switch (mode) {
      case 'multiply': return 'multiply';
      case 'screen': return 'screen';
      case 'overlay': return 'overlay';
      default: return 'source-over';
    }
  };

  const canvas = useWorkshopStore((s) => s.canvas);
  const cells = useWorkshopStore((s) => s.cells);
  const colorTable = useWorkshopStore((s) => s.colorTable);
  const zoom = useWorkshopStore((s) => s.zoom);
  const setZoom = useWorkshopStore((s) => s.setZoom);

  const activeToolId = useToolStore((s) => s.activeToolId);
  const drawingMode = useToolStore((s) => s.drawingMode);
  const foregroundColor = useToolStore((s) => s.foregroundColor);
  const backgroundColor = useToolStore((s) => s.backgroundColor);
  const setForegroundColor = useToolStore((s) => s.setForegroundColor);
  const setBackgroundColor = useToolStore((s) => s.setBackgroundColor);
  const panSensitivity = useToolStore((s) => s.panSensitivity);
  const zoomSensitivity = useToolStore((s) => s.zoomSensitivity);

  const pushState = useWorkshopHistoryStore((s) => s.pushState);
  const undo = useWorkshopHistoryStore((s) => s.undo);
  const redo = useWorkshopHistoryStore((s) => s.redo);
  const setIsUndoRedoing = useWorkshopHistoryStore((s) => s.setIsUndoRedoing);

  const { startDraw, continueDraw, endDraw, executeShape, startSpray } = useDrawingTool();

  const [containerSize, setContainerSize] = useState({ w: 800, h: 600 });
  const [hoverCell, setHoverCell] = useState<{ row: number; col: number } | null>(null);
  const [shapePreview, setShapePreview] = useState<{
    startR: number; startC: number; endR: number; endC: number;
  } | null>(null);

  // Magnifier and eyedropper state
  const [magnifierPos, setMagnifierPos] = useState<{ x: number; y: number; hex: string; code: string; deltaE: number; warning: boolean } | null>(null);

  // Selection
  const selectStartRef = useRef<{ row: number; col: number } | null>(null);
  const selectPreview = useRef<{ minR: number; minC: number; maxR: number; maxC: number } | null>(null);
  const [, setSelectTick] = useState(0);
  const selectedCells = useSelectionStore((s) => s.selectedCells);
  const bounds = useSelectionStore((s) => s.bounds);
  const clearSelection = useSelectionStore((s) => s.clearSelection);
  const setSelection = useSelectionStore((s) => s.setSelection);
  const floating = useSelectionStore((s) => s.floating);
  const floatingOffset = useSelectionStore((s) => s.floatingOffset);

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

  // ── Metrics ──
  const m = computeGridMetrics(canvas.height, canvas.width, containerSize.w, containerSize.h, canvas.showRulers);
  const { rows, cols, cellSize, gridW, gridH, offsetX, offsetY } = m;

  // ── Center once ──
  useEffect(() => {
    if (centeredOnce.current) return;
    const stage = stageRef.current;
    if (!stage) return;
    const cw = containerRef.current?.clientWidth || 800;
    const ch = containerRef.current?.clientHeight || 600;
    const cx = cw / 2 - (offsetX + gridW / 2) * zoom;
    const cy = ch / 2 - (offsetY + gridH / 2) * zoom;
    stage.position({ x: cx, y: cy });
    stage.batchDraw();
    centeredOnce.current = true;
  }, [canvas.width, canvas.height]);

  // ── Coordinate conversion ──
  const pointerToGrid = useCallback((): { row: number; col: number } | null => {
    const stage = stageRef.current;
    if (!stage) return null;
    const pos = stage.getPointerPosition();
    if (!pos) return null;
    const lx = (pos.x - stage.x()) / stage.scaleX();
    const ly = (pos.y - stage.y()) / stage.scaleY();
    const col = Math.floor((lx - offsetX) / cellSize);
    const row = Math.floor((ly - offsetY) / cellSize);
    if (row >= 0 && row < rows && col >= 0 && col < cols) return { row, col };
    return null;
  }, [offsetX, offsetY, cellSize, rows, cols]);

  // ── Momentum ──
  const stopMomentum = useCallback(() => {
    if (momentumRaf.current) { cancelAnimationFrame(momentumRaf.current); momentumRaf.current = 0; }
  }, []);

  const startMomentum = useCallback(() => {
    stopMomentum();
    const stage = stageRef.current;
    if (!stage) return;
    const friction = 0.90;
    const sens = panSensitivity / 100;
    const loop = () => {
      velocity.current.x *= friction;
      velocity.current.y *= friction;
      if (Math.abs(velocity.current.x) < 0.05 && Math.abs(velocity.current.y) < 0.05) {
        const cw = containerRef.current?.clientWidth || 800;
        const ch = containerRef.current?.clientHeight || 600;
        const zoomVal = useWorkshopStore.getState().zoom;
        const centerX = cw / 2 - (offsetX + gridW / 2) * zoomVal;
        const centerY = ch / 2 - (offsetY + gridH / 2) * zoomVal;
        const rangeX = gridW * zoomVal * 0.5;
        const rangeY = gridH * zoomVal * 0.5;
        const sx = stage.x(), sy = stage.y();
        const ox = sx < centerX - rangeX || sx > centerX + rangeX;
        const oy = sy < centerY - rangeY || sy > centerY + rangeY;
        if (ox || oy) {
          const tgtX = ox ? centerX : sx, tgtY = oy ? centerY : sy;
          const t0 = performance.now(), x0 = sx, y0 = sy;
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
      stage.x(stage.x() + velocity.current.x * sens);
      stage.y(stage.y() + velocity.current.y * sens);
      stage.batchDraw();
      momentumRaf.current = requestAnimationFrame(loop);
    };
    momentumRaf.current = requestAnimationFrame(loop);
  }, [stopMomentum, panSensitivity]);

  useEffect(() => () => stopMomentum(), [stopMomentum]);

  // ── Zoom with inertia ──
  const stopZoomInertia = useCallback(() => {
    if (zoomInertiaRaf.current) { cancelAnimationFrame(zoomInertiaRaf.current); zoomInertiaRaf.current = 0; }
    if (zoomTimer.current) { clearTimeout(zoomTimer.current); zoomTimer.current = null; }
  }, []);

  const applyZoomAtPointer = useCallback((stage: Konva.Stage, newScale: number, syncState: boolean) => {
    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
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

    stopZoomInertia();

    const dir = e.evt.deltaY < 0 ? 1 : -1;
    const zs = zoomSensitivity / 100;
    const steps = Math.max(1, Math.round(Math.abs(e.evt.deltaY) / 20 * zs));

    // Accumulate zoom velocity for inertia
    zoomVelocity.current += dir * Math.min(8, steps * zs * 2);
    zoomVelocity.current = Math.max(-12, Math.min(12, zoomVelocity.current));

    const oldScale = stage.scaleX();
    const pct = Math.round(oldScale * 100);
    const newPct = Math.max(10, Math.min(800, pct + dir * steps));
    applyZoomAtPointer(stage, newPct / 100, true);

    // After wheel stops, continue with inertia using ease-out
    zoomTimer.current = setTimeout(() => {
      const v = Math.abs(zoomVelocity.current);
      if (v < 0.2) { zoomVelocity.current = 0; return; }

      const loop = () => {
        const s = stageRef.current;
        if (!s) { zoomVelocity.current = 0; return; }
        const av = Math.abs(zoomVelocity.current);
        if (av < 0.05) {
          setZoom(s.scaleX());
          zoomVelocity.current = 0;
          return;
        }
        // Apply zoom step with ease-out decay
        const decay = 0.82; // Non-linear: faster decay at start, slower at end
        const step = Math.sign(zoomVelocity.current) * Math.max(0.3, av * 0.4);
        const curScale = s.scaleX();
        const newPct2 = Math.round(Math.max(10, Math.min(800, curScale * 100 + step)));
        applyZoomAtPointer(s, newPct2 / 100, false);
        zoomVelocity.current *= decay;
        // Dynamic frame rate: faster when faster
        const delay = Math.max(16, Math.round(50 / (av + 1)));
        zoomInertiaRaf.current = window.setTimeout(loop, delay) as unknown as number;
      };
      zoomInertiaRaf.current = window.setTimeout(loop, 16) as unknown as number;
    }, 100);
  }, [applyZoomAtPointer, stopZoomInertia, zoomSensitivity, setZoom]);

  useEffect(() => () => stopZoomInertia(), [stopZoomInertia]);

  // ── Eyedropper magnifier ──
  const updateMagnifier = useCallback((stageX: number, stageY: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const lx = (stageX - stage.x()) / stage.scaleX();
    const ly = (stageY - stage.y()) / stage.scaleY();
    const col = Math.floor((lx - offsetX) / cellSize);
    const row = Math.floor((ly - offsetY) / cellSize);

    if (row < 0 || row >= rows || col < 0 || col >= cols) {
      setMagnifierPos(null);
      return;
    }

    // Get the actual canvas element to read pixel colors
    // Use the Konva stage canvas for pixel reading
    const canvasEl = stage.getContent();
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    // Read 5x5 area for magnifier
    const srcX = Math.round(stageX);
    const srcY = Math.round(stageY);
    const magSize = 5;
    const magZoom = 16;

    if (!magnifierCanvasRef.current) {
      magnifierCanvasRef.current = document.createElement('canvas');
      magnifierCanvasRef.current.width = magSize * magZoom;
      magnifierCanvasRef.current.height = magSize * magZoom;
    }
    const mCtx = magnifierCanvasRef.current.getContext('2d')!;

    // Copy 5x5 pixel region from main canvas
    const halfS = Math.floor(magSize / 2);
    try {
      const imageData = ctx.getImageData(srcX - halfS, srcY - halfS, magSize, magSize);
      // Draw magnified
      for (let py = 0; py < magSize; py++) {
        for (let px = 0; px < magSize; px++) {
          const idx = (py * magSize + px) * 4;
          const r = imageData.data[idx];
          const g = imageData.data[idx + 1];
          const b = imageData.data[idx + 2];
          mCtx.fillStyle = `rgb(${r},${g},${b})`;
          mCtx.fillRect(px * magZoom, py * magZoom, magZoom, magZoom);
        }
      }
      // Crosshair
      mCtx.strokeStyle = 'red';
      mCtx.lineWidth = 1;
      const cx = halfS * magZoom + magZoom / 2;
      const cy = halfS * magZoom + magZoom / 2;
      mCtx.beginPath(); mCtx.arc(cx, cy, 3, 0, Math.PI * 2); mCtx.stroke();
      mCtx.beginPath(); mCtx.moveTo(cx - 6, cy); mCtx.lineTo(cx + 6, cy); mCtx.stroke();
      mCtx.beginPath(); mCtx.moveTo(cx, cy - 6); mCtx.lineTo(cx, cy + 6); mCtx.stroke();
    } catch { return; }

    // Center pixel color
    const centerData = ctx.getImageData(srcX, srcY, 1, 1).data;
    const r = centerData[0], g = centerData[1], b = centerData[2];

    // Find nearest palette color
    if (colorTable.size > 0) {
      const paletteColors = Array.from(colorTable.values());
      // Find nearest using deltaE2000
      const pickedLab = rgbToLab(r, g, b);
      let nearest: typeof paletteColors[0] = paletteColors[0];
      let minD = Infinity;
      for (const pc of paletteColors) {
        if (!pc.lab) continue;
        const d = deltaE2000(pickedLab, pc.lab as [number, number, number]);
        if (d < minD) { minD = d; nearest = pc; }
      }
      const hex = '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
      setMagnifierPos({
        x: stageX, y: stageY,
        hex,
        code: nearest.code,
        deltaE: Math.round(minD * 10) / 10,
        warning: minD > 12,
      });
    }
  }, [offsetX, offsetY, cellSize, rows, cols, colorTable]);

  // ── Mouse handlers ──
  const handleMouseDown = useCallback(async (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (e.evt.button !== 0) return;
    const grid = pointerToGrid();
    if (!grid) return;

    stopMomentum();
    stopZoomInertia();

    // In pan mode, let stage draggable handle it
    if (drawingMode === 'pan') return;
    // If floating selection is active, let the overlay handle drag
    if (useSelectionStore.getState().floating) return;

    const toolId = useToolStore.getState().activeToolId;

    // Rect select tool
    if (toolId === 'rect-select') {
      selectStartRef.current = { row: grid.row, col: grid.col };
      selectPreview.current = { minR: grid.row, minC: grid.col, maxR: grid.row, maxC: grid.col };
      isDrawing.current = true;
      clearSelection();
      return;
    }

    // Single-click tools
    if (toolId === 'fill') {
      startDraw(grid.row, grid.col);
      endDraw();
      return;
    }

    if (toolId === 'eyedropper') {
      // Get the exact pixel from the stage at pointer position
      const stage = stageRef.current;
      if (stage) {
        const pos = stage.getPointerPosition();
        if (pos) {
          const canvasEl = stage.getContent();
          const ctx = canvasEl?.getContext('2d');
          if (ctx) {
            try {
              const data = ctx.getImageData(Math.round(pos.x), Math.round(pos.y), 1, 1).data;
              const r = data[0], g = data[1], b = data[2];
              const paletteColors = Array.from(useWorkshopStore.getState().colorTable.values());
              const pickedLab = rgbToLab(r, g, b);
              let nearest: typeof paletteColors[0] | null = null;
              let minD = Infinity;
              for (const pc of paletteColors) {
                if (!pc.lab) continue;
                const d = deltaE2000(pickedLab, pc.lab as [number, number, number]);
                if (d < minD) { minD = d; nearest = pc; }
              }
              if (nearest) {
                setForegroundColor(nearest);
                useToolStore.getState().setDrawingMode('draw');
                useToolStore.getState().setTool('pen');
                // Show warning if color difference is significant
                if (minD > 12) {
                  useWorkshopStore.getState().showToast?.(
                    `色差较大 (ΔE=${minD.toFixed(1)})，已匹配最近色 ${nearest.code}`
                  );
                }
              }
            } catch { /* Canvas read outside visible area */ }
          }
        }
      }
      return;
    }


    // Shape tools - start preview
    if (toolId === 'line' || toolId === 'rectangle') {
      drawStartPos.current = { row: grid.row, col: grid.col };
      setShapePreview({ startR: grid.row, startC: grid.col, endR: grid.row, endC: grid.col });
      isDrawing.current = true;
      return;
    }

    // Spray tool
    if (toolId === 'spray') {
      isDrawing.current = true;
      startSpray(grid.row, grid.col);
      return;
    }

    // Pen, brush, eraser
    isDrawing.current = true;
    startDraw(grid.row, grid.col);
  }, [pointerToGrid, startDraw, endDraw, startSpray, stopMomentum, stopZoomInertia, drawingMode, setForegroundColor, clearSelection]);

  const handleMouseMove = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if (useSelectionStore.getState().floating) return;
    const grid = pointerToGrid();
    setHoverCell(grid);

    // Magnifier for eyedropper tool
    if (activeToolId === 'eyedropper') {
      const stage = stageRef.current;
      if (stage) {
        const pos = stage.getPointerPosition();
        if (pos) updateMagnifier(pos.x, pos.y);
      }
    } else {
      setMagnifierPos(null);
    }

    if (!isDrawing.current) return;

    const toolId = useToolStore.getState().activeToolId;

    // Rect-select preview
    if (toolId === 'rect-select' && selectStartRef.current && grid) {
      selectPreview.current = {
        minR: Math.min(selectStartRef.current.row, grid.row),
        minC: Math.min(selectStartRef.current.col, grid.col),
        maxR: Math.max(selectStartRef.current.row, grid.row),
        maxC: Math.max(selectStartRef.current.col, grid.col),
      };
      setSelectTick((t) => t + 1);
      return;
    }

    // Shape preview
    if (toolId === 'line' || toolId === 'rectangle') {
      if (drawStartPos.current && grid) {
        setShapePreview({
          startR: drawStartPos.current.row, startC: drawStartPos.current.col,
          endR: grid.row, endC: grid.col,
        });
      }
      return;
    }

    if (toolId === 'spray' || toolId === 'fill' || toolId === 'eyedropper') return;
    if (!grid) return;
    continueDraw(grid.row, grid.col);
  }, [pointerToGrid, continueDraw, activeToolId, updateMagnifier]);

  const handleMouseUp = useCallback(() => {
    if (!isDrawing.current || useSelectionStore.getState().floating) return;
    isDrawing.current = false;

    const toolId = useToolStore.getState().activeToolId;

    if (toolId === 'rect-select' && selectPreview.current) {
      const { minR, minC, maxR, maxC } = selectPreview.current;
      const keys = new Set<string>();
      for (let r = minR; r <= maxR; r++)
        for (let c = minC; c <= maxC; c++)
          keys.add(`${r},${c}`);
      if (keys.size > 0) {
        setSelection(keys, { minRow: minR, minCol: minC, maxRow: maxR, maxCol: maxC }, 'rectangle');
      }
      selectStartRef.current = null;
      selectPreview.current = null;
      setSelectTick(0);
      startMomentum();
      return;
    }

    if ((toolId === 'line' || toolId === 'rectangle') && drawStartPos.current && shapePreview) {
      executeShape(shapePreview.startR, shapePreview.startC, shapePreview.endR, shapePreview.endC, false, toolId);
      drawStartPos.current = null;
      setShapePreview(null);
      startMomentum();
      return;
    }

    endDraw();
    drawStartPos.current = null;
    setShapePreview(null);
    startMomentum();
  }, [endDraw, executeShape, startMomentum, shapePreview, setSelection, clearSelection]);

  // ── Right click ──
  const handleContextMenu = useCallback((e: Konva.KonvaEventObject<PointerEvent>) => {
    e.evt.preventDefault();
    const grid = pointerToGrid();
    if (!grid) return;
    const cell = useWorkshopStore.getState().cells.get(`${grid.row},${grid.col}`);
    if (cell) {
      const color = useWorkshopStore.getState().colorTable.get(cell.colorId);
      if (color) setBackgroundColor(color);
    }
  }, [pointerToGrid, setBackgroundColor]);

  // ── Drag for pan sensitivity ──
  const dragBoundFunc = useCallback((pos: { x: number; y: number }) => {
    const s = stageRef.current;
    if (!s) return pos;
    const sens = panSensitivity / 100;
    const dx = pos.x - s.x();
    const dy = pos.y - s.y();
    // Track last drag position for per-frame velocity
    lastPos.current = { x: s.x(), y: s.y() };
    return { x: s.x() + dx * sens, y: s.y() + dy * sens };
  }, [panSensitivity]);

  // ── Keyboard ──
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const ctrl = e.ctrlKey || e.metaKey;

      // Undo/Redo
      if (ctrl && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        setIsUndoRedoing(true);
        const changes = undo();
        if (changes) {
          const store = useWorkshopStore.getState();
          for (const { key, prevColorId, newColorId } of changes) {
            const [r, c] = key.split(',').map(Number);
            if (newColorId) store.setCell(r, c, newColorId);
            else store.eraseCell(r, c);
          }
        }
        setIsUndoRedoing(false);
        return;
      }
      if ((ctrl && e.shiftKey && e.key === 'z') || (ctrl && e.key === 'y')) {
        e.preventDefault();
        setIsUndoRedoing(true);
        const changes = redo();
        if (changes) {
          const store = useWorkshopStore.getState();
          for (const { key, prevColorId, newColorId } of changes) {
            const [r, c] = key.split(',').map(Number);
            if (newColorId) store.setCell(r, c, newColorId);
            else store.eraseCell(r, c);
          }
        }
        setIsUndoRedoing(false);
        return;
      }

      // Tool switching (skip in pan mode or input fields)
      if (!ctrl) {
        const toolKeys: Record<string, string> = {
          'p': 'pen', 'b': 'brush', 'e': 'eraser', 'g': 'fill',
          'l': 'line', 'r': 'rectangle',
          'a': 'spray', 'm': 'rect-select', 'w': 'magic-wand',
        };
        const tool = toolKeys[e.key.toLowerCase()];
        if (tool) {
          e.preventDefault();
          useToolStore.getState().setDrawingMode('draw');
          useSelectionStore.getState().clearSelection();
          useToolStore.getState().setTool(tool as any);
          return;
        }
        if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          const modes = ['none', 'horizontal', 'vertical', 'quad', 'radial-4', 'radial-8'];
          const cur = useToolStore.getState().symmetryMode;
          useToolStore.getState().setOption('symmetryMode', modes[(modes.indexOf(cur) + 1) % modes.length]);
          return;
        }
        if (e.key.toLowerCase() === 'x') { e.preventDefault(); useToolStore.getState().swapColors(); return; }
        if (e.key.toLowerCase() === 'd') { e.preventDefault(); useToolStore.getState().resetColors(); return; }
        // Tab toggles draw/pan mode
        if (e.key === 'Tab') {
          e.preventDefault();
          useToolStore.getState().toggleDrawingMode();
          return;
        }
      }

      // Ctrl+A select all
      if (ctrl && e.key === 'a') {
        e.preventDefault();
        const allKeys = new Set<string>();
        for (let r = 0; r < rows; r++)
          for (let c = 0; c < cols; c++)
            allKeys.add(`${r},${c}`);
        useSelectionStore.getState().setSelection(allKeys, { minRow: 0, minCol: 0, maxRow: rows - 1, maxCol: cols - 1 }, 'rectangle');
        return;
      }
      // Ctrl+D / Esc clear selection
      if ((ctrl && e.key === 'd') || e.key === 'Escape') {
        e.preventDefault();
        if (useSelectionStore.getState().floating) {
          useSelectionStore.getState().cancelFloating();
        } else {
          useSelectionStore.getState().clearSelection();
        }
        return;
      }
      // Delete selection
      if (e.key === 'Delete') {
        const sel = useSelectionStore.getState();
        if (sel.selectedCells.size > 0) {
          const changes: Array<{ key: string; prevColorId: string | null; newColorId: string | null }> = [];
          for (const key of sel.selectedCells) {
            const cell = useWorkshopStore.getState().cells.get(key);
            if (cell) {
              changes.push({ key, prevColorId: cell.colorId, newColorId: null });
              const [r, c] = key.split(',').map(Number);
              useWorkshopStore.getState().eraseCell(r, c);
            }
          }
          pushState(changes);
          sel.clearSelection();
        }
        return;
      }
      // Copy/Cut
      if (ctrl && (e.key === 'c' || e.key === 'x')) {
        e.preventDefault();
        const sel = useSelectionStore.getState();
        if (sel.selectedCells.size > 0 && sel.bounds) {
          const store = useWorkshopStore.getState();
          const data = new Map<string, { row: number; col: number; colorId: string }>();
          let minR = Infinity, minC = Infinity;
          for (const key of sel.selectedCells) {
            const cell = store.cells.get(key);
            if (cell) {
              const [r, c] = key.split(',').map(Number);
              data.set(key, { row: r, col: c, colorId: cell.colorId });
              minR = Math.min(minR, r); minC = Math.min(minC, c);
            }
          }
          // Normalize to local coords
          const normalized = new Map<string, { row: number; col: number; colorId: string }>();
          for (const [, v] of data) normalized.set(`${v.row - minR},${v.col - minC}`, { row: v.row - minR, col: v.col - minC, colorId: v.colorId });
          let maxR = 0, maxC = 0;
          for (const [, v] of normalized) { maxR = Math.max(maxR, v.row); maxC = Math.max(maxC, v.col); }
          sel.copySelection(normalized, { rows: maxR + 1, cols: maxC + 1 });
          if (e.key === 'x') {
            for (const key of sel.selectedCells) {
              const [r, c] = key.split(',').map(Number);
              useWorkshopStore.getState().eraseCell(r, c);
            }
          }
        }
        return;
      }
      // Paste
      if (ctrl && e.key === 'v') {
        e.preventDefault();
        const sel = useSelectionStore.getState();
        if (!sel.clipboard) return;
        if (sel.floating && sel.floatingData) {
          const changes: Array<{ key: string; prevColorId: string | null; newColorId: string | null }> = [];
          const store = useWorkshopStore.getState();
          for (const [, cell] of sel.floatingData.cells) {
            const nr = cell.row + sel.floatingOffset.dRow;
            const nc = cell.col + sel.floatingOffset.dCol;
            if (nr >= 0 && nr < canvas.height && nc >= 0 && nc < canvas.width) {
              const key = `${nr},${nc}`;
              const existing = store.cells.get(key);
              changes.push({ key, prevColorId: existing?.colorId || null, newColorId: cell.colorId });
              store.setCell(nr, nc, cell.colorId);
            }
          }
          pushState(changes);
          sel.endFloating();
        } else if (sel.clipboard) {
          sel.pasteToFloating();
        }
        return;
      }
      // Enter confirm floating / Esc cancel
      if (e.key === 'Enter' && useSelectionStore.getState().floating) {
        e.preventDefault();
        const sel2 = useSelectionStore.getState();
        if (sel2.floatingData) {
          const changes: Array<{ key: string; prevColorId: string | null; newColorId: string | null }> = [];
          const store2 = useWorkshopStore.getState();
          for (const [, cell] of sel2.floatingData.cells) {
            const nr2 = cell.row + sel2.floatingOffset.dRow;
            const nc2 = cell.col + sel2.floatingOffset.dCol;
            if (nr2 >= 0 && nr2 < canvas.height && nc2 >= 0 && nc2 < canvas.width) {
              const key2 = `${nr2},${nc2}`;
              const existing2 = store2.cells.get(key2);
              changes.push({ key: key2, prevColorId: existing2?.colorId || null, newColorId: cell.colorId });
              store2.setCell(nr2, nc2, cell.colorId);
            }
          }
          pushState(changes);
        }
        sel2.endFloating();
        return;
      }
      // Flip/Rotate
      if (ctrl && (e.key === 'h' || e.key === 'j' || e.key === 'r')) {
        e.preventDefault();
        const sel3 = useSelectionStore.getState();
        if (sel3.selectedCells.size === 0 || !sel3.bounds) return;
        const store3 = useWorkshopStore.getState();
        const selData = new Map<string, { row: number; col: number; colorId: string }>();
        for (const key of sel3.selectedCells) {
          const cell = store3.cells.get(key);
          if (cell) selData.set(key, { ...cell });
        }
        for (const key of sel3.selectedCells) {
          const [r, c] = key.split(',').map(Number);
          store3.eraseCell(r, c);
        }
        let result;
        if (e.key === 'h') result = flipHorizontal(selData, sel3.bounds);
        else if (e.key === 'j') result = flipVertical(selData, sel3.bounds);
        else if (e.shiftKey) result = rotateCounterClockwise90(selData, sel3.bounds);
        else result = rotateClockwise90(selData, sel3.bounds);
        const newKeys = new Set<string>();
        for (const [, cell] of result.cells) {
          store3.setCell(cell.row, cell.col, cell.colorId);
          newKeys.add(`${cell.row},${cell.col}`);
        }
        useSelectionStore.getState().setSelection(newKeys, result.newBounds, 'rectangle');
        return;
      }
      // Arrow keys for floating
      if (useSelectionStore.getState().floating) {
        const step = e.shiftKey ? 10 : 1;
        if (e.key === 'ArrowUp') { e.preventDefault(); useSelectionStore.getState().moveFloating(-step, 0); return; }
        if (e.key === 'ArrowDown') { e.preventDefault(); useSelectionStore.getState().moveFloating(step, 0); return; }
        if (e.key === 'ArrowLeft') { e.preventDefault(); useSelectionStore.getState().moveFloating(0, -step); return; }
        if (e.key === 'ArrowRight') { e.preventDefault(); useSelectionStore.getState().moveFloating(0, step); return; }
      }

      // Zoom
      if (ctrl && e.key === '=') { e.preventDefault(); setZoom(Math.min(8, zoom + 0.25)); }
      if (ctrl && e.key === '-') { e.preventDefault(); setZoom(Math.max(0.1, zoom - 0.25)); }
      if (ctrl && e.key === '0') { e.preventDefault(); setZoom(1); }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [zoom, setZoom, undo, redo, setIsUndoRedoing, pushState, rows, cols]);

  // ── Brush preview offsets ──
  const brushPreviewOffsets = (() => {
    if (drawingMode === 'pan') return [];
    const toolId = activeToolId;
    if (toolId === 'brush' || toolId === 'eraser') {
      const size = useToolStore.getState().brushSize;
      const shape = useToolStore.getState().brushShape;
      return getBrushOffsets(size, shape);
    }
    return [];
  })();

  const symMode = useToolStore.getState().symmetryMode;
  const symCenterR = Math.floor(canvas.height / 2);
  const symCenterC = Math.floor(canvas.width / 2);

  // Is canvas draggable?
  const isDraggable = drawingMode === 'pan' || !isDrawing.current;

  return (
    <div ref={containerRef} className="w-full h-full overflow-hidden bg-white dark:bg-surface-900 relative">
      <Stage
        ref={stageRef}
        width={containerSize.w}
        height={containerSize.h}
        scaleX={zoom}
        scaleY={zoom}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={() => { setHoverCell(null); setMagnifierPos(null); handleMouseUp(); }}
        onContextMenu={handleContextMenu}
        draggable={isDraggable}
        dragBoundFunc={dragBoundFunc}
        onDragStart={() => {
          if (drawingMode === 'pan') stopMomentum();
          const s = stageRef.current;
          if (s) lastPos.current = { x: s.x(), y: s.y() };
        }}
        onDragEnd={() => {
          const s = stageRef.current;
          if (s) {
            velocity.current = { x: s.x() - lastPos.current.x, y: s.y() - lastPos.current.y };
          }
          if (drawingMode === 'pan') startMomentum();
        }}
      >
        {/* Background */}
        <Layer>
          <Rect x={offsetX} y={offsetY} width={gridW} height={gridH} fill={canvas.backgroundColor} />
        </Layer>

        {/* Reference image layers */}
        <Layer listening={false} key={`ref-${layerRenderKey}`}>
          <Shape
            x={offsetX} y={offsetY} width={gridW} height={gridH}
            listening={false}
            sceneFunc={(ctx) => {
              const allLayers = useLayerStore.getState().layers;
              const refLayers = allLayers.filter((l) => l.visible && l.isReference);
              for (const ref of refLayers) {
                const rl = ref as any;
                if (!rl.imageDataBase64) continue;
                const img = imageCache.get(rl.imageDataBase64);
                if (!img) {
                  const el = new window.Image();
                  el.onload = () => setImageTick((n) => n + 1);
                  el.src = rl.imageDataBase64;
                  imageCache.set(rl.imageDataBase64, el);
                  continue;
                }
                if (!img.complete) continue;
                ctx.save();
                ctx.globalAlpha = ref.opacity;
                // Fit mode: scale to grid area while maintaining aspect ratio
                const iw = img.naturalWidth || img.width;
                const ih = img.naturalHeight || img.height;
                const scaleX = gridW / iw;
                const scaleY = gridH / ih;
                const scale = Math.min(scaleX, scaleY);
                const dw = iw * scale;
                const dh = ih * scale;
                const dx = (gridW - dw) / 2;
                const dy = (gridH - dh) / 2;
                ctx.drawImage(img, dx, dy, dw, dh);
                ctx.restore();
              }
            }}
          />
        </Layer>

        {/* Grid + Beads */}
        <Layer key={layerRenderKey}>
          <Shape
            x={offsetX} y={offsetY} width={gridW} height={gridH}
            listening={false}
            sceneFunc={(ctx) => {
              const beadStyle = useToolStore.getState().beadStyle;
              const showLabels = useToolStore.getState().showColorLabels;
              const labelFs = useToolStore.getState().labelFontSize;
              const labelAlpha = (useToolStore.getState().labelOpacity ?? 100) / 100;
              const gap = beadStyle === 'square' ? 1 : 1.5;
              const colorTableLocal = useWorkshopStore.getState().colorTable;
              const gradientFill = useToolStore.getState().gradientFill;

              const getFadeAlpha = (cellKey: string) => {
                if (!gradientFill) return 1;
                const ts = cellTimestamps.get(cellKey);
                if (!ts) return 1;
                const t = (performance.now() - ts) / FADE_DURATION;
                if (t >= 1) { cellTimestamps.delete(cellKey); return 1; }
                return 1 - Math.pow(1 - t, 3); // cubic ease-out
              };

              const drawBeadCell = (r: number, c: number, cellColorId: string) => {
                const color = colorTableLocal.get(cellColorId);
                if (!color) return;
                const x = c * cellSize, y = r * cellSize;
                const [cr, cg, cb] = color.rgb;
                const hex = '#' + [cr, cg, cb].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
                return { x, y, cr, cg, cb, hex };
              };

              // Per-layer compositing
              const layers = useLayerStore.getState().layers;
              const sorted = [...layers].sort((a, b) => a.order - b.order);
              const needsPerLayer = sorted.some((l) => l.visible && !l.isReference && (l.blendMode !== 'normal' || l.opacity < 1));

              // Draw reference layers first (below main content)
              const drawBeadOnCtx = (targetCtx: CanvasRenderingContext2D, r: number, c: number, cellColorId: string, alpha: number) => {
                const info2 = drawBeadCell(r, c, cellColorId);
                if (!info2) return;
                const { x: bx, y: by, cr: cr2, cg: cg2, cb: cb2, hex: hx } = info2;
                targetCtx.save();
                targetCtx.globalAlpha = alpha;
                if (beadStyle === 'square') {
                  targetCtx.fillStyle = hx;
                  targetCtx.fillRect(bx + gap / 2, by + gap / 2, cellSize - gap, cellSize - gap);
                } else if (beadStyle === 'round') {
                  const cxx = bx + cellSize / 2, cyy = by + cellSize / 2;
                  const radius = (cellSize - gap) * 0.42;
                  targetCtx.fillStyle = hx;
                  targetCtx.beginPath(); targetCtx.arc(cxx, cyy, radius, 0, Math.PI * 2); targetCtx.fill();
                  targetCtx.strokeStyle = `rgb(${Math.max(0, cr2 - 30)},${Math.max(0, cg2 - 30)},${Math.max(0, cb2 - 30)})`;
                  targetCtx.lineWidth = 1; targetCtx.stroke();
                } else {
                  const cxx = bx + cellSize / 2, cyy = by + cellSize / 2;
                  const radius = (cellSize - gap) * 0.42;
                  targetCtx.fillStyle = '#f5f0e8';
                  targetCtx.beginPath(); targetCtx.arc(cxx, cyy, radius, 0, Math.PI * 2); targetCtx.fill();
                  targetCtx.strokeStyle = hx;
                  targetCtx.lineWidth = 1.5; targetCtx.stroke();
                }
                targetCtx.restore();
              };

              // Render reference layers with blend mode support
              // Use offscreen canvas if reference has non-normal blend
              const refLayers = sorted.filter((l) => l.visible && l.isReference && l.cells.size > 0);
              if (refLayers.length > 0) {
                const hasRefBlend = refLayers.some((l) => l.blendMode !== 'normal');
                if (hasRefBlend) {
                  if (!layerOffscreenRef.current) layerOffscreenRef.current = document.createElement('canvas');
                  const off = layerOffscreenRef.current;
                  off.width = Math.ceil(gridW); off.height = Math.ceil(gridH);
                  const octx = off.getContext('2d')!;
                  for (const layer of refLayers) {
                    octx.clearRect(0, 0, off.width, off.height);
                    for (const [key, cell] of layer.cells) {
                      const [r, c] = key.split(',').map(Number);
                      if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
                      drawBeadOnCtx(octx, r, c, cell.colorId, 1);
                    }
                    ctx.save();
                    ctx.globalCompositeOperation = blendToCompositeOp(layer.blendMode);
                    ctx.globalAlpha = layer.opacity;
                    ctx.drawImage(off, 0, 0);
                    ctx.restore();
                  }
                } else {
                  for (const layer of refLayers) {
                    for (const [key, cell] of layer.cells) {
                      const [r, c] = key.split(',').map(Number);
                      if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
                      drawBeadOnCtx(ctx, r, c, cell.colorId, layer.opacity);
                    }
                  }
                }
              }

              if (needsPerLayer) {
                if (!layerOffscreenRef.current) {
                  layerOffscreenRef.current = document.createElement('canvas');
                }
                const off = layerOffscreenRef.current;
                off.width = Math.ceil(gridW);
                off.height = Math.ceil(gridH);
                const octx = off.getContext('2d')!;

                for (const layer of sorted) {
                  if (!layer.visible || layer.isReference || layer.cells.size === 0) continue;

                  // Draw layer cells onto offscreen canvas
                  octx.clearRect(0, 0, off.width, off.height);
                  for (const [key, cell] of layer.cells) {
                    const [r, c] = key.split(',').map(Number);
                    if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
                    const info = drawBeadCell(r, c, cell.colorId);
                    if (!info) continue;
                    const fadeAlpha = getFadeAlpha(key);
                    const { x: cxBead, y: cyBead, cr: crB, cg: cgB, cb: cbB, hex: hexB } = info;
                    octx.save();
                    octx.globalAlpha = fadeAlpha;
                    if (beadStyle === 'square') {
                      octx.fillStyle = hexB;
                      octx.fillRect(cxBead + gap / 2, cyBead + gap / 2, cellSize - gap, cellSize - gap);
                    } else if (beadStyle === 'round') {
                      const cxx = cxBead + cellSize / 2, cyy = cyBead + cellSize / 2;
                      const radius = (cellSize - gap) * 0.42;
                      octx.fillStyle = hexB;
                      octx.beginPath(); octx.arc(cxx, cyy, radius, 0, Math.PI * 2); octx.fill();
                      octx.strokeStyle = `rgb(${Math.max(0, crB - 30)},${Math.max(0, cgB - 30)},${Math.max(0, cbB - 30)})`;
                      octx.lineWidth = 1; octx.stroke();
                    } else {
                      const cxx = cxBead + cellSize / 2, cyy = cyBead + cellSize / 2;
                      const radius = (cellSize - gap) * 0.42;
                      octx.fillStyle = '#f5f0e8';
                      octx.beginPath(); octx.arc(cxx, cyy, radius, 0, Math.PI * 2); octx.fill();
                      octx.strokeStyle = hexB;
                      octx.lineWidth = 1.5; octx.stroke();
                    }
                    octx.restore();
                  }

                  // Composite offscreen canvas onto main context
                  ctx.save();
                  ctx.globalCompositeOperation = blendToCompositeOp(layer.blendMode);
                  ctx.globalAlpha = layer.opacity;
                  ctx.drawImage(off, 0, 0);
                  ctx.restore();
                }
              } else {
                // Fast path: all normal blend → draw directly from workshop cells
                for (const [key, cell] of cells) {
                  const [r, c] = key.split(',').map(Number);
                  if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
                  const info = drawBeadCell(r, c, cell.colorId);
                  if (!info) continue;
                  const fadeAlpha = getFadeAlpha(key);
                  const { x, y, cr, cg, cb, hex } = info;
                  ctx.save();
                  ctx.globalAlpha = fadeAlpha;
                  if (beadStyle === 'square') {
                    ctx.fillStyle = hex;
                    ctx.fillRect(x + gap / 2, y + gap / 2, cellSize - gap, cellSize - gap);
                  } else if (beadStyle === 'round') {
                    const cx = x + cellSize / 2, cy = y + cellSize / 2;
                    const radius = (cellSize - gap) * 0.42;
                    ctx.fillStyle = hex;
                    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = `rgb(${Math.max(0, cr - 30)},${Math.max(0, cg - 30)},${Math.max(0, cb - 30)})`;
                    ctx.lineWidth = 1; ctx.stroke();
                  } else {
                    const cx = x + cellSize / 2, cy = y + cellSize / 2;
                    const radius = (cellSize - gap) * 0.42;
                    ctx.fillStyle = '#f5f0e8';
                    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = hex;
                    ctx.lineWidth = 1.5; ctx.stroke();
                  }
                  ctx.restore();
                }
              }

              // Labels (drawn on top of all layers)
              if (showLabels && cellSize >= 4) {
                ctx.save();
                ctx.globalAlpha = labelAlpha;
                ctx.font = `${labelFs}px "JetBrains Mono", monospace`;
                ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                const compositeCells = useLayerStore.getState().buildComposite();
                for (const [key, cell] of compositeCells) {
                  const [r, c] = key.split(',').map(Number);
                  const color = colorTableLocal.get(cell.colorId);
                  if (!color || !color.code) continue;
                  const cx = c * cellSize + cellSize / 2, cy = r * cellSize + cellSize / 2;
                  const [cr2, cg2, cb2] = color.rgb;
                  ctx.strokeStyle = `rgb(${Math.max(0, cr2 - 30)},${Math.max(0, cg2 - 30)},${Math.max(0, cb2 - 30)})`;
                  ctx.lineWidth = 1; ctx.strokeText(color.code, cx, cy);
                  ctx.fillStyle = '#ffffff'; ctx.fillText(color.code, cx, cy);
                }
                ctx.restore();
              }

              const showGrid = useToolStore.getState().showGrid;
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
            }}
          />
        </Layer>

        {/* Hover highlight + brush preview */}
        {hoverCell && drawingMode === 'draw' && activeToolId !== 'eyedropper' && (
          <Layer listening={false}>
            {brushPreviewOffsets.length === 0 ? (
              <Rect
                x={offsetX + hoverCell.col * cellSize} y={offsetY + hoverCell.row * cellSize}
                width={cellSize} height={cellSize}
                stroke="#3b82f6" strokeWidth={1.5} fill="rgba(59,130,246,0.15)"
              />
            ) : (
              brushPreviewOffsets.map((o, i) => {
                const pr = hoverCell.row + o.row, pc = hoverCell.col + o.col;
                if (pr < 0 || pr >= rows || pc < 0 || pc >= cols) return null;
                return (
                  <Rect key={i}
                    x={offsetX + pc * cellSize} y={offsetY + pr * cellSize}
                    width={cellSize} height={cellSize}
                    stroke="#3b82f6" strokeWidth={1} fill="rgba(59,130,246,0.12)"
                  />
                );
              })
            )}
          </Layer>
        )}

        {/* Eyedropper cursor highlight */}
        {(activeToolId === 'eyedropper') && hoverCell && drawingMode === 'draw' && (
          <Layer listening={false}>
            <Rect
              x={offsetX + hoverCell.col * cellSize} y={offsetY + hoverCell.row * cellSize}
              width={cellSize} height={cellSize}
              stroke="#f59e0b" strokeWidth={2}
              fill="rgba(245,158,11,0.2)"
            />
          </Layer>
        )}

        {/* Shape preview */}
        {shapePreview && drawingMode === 'draw' && (
          <Layer listening={false}>
            {(() => {
              const { startR, startC, endR, endC } = shapePreview;
              const x1 = offsetX + startC * cellSize + cellSize / 2;
              const y1 = offsetY + startR * cellSize + cellSize / 2;
              const x2 = offsetX + endC * cellSize + cellSize / 2;
              const y2 = offsetY + endR * cellSize + cellSize / 2;
              const toolId = useToolStore.getState().activeToolId;

              if (toolId === 'line') {
                return <Line points={[x1, y1, x2, y2]} stroke="#3b82f6" strokeWidth={2} dash={[4, 4]} listening={false} />;
              }
              if (toolId === 'rectangle') {
                const rx2 = Math.min(x1, x2), ry2 = Math.min(y1, y2);
                return (
                  <Rect x={rx2} y={ry2} width={Math.abs(x2 - x1)} height={Math.abs(y2 - y1)}
                    stroke="#3b82f6" strokeWidth={2} dash={[4, 4]} fill="rgba(59,130,246,0.08)" listening={false} />
                );
              }
              return null;
            })()}
          </Layer>
        )}

        {/* Rect-select preview */}
        {activeToolId === 'rect-select' && selectPreview.current && drawingMode === 'draw' && (
          <Layer listening={false}>
            <Rect
              x={offsetX + selectPreview.current.minC * cellSize}
              y={offsetY + selectPreview.current.minR * cellSize}
              width={(selectPreview.current.maxC - selectPreview.current.minC + 1) * cellSize}
              height={(selectPreview.current.maxR - selectPreview.current.minR + 1) * cellSize}
              stroke="#6366f1" strokeWidth={1.5} dash={[4, 4]} fill="rgba(99,102,241,0.08)"
            />
          </Layer>
        )}

        {/* Selection overlay */}
        <SelectionOverlay offsetX={offsetX} offsetY={offsetY} cellSize={cellSize} rows={rows} cols={cols} />

        {/* Symmetry guide lines */}
        {symMode !== 'none' && (
          <Layer listening={false}>
            {(symMode === 'horizontal' || symMode === 'quad') && (
              <Line points={[offsetX, offsetY + symCenterR * cellSize, offsetX + gridW, offsetY + symCenterR * cellSize]}
                stroke="#6366f1" strokeWidth={1} dash={[8, 4]} opacity={0.5} listening={false} />
            )}
            {(symMode === 'vertical' || symMode === 'quad') && (
              <Line points={[offsetX + symCenterC * cellSize, offsetY, offsetX + symCenterC * cellSize, offsetY + gridH]}
                stroke="#6366f1" strokeWidth={1} dash={[8, 4]} opacity={0.5} listening={false} />
            )}
            {(symMode === 'radial-4' || symMode === 'radial-8') && (
              <>
                <Line points={[offsetX + symCenterC * cellSize, offsetY, offsetX + symCenterC * cellSize, offsetY + gridH]}
                  stroke="#6366f1" strokeWidth={1} dash={[8, 4]} opacity={0.5} listening={false} />
                <Line points={[offsetX, offsetY + symCenterR * cellSize, offsetX + gridW, offsetY + symCenterR * cellSize]}
                  stroke="#6366f1" strokeWidth={1} dash={[8, 4]} opacity={0.5} listening={false} />
              </>
            )}
          </Layer>
        )}
      </Stage>

      {/* Magnifier overlay */}
      {(activeToolId === 'eyedropper') && magnifierPos && magnifierCanvasRef.current && (
        <div
          className="absolute z-50 pointer-events-none rounded-xl overflow-hidden shadow-2xl border-2 border-amber-400"
          style={{
            left: magnifierPos.x - 44, top: magnifierPos.y - 80,
            width: 88, height: 88,
          }}
        >
          <div
            className="w-full h-full"
            dangerouslySetInnerHTML={{
              __html: `<img src="${magnifierCanvasRef.current.toDataURL()}" style="width:100%;height:100%;image-rendering:pixelated" />`,
            }}
          />
          {/* Color info */}
          <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-white text-[9px] px-1 py-0.5 flex items-center justify-between">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 inline-block rounded-sm" style={{ backgroundColor: magnifierPos.hex }} />
              {magnifierPos.code}
            </span>
            <span className={magnifierPos.warning ? 'text-amber-400' : 'text-green-400'}>
              ΔE {magnifierPos.deltaE}
            </span>
          </div>
        </div>
      )}

      {/* Hover tooltip */}
      {hoverCell && (() => {
        const cell = useWorkshopStore.getState().cells.get(`${hoverCell.row},${hoverCell.col}`);
        if (!cell) return null;
        const color = useWorkshopStore.getState().colorTable.get(cell.colorId);
        if (!color) return null;
        const hex = '#' + color.rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
        const nameParts = color.name.split(' / ');
        return (
          <div className="absolute z-50 pointer-events-none bg-surface-800 dark:bg-surface-700 border border-surface-600 dark:border-surface-500 rounded-xl px-3 py-2 shadow-2xl"
            style={{ left: offsetX + hoverCell.col * cellSize * zoom + stageRef.current?.x()! + cellSize * zoom + 12, top: offsetY + hoverCell.row * cellSize * zoom + stageRef.current?.y()! - 20 }}>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-lg border-2 border-white/20 flex-shrink-0" style={{ backgroundColor: hex }} />
              <div>
                <div className="text-sm font-bold text-white">{color.code}</div>
                <div className="text-[9px] text-surface-400 font-mono">rgb({color.rgb.join(',')})</div>
              </div>
            </div>
            <div className="text-xs text-surface-200 font-medium">{nameParts[0]}</div>
            {nameParts[1] && <div className="text-[9px] text-surface-400">{nameParts[1]}</div>}
          </div>
        );
      })()}

      {/* Bottom info bar */}
      <div className="absolute bottom-2 left-2 text-[10px] text-surface-400 pointer-events-none z-10 flex items-center gap-2">
        {hoverCell && <span>行{hoverCell.row + 1} 列{hoverCell.col + 1}</span>}
        {selectedCells.size > 0 && <span className="text-primary-400">| 选中 {selectedCells.size} 格</span>}
        {floating && <span className="text-green-400">| 浮动中 [Enter确认/Esc取消]</span>}
        {drawingMode === 'pan' && <span className="text-amber-400">| 移动画布模式 (Tab切换)</span>}
      </div>
    </div>
  );
}

function computeBoundsFromKeys(keys: Set<string>): { minRow: number; minCol: number; maxRow: number; maxCol: number } | null {
  if (keys.size === 0) return null;
  let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
  for (const key of keys) {
    const [r, c] = key.split(',').map(Number);
    if (r < minR) minR = r; if (r > maxR) maxR = r;
    if (c < minC) minC = c; if (c > maxC) maxC = c;
  }
  return { minRow: minR, minCol: minC, maxRow: maxR, maxCol: maxC };
}
