// @author JNGKZbird
import type { BeadColor, BeadCell, DitherMode } from '@/types/bead';
import { findNearestColor, adjustBrightness, adjustContrast, adjustSaturation, clamp } from './color';
import { quantizeWithDithering } from './dithering';

/**
 * Core: Convert raw pixel data (ImageData) to BeadCell[][] grid.
 * If the image needs resizing, do it before calling this function.
 */
export function pixelsToBeadCells(
  imageData: ImageData,
  palette: BeadColor[],
  ditherMode: DitherMode,
  ditherStrength: number,
  brightness: number,
  contrast: number,
  saturation: number,
  onProgress?: (pct: number) => void
): BeadCell[][] {
  const { data, width, height } = imageData;

  // Pre-adjust the raw pixel data
  const adjustedData = new Uint8ClampedArray(data.length);
  const totalPixels = width * height;

  for (let i = 0; i < totalPixels; i++) {
    const idx = i * 4;
    let r = data[idx];
    let g = data[idx + 1];
    let b = data[idx + 2];

    if (brightness !== 0) {
      [r, g, b] = adjustBrightness(r, g, b, brightness);
    }
    if (contrast !== 0) {
      [r, g, b] = adjustContrast(r, g, b, contrast);
    }
    if (saturation !== 0) {
      [r, g, b] = adjustSaturation(r, g, b, saturation);
    }

    adjustedData[idx] = clamp(r);
    adjustedData[idx + 1] = clamp(g);
    adjustedData[idx + 2] = clamp(b);
    adjustedData[idx + 3] = data[idx + 3];
  }

  const adjustedImageData = new ImageData(adjustedData, width, height);

  if (ditherMode === 'none') {
    // Direct nearest-neighbor (fast path, no dithering overhead)
    const cells: BeadCell[][] = [];
    for (let y = 0; y < height; y++) {
      const row: BeadCell[] = [];
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        const color = findNearestColor(
          adjustedData[i], adjustedData[i + 1], adjustedData[i + 2], palette
        );
        row.push({ row: y, col: x, color });
      }
      if (onProgress && y % Math.max(1, Math.floor(height / 20)) === 0) {
        onProgress(Math.round((y / height) * 100));
      }
      cells.push(row);
    }
    if (onProgress) onProgress(100);
    return cells;
  }

  // Use the dithering engine for other modes
  const flatResult = quantizeWithDithering(
    adjustedImageData, palette, ditherMode, ditherStrength, 0, 0, 0
  );

  // Convert flat array to 2D
  const cells: BeadCell[][] = [];
  for (let y = 0; y < height; y++) {
    cells[y] = [];
    for (let x = 0; x < width; x++) {
      const item = flatResult[y * width + x];
      cells[y][x] = { row: y, col: x, color: item.color };
    }
    if (onProgress && y % Math.max(1, Math.floor(height / 20)) === 0) {
      onProgress(Math.round((y / height) * 100));
    }
  }
  if (onProgress) onProgress(100);

  return cells;
}

/**
 * Simplify a bead pattern by merging rare colors into more common ones.
 * Uses deltaE2000 to find the most visually similar replacement.
 * @param cells - The original 2D bead cell array
 * @param palette - Available palette colors for replacement lookup
 * @param thresholdPct - Colors with percentage below this are considered "rare"
 * @returns New BeadCell[][] with rare colors replaced
 */
export function simplifyPattern(
  cells: BeadCell[][],
  palette: BeadColor[],
  thresholdPct: number
): BeadCell[][] {
  const rows = cells.length;
  const cols = cells[0]?.length || 0;
  const totalBeads = rows * cols;
  const thresholdCount = Math.max(1, (thresholdPct / 100) * totalBeads);

  // Count occurrences
  const countMap = new Map<string, number>();
  for (const row of cells) {
    for (const cell of row) {
      countMap.set(cell.color.id, (countMap.get(cell.color.id) || 0) + 1);
    }
  }

  // Identify rare and common colors
  const rareColorIds = new Set<string>();
  const commonColors: BeadColor[] = [];
  for (const [id, count] of countMap) {
    if (count < thresholdCount) {
      rareColorIds.add(id);
    } else {
      // Find the actual BeadColor object
      const color = findColorInCells(cells, id);
      if (color) commonColors.push(color);
    }
  }

  if (rareColorIds.size === 0 || commonColors.length === 0) {
    return cells; // Nothing to simplify
  }

  // Build nearest-color cache: for each rare color, find the best replacement
  const replacementCache = new Map<string, BeadColor>();
  for (const id of rareColorIds) {
    const rareColor = findColorInCells(cells, id);
    if (!rareColor) continue;
    // Find nearest common color using deltaE
    let bestColor = commonColors[0];
    let bestDist = Infinity;
    for (const cc of commonColors) {
      // Simple RGB distance is fast and good enough for this purpose
      const dr = rareColor.rgb[0] - cc.rgb[0];
      const dg = rareColor.rgb[1] - cc.rgb[1];
      const db = rareColor.rgb[2] - cc.rgb[2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) {
        bestDist = dist;
        bestColor = cc;
      }
    }
    replacementCache.set(id, bestColor);
  }

  // Apply replacements
  const newCells: BeadCell[][] = [];
  for (let r = 0; r < rows; r++) {
    const newRow: BeadCell[] = [];
    for (let c = 0; c < cols; c++) {
      const cell = cells[r][c];
      if (rareColorIds.has(cell.color.id)) {
        const replacement = replacementCache.get(cell.color.id);
        if (replacement) {
          newRow.push({ row: r, col: c, color: replacement });
        } else {
          newRow.push(cell);
        }
      } else {
        newRow.push(cell);
      }
    }
    newCells.push(newRow);
  }

  return newCells;
}

function findColorInCells(cells: BeadCell[][], id: string): BeadColor | null {
  for (const row of cells) {
    for (const cell of row) {
      if (cell.color.id === id) return cell.color;
    }
  }
  return null;
}

function clamp(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}
