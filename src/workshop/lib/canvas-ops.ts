import type Konva from 'konva';
import type { GridMetrics } from '../types/canvas';

/**
 * Convert screen coordinates to grid (row, col).
 * Returns null if outside the grid area.
 */
export function screenToGrid(
  screenX: number,
  screenY: number,
  stage: Konva.Stage | null,
  gridOffset: { x: number; y: number },
  cellSize: number,
  rows: number,
  cols: number,
  containerRect: DOMRect
): { row: number; col: number } | null {
  if (!stage) return null;
  const lx = (screenX - containerRect.left - stage.x()) / stage.scaleX();
  const ly = (screenY - containerRect.top - stage.y()) / stage.scaleY();
  const col = Math.floor((lx - gridOffset.x) / cellSize);
  const row = Math.floor((ly - gridOffset.y) / cellSize);
  if (row >= 0 && row < rows && col >= 0 && col < cols) {
    return { row, col };
  }
  return null;
}

/**
 * Convert grid (row, col) to stage coordinates (center of cell).
 */
export function gridToStage(
  row: number,
  col: number,
  gridOffset: { x: number; y: number },
  cellSize: number
): { x: number; y: number } {
  return {
    x: gridOffset.x + col * cellSize + cellSize / 2,
    y: gridOffset.y + row * cellSize + cellSize / 2,
  };
}

/**
 * Compute grid metrics for rendering.
 */
export function computeGridMetrics(
  rows: number,
  cols: number,
  containerW: number,
  containerH: number,
  showRulers: boolean
): GridMetrics {
  const ruleSize = showRulers ? 28 : 0;
  const availableW = containerW - ruleSize - 60;
  const availableH = containerH - ruleSize - 40;
  const cellSize = Math.max(4, Math.min(32,
    Math.floor(Math.min(availableW / cols, availableH / rows))
  ));
  return {
    rows,
    cols,
    cellSize,
    gridW: cols * cellSize,
    gridH: rows * cellSize,
    offsetX: ruleSize + 30,
    offsetY: ruleSize + 10,
    ruleSize,
  };
}

const cellKeyCache = new Map<string, string>();
export function cellKey(row: number, col: number): string {
  const raw = `${row},${col}`;
  const cached = cellKeyCache.get(raw);
  if (cached) return cached;
  cellKeyCache.set(raw, raw);
  return raw;
}

export function parseCellKey(key: string): [number, number] {
  const [r, c] = key.split(',').map(Number);
  return [r, c];
}
