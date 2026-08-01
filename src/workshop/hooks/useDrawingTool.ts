// @author JNGKZbird
import { useCallback, useRef } from 'react';
import { useWorkshopStore } from '../stores/useWorkshopStore';
import { useToolStore } from '../stores/useToolStore';
import { useWorkshopHistoryStore } from '../stores/useWorkshopHistoryStore';
import { floodFill } from '../lib/flood-fill';
import {
  bresenhamLine, thickLine, rectanglePoints, roundedRectPoints,
  getBrushOffsets, sprayPoints, snapAngle,
} from '../lib/drawing-algorithms';
import { getSymmetryPoints, dedupeSymmetryPoints, type SymmetryMode } from '../lib/symmetry';
import { magicWandSelect } from '../lib/magic-wand';
import { useSelectionStore } from '../stores/useSelectionStore';
import { useLayerStore } from '../stores/useLayerStore';
import type { WorkshopToolId } from '../types/tools';

export function useDrawingTool() {
  const drawnCells = useRef<Map<string, { prevColorId: string | null; newColorId: string }>>(new Map());
  const sprayInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  const pushState = useWorkshopHistoryStore((s) => s.pushState);

  const getColorAt = useCallback((row: number, col: number): [number, number, number] | null => {
    const key = `${row},${col}`;
    // Check workshop cells (composite) first
    const cell = useWorkshopStore.getState().cells.get(key);
    if (cell) {
      const color = useWorkshopStore.getState().colorTable.get(cell.colorId);
      if (color) return color.rgb;
    }
    // Also check reference layers
    const refLayers = useLayerStore.getState().layers.filter((l) => l.isReference && l.visible);
    for (const layer of refLayers) {
      const refCell = layer.cells.get(key);
      if (refCell) {
        const color = useWorkshopStore.getState().colorTable.get(refCell.colorId);
        if (color) return color.rgb;
      }
    }
    return null;
  }, []);

  const startDraw = useCallback((row: number, col: number) => {
    // Check if active layer is locked
    const activeLayer = useLayerStore.getState().getActiveLayer();
    if (activeLayer?.locked) return;

    const toolId = useToolStore.getState().activeToolId;
    const fgColor = useToolStore.getState().foregroundColor;
    const bgColor = useToolStore.getState().backgroundColor;
    const colorId = toolId === 'eraser' ? '_EMPTY' : fgColor?.id || '_EMPTY';
    const cells = useWorkshopStore.getState().cells;
    const canvas = useWorkshopStore.getState().canvas;
    const symMode = useToolStore.getState().symmetryMode;
    const centerR = Math.floor(canvas.height / 2);
    const centerC = Math.floor(canvas.width / 2);

    drawnCells.current.clear();

    const applyToCell = (r: number, c: number, skipRecord = false) => {
      if (r < 0 || r >= canvas.height || c < 0 || c >= canvas.width) return;
      const key = `${r},${c}`;
      if (!skipRecord && !drawnCells.current.has(key)) {
        const existing = cells.get(key);
        drawnCells.current.set(key, {
          prevColorId: existing?.colorId || null,
          newColorId: colorId,
        });
      }
      useWorkshopStore.getState().setCell(r, c, colorId);
    };

    const applyWithSymmetry = (r: number, c: number) => {
      const points = getSymmetryPoints(r, c, centerR, centerC, symMode as SymmetryMode);
      const deduped = dedupeSymmetryPoints(points);
      for (const p of deduped) applyToCell(p.row, p.col);
    };

    switch (toolId) {
      case 'pen':
        applyWithSymmetry(row, col);
        break;

      case 'brush': {
        const size = useToolStore.getState().brushSize;
        const shape = useToolStore.getState().brushShape;
        const offsets = getBrushOffsets(size, shape);
        for (const o of offsets) {
          applyWithSymmetry(row + o.row, col + o.col);
        }
        break;
      }

      case 'eraser': {
        const size = useToolStore.getState().brushSize;
        const shape = useToolStore.getState().brushShape;
        const offsets = getBrushOffsets(size, shape);
        for (const o of offsets) {
          const er = row + o.row, ec = col + o.col;
          if (er < 0 || er >= canvas.height || ec < 0 || ec >= canvas.width) continue;
          const key = `${er},${ec}`;
          if (!drawnCells.current.has(key)) {
            const existing = cells.get(key);
            drawnCells.current.set(key, {
              prevColorId: existing?.colorId || null,
              newColorId: '_EMPTY',
            });
          }
          useWorkshopStore.getState().eraseCell(er, ec);
        }
        break;
      }

      case 'fill': {
        const targetRgb = getColorAt(row, col);
        const tolerance = useToolStore.getState().tolerance;
        const { points } = floodFill(row, col, targetRgb, tolerance, canvas.height, canvas.width, (r, c) => {
          if (r === row && c === col) return null; // Skip self to flood all
          return getColorAt(r, c);
        });
        // Re-run to get all connected
        const allPoints = floodFill(row, col, targetRgb, tolerance, canvas.height, canvas.width, (r, c) => getColorAt(r, c));
        for (const p of allPoints.points) {
          applyToCell(p.row, p.col);
        }
        break;
      }

      case 'magic-wand': {
        // If clicking an already-selected cell, deselect all
        const cellKey = `${row},${col}`;
        if (useSelectionStore.getState().selectedCells.has(cellKey)) {
          useSelectionStore.getState().clearSelection();
          break;
        }
        // Only select colored cells, ignore empty areas
        if (!getColorAt(row, col)) break;
        const tolerance = useToolStore.getState().tolerance;
        const { points } = magicWandSelect(row, col, tolerance, canvas.height, canvas.width, (r, c) => {
          return getColorAt(r, c);
        });
        if (points.length > 0) {
          const keys = new Set<string>(points.map((p) => `${p.row},${p.col}`));
          let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
          for (const p of points) {
            if (p.row < minR) minR = p.row; if (p.row > maxR) maxR = p.row;
            if (p.col < minC) minC = p.col; if (p.col > maxC) maxC = p.col;
          }
          useSelectionStore.getState().setSelection(
            keys,
            { minRow: minR, minCol: minC, maxRow: maxR, maxCol: maxC },
            'magic'
          );
        }
        break;
      }

    }
  }, [getColorAt]);

  const continueDraw = useCallback((row: number, col: number) => {
    const activeLayer = useLayerStore.getState().getActiveLayer();
    if (activeLayer?.locked) return;
    const toolId = useToolStore.getState().activeToolId;
    if (toolId === 'fill' || toolId === 'eyedropper' || toolId === 'magic-wand') return;

    const fgColor = useToolStore.getState().foregroundColor;
    const colorId = toolId === 'eraser' ? '_EMPTY' : fgColor?.id || '_EMPTY';
    const cells = useWorkshopStore.getState().cells;
    const canvas = useWorkshopStore.getState().canvas;
    const symMode = useToolStore.getState().symmetryMode;
    const centerR = Math.floor(canvas.height / 2);
    const centerC = Math.floor(canvas.width / 2);

    const applyToCell = (r: number, c: number) => {
      if (r < 0 || r >= canvas.height || c < 0 || c >= canvas.width) return;
      const key = `${r},${c}`;
      if (!drawnCells.current.has(key)) {
        const existing = cells.get(key);
        drawnCells.current.set(key, {
          prevColorId: existing?.colorId || null,
          newColorId: colorId,
        });
      }
      useWorkshopStore.getState().setCell(r, c, colorId);
    };

    const applyWithSymmetry = (r: number, c: number) => {
      const points = getSymmetryPoints(r, c, centerR, centerC, symMode as SymmetryMode);
      const deduped = dedupeSymmetryPoints(points);
      for (const p of deduped) applyToCell(p.row, p.col);
    };

    if (toolId === 'pen') {
      applyWithSymmetry(row, col);
    } else if (toolId === 'brush') {
      const size = useToolStore.getState().brushSize;
      const shape = useToolStore.getState().brushShape;
      const offsets = getBrushOffsets(size, shape);
      for (const o of offsets) {
        applyWithSymmetry(row + o.row, col + o.col);
      }
    } else if (toolId === 'eraser') {
      const size = useToolStore.getState().brushSize;
      const shape = useToolStore.getState().brushShape;
      const offsets = getBrushOffsets(size, shape);
      for (const o of offsets) {
        const er = row + o.row, ec = col + o.col;
        if (er < 0 || er >= canvas.height || ec < 0 || ec >= canvas.width) continue;
        const key = `${er},${ec}`;
        if (!drawnCells.current.has(key)) {
          const existing = cells.get(key);
          drawnCells.current.set(key, {
            prevColorId: existing?.colorId || null,
            newColorId: '_EMPTY',
          });
        }
        useWorkshopStore.getState().eraseCell(er, ec);
      }
    }
  }, []);

  const endDraw = useCallback(() => {
    // Stop spray
    if (sprayInterval.current) {
      clearInterval(sprayInterval.current);
      sprayInterval.current = null;
    }

    if (drawnCells.current.size === 0) return;
    const changes: Array<{ key: string; prevColorId: string | null; newColorId: string | null }> = [];
    for (const [key, { prevColorId, newColorId }] of drawnCells.current) {
      changes.push({ key, prevColorId, newColorId });
    }
    pushState(changes);
    drawnCells.current.clear();
  }, [pushState]);

  // Shape tool operations (called on mouse up)
  const executeShape = useCallback((
    startR: number, startC: number,
    endR: number, endC: number,
    shiftKey: boolean,
    toolId: WorkshopToolId
  ) => {
    const activeLayer = useLayerStore.getState().getActiveLayer();
    if (activeLayer?.locked) return;
    const fgColor = useToolStore.getState().foregroundColor;
    const colorId = fgColor?.id || '_EMPTY';
    const cells = useWorkshopStore.getState().cells;
    const canvas = useWorkshopStore.getState().canvas;

    drawnCells.current.clear();

    const applyToCell = (r: number, c: number) => {
      if (r < 0 || r >= canvas.height || c < 0 || c >= canvas.width) return;
      const key = `${r},${c}`;
      if (!drawnCells.current.has(key)) {
        const existing = cells.get(key);
        drawnCells.current.set(key, {
          prevColorId: existing?.colorId || null,
          newColorId: colorId,
        });
      }
      useWorkshopStore.getState().setCell(r, c, colorId);
    };

    let points: Array<{ row: number; col: number }> = [];
    let snappedEndR = endR, snappedEndC = endC;

    if (shiftKey) {
      const snapped = snapAngle(startR, startC, endR, endC);
      snappedEndR = snapped.row;
      snappedEndC = snapped.col;
    }

    switch (toolId) {
      case 'line': {
        const lw = useToolStore.getState().lineWidth;
        points = thickLine(startR, startC, snappedEndR, snappedEndC, lw);
        break;
      }
      case 'rectangle': {
        const mode = useToolStore.getState().rectMode;
        const radius = useToolStore.getState().rectCornerRadius;
        points = roundedRectPoints(startR, startC, snappedEndR, snappedEndC, radius, mode);
        break;
      }


    }

    for (const p of points) applyToCell(p.row, p.col);

    // Push to history
    if (drawnCells.current.size === 0) return;
    const changes: Array<{ key: string; prevColorId: string | null; newColorId: string | null }> = [];
    for (const [key, { prevColorId, newColorId }] of drawnCells.current) {
      changes.push({ key, prevColorId, newColorId });
    }
    pushState(changes);
    drawnCells.current.clear();
  }, [pushState]);

  // Spray continuous
  const startSpray = useCallback((row: number, col: number) => {
    const activeLayer = useLayerStore.getState().getActiveLayer();
    if (activeLayer?.locked) return;
    const fgColor = useToolStore.getState().foregroundColor;
    const colorId = fgColor?.id || '_EMPTY';
    const cells = useWorkshopStore.getState().cells;
    const canvas = useWorkshopStore.getState().canvas;
    drawnCells.current.clear();

    const sprayTick = () => {
      const density = useToolStore.getState().sprayDensity;
      const scatter = useToolStore.getState().sprayScatter;
      const points = sprayPoints(row, col, density, scatter);
      for (const p of points) {
        if (p.row < 0 || p.row >= canvas.height || p.col < 0 || p.col >= canvas.width) continue;
        const key = `${p.row},${p.col}`;
        if (!drawnCells.current.has(key)) {
          const existing = cells.get(key);
          drawnCells.current.set(key, {
            prevColorId: existing?.colorId || null,
            newColorId: colorId,
          });
        }
        useWorkshopStore.getState().setCell(p.row, p.col, colorId);
      }
    };

    sprayTick(); // First tick immediately
    sprayInterval.current = setInterval(sprayTick, 50);
  }, []);

  return { startDraw, continueDraw, endDraw, executeShape, startSpray };
}
