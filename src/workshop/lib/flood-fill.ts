/**
 * BFS flood-fill algorithm with tolerance support.
 */

interface FillResult {
  points: Array<{ row: number; col: number }>;
}

/**
 * Four-connected flood fill using iterative BFS/queue.
 * @param startRow, startCol - seed point
 * @param targetColorId - the color to replace
 * @param tolerance - RGB distance tolerance (0-100)
 * @param rows, cols - canvas bounds
 * @param getColorId - callback to get color at (r, c)
 * @param getColorRgb - callback to get RGB array at (r, c), or null if empty
 */
export function floodFill(
  startRow: number,
  startCol: number,
  targetRgb: [number, number, number] | null,
  tolerance: number,
  rows: number,
  cols: number,
  getColorRgb: (r: number, c: number) => [number, number, number] | null
): FillResult {
  const points: Array<{ row: number; col: number }> = [];
  const visited = new Set<string>();
  const threshold = tolerance * 4.41; // Convert 0-100 tolerance to RGB distance

  const queue: Array<[number, number]> = [[startRow, startCol]];
  const key = `${startRow},${startCol}`;
  visited.add(key);

  // Directions: up, down, left, right
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    points.push({ row: r, col: c });

    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const nkey = `${nr},${nc}`;
      if (visited.has(nkey)) continue;
      visited.add(nkey);

      const neighborRgb = getColorRgb(nr, nc);

      if (targetRgb === null) {
        // Target is empty - fill empty cells
        if (neighborRgb === null) {
          queue.push([nr, nc]);
        }
      } else {
        if (neighborRgb === null) continue;
        // Check if neighbor is within tolerance of target
        const dr_r = targetRgb[0] - neighborRgb[0];
        const dr_g = targetRgb[1] - neighborRgb[1];
        const dr_b = targetRgb[2] - neighborRgb[2];
        const dist = Math.sqrt(dr_r * dr_r + dr_g * dr_g + dr_b * dr_b);
        if (dist <= threshold) {
          queue.push([nr, nc]);
        }
      }
    }

    // Guard against excessive fill
    if (points.length > rows * cols) break;
  }

  return { points };
}
