/**
 * Transform operations: flip, rotate, move for selected cells.
 */

interface CellData {
  row: number;
  col: number;
  colorId: string;
}

interface TransformResult {
  cells: Map<string, CellData>;
  newBounds: { minRow: number; minCol: number; maxRow: number; maxCol: number };
}

/**
 * Flip cells horizontally within their bounding box.
 */
export function flipHorizontal(
  cells: Map<string, CellData>,
  bounds: { minRow: number; minCol: number; maxRow: number; maxCol: number }
): TransformResult {
  const result = new Map<string, CellData>();
  const maxC = bounds.maxCol;
  const minC = bounds.minCol;

  for (const [, cell] of cells) {
    const newCol = maxC - (cell.col - minC);
    result.set(`${cell.row},${newCol}`, { row: cell.row, col: newCol, colorId: cell.colorId });
  }

  return {
    cells: result,
    newBounds: { ...bounds },
  };
}

/**
 * Flip cells vertically within their bounding box.
 */
export function flipVertical(
  cells: Map<string, CellData>,
  bounds: { minRow: number; minCol: number; maxRow: number; maxCol: number }
): TransformResult {
  const result = new Map<string, CellData>();
  const maxR = bounds.maxRow;
  const minR = bounds.minRow;

  for (const [, cell] of cells) {
    const newRow = maxR - (cell.row - minR);
    result.set(`${newRow},${cell.col}`, { row: newRow, col: cell.col, colorId: cell.colorId });
  }

  return {
    cells: result,
    newBounds: { ...bounds },
  };
}

/**
 * Rotate cells 90° clockwise within their bounding box.
 */
export function rotateClockwise90(
  cells: Map<string, CellData>,
  bounds: { minRow: number; minCol: number; maxRow: number; maxCol: number }
): TransformResult {
  const result = new Map<string, CellData>();
  const maxR = bounds.maxRow;
  const minR = bounds.minRow;
  const minC = bounds.minCol;

  for (const [, cell] of cells) {
    const relR = cell.row - minR;
    const relC = cell.col - minC;
    const newR = relC;
    const newCol = maxR - minR - relR;
    result.set(`${newR + minR},${newCol + minC}`, {
      row: newR + minR, col: newCol + minC, colorId: cell.colorId,
    });
  }

  // After 90° rotation, bounds swap width and height
  const rows = bounds.maxRow - bounds.minRow + 1;
  const cols = bounds.maxCol - bounds.minCol + 1;
  return {
    cells: result,
    newBounds: {
      minRow: bounds.minRow,
      minCol: bounds.minCol,
      maxRow: bounds.minRow + cols - 1,
      maxCol: bounds.minCol + rows - 1,
    },
  };
}

/**
 * Rotate cells 90° counter-clockwise within their bounding box.
 */
export function rotateCounterClockwise90(
  cells: Map<string, CellData>,
  bounds: { minRow: number; minCol: number; maxRow: number; maxCol: number }
): TransformResult {
  const result = new Map<string, CellData>();
  const maxR = bounds.maxRow;
  const maxC = bounds.maxCol;
  const minR = bounds.minRow;
  const minC = bounds.minCol;

  for (const [, cell] of cells) {
    const relR = cell.row - minR;
    const relC = cell.col - minC;
    const newR = maxC - minC - relC;
    const newCol = relR;
    result.set(`${newR + minR},${newCol + minC}`, {
      row: newR + minR, col: newCol + minC, colorId: cell.colorId,
    });
  }

  const rows = bounds.maxRow - bounds.minRow + 1;
  const cols = bounds.maxCol - bounds.minCol + 1;
  return {
    cells: result,
    newBounds: {
      minRow: bounds.minRow,
      minCol: bounds.minCol,
      maxRow: bounds.minRow + cols - 1,
      maxCol: bounds.minCol + rows - 1,
    },
  };
}

/**
 * Move cells by offset (dRow, dCol). Returns cells with negative coordinates trimmed.
 */
export function moveCells(
  cells: Map<string, CellData>,
  dRow: number,
  dCol: number,
  canvasRows: number,
  canvasCols: number
): { cells: Map<string, CellData>; trimmed: number } {
  const result = new Map<string, CellData>();
  let trimmed = 0;

  for (const [, cell] of cells) {
    const nr = cell.row + dRow;
    const nc = cell.col + dCol;
    if (nr >= 0 && nr < canvasRows && nc >= 0 && nc < canvasCols) {
      result.set(`${nr},${nc}`, { row: nr, col: nc, colorId: cell.colorId });
    } else {
      trimmed++;
    }
  }

  return { cells: result, trimmed };
}
