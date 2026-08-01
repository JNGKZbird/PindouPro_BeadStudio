import { floodFill } from './flood-fill';

export interface MagicWandResult {
  points: Array<{ row: number; col: number }>;
}

/**
 * Select a connected region of similar colors.
 * Reuses the flood-fill algorithm with the same tolerance logic.
 */
export function magicWandSelect(
  startRow: number,
  startCol: number,
  tolerance: number,
  rows: number,
  cols: number,
  getColorRgb: (r: number, c: number) => [number, number, number] | null
): MagicWandResult {
  // The seed color
  const targetRgb = getColorRgb(startRow, startCol);

  // If clicking on empty cell, select empty connected region
  if (targetRgb === null) {
    // Select empty region — iterate all connected empty cells
    // Flood fill with target = null selects the empty connected area
    const result = floodFill(startRow, startCol, null, tolerance, rows, cols, getColorRgb);
    return { points: result.points };
  }

  // Select connected cells within tolerance of seed color
  const result = floodFill(startRow, startCol, targetRgb, tolerance, rows, cols, getColorRgb);
  return { points: result.points };
}
