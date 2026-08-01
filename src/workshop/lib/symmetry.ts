/**
 * Symmetry point computation for drawing tools.
 */

export type SymmetryMode = 'none' | 'horizontal' | 'vertical' | 'quad' | 'radial-4' | 'radial-8';

interface SymmetryPoint {
  row: number;
  col: number;
}

/**
 * Compute all symmetry points for a given center coordinate.
 * @param row - original row
 * @param col - original col
 * @param centerR - symmetry center row
 * @param centerC - symmetry center column
 * @param mode - symmetry mode
 */
export function getSymmetryPoints(
  row: number,
  col: number,
  centerR: number,
  centerC: number,
  mode: SymmetryMode
): SymmetryPoint[] {
  // Always include the original point
  const points: SymmetryPoint[] = [{ row, col }];

  switch (mode) {
    case 'none':
      return points;

    case 'horizontal':
      // Reflect across horizontal axis
      points.push({
        row: 2 * centerR - row,
        col,
      });
      return points;

    case 'vertical':
      // Reflect across vertical axis
      points.push({
        row,
        col: 2 * centerC - col,
      });
      return points;

    case 'quad':
      // Horizontal + vertical = 4 points
      points.push(
        { row: 2 * centerR - row, col },
        { row, col: 2 * centerC - col },
        { row: 2 * centerR - row, col: 2 * centerC - col },
      );
      return points;

    case 'radial-4':
      // 90-degree rotational symmetry
      {
        const dr = row - centerR;
        const dc = col - centerC;
        points.push(
          { row: centerR - dc, col: centerC + dr },  // 90°
          { row: centerR - dr, col: centerC - dc },  // 180°
          { row: centerR + dc, col: centerC - dr },  // 270°
        );
      }
      return points;

    case 'radial-8':
      // 45-degree rotational + reflection = 8 points
      {
        const dr = row - centerR;
        const dc = col - centerC;
        points.push(
          { row: centerR - dc, col: centerC + dr },   // 90°
          { row: centerR - dr, col: centerC - dc },   // 180°
          { row: centerR + dc, col: centerC - dr },   // 270°
          { row: centerR + dr, col: centerC - dc },   // reflect vertical
          { row: centerR - dr, col: centerC + dc },   // reflect horizontal
          { row: centerR + dc, col: centerC + dr },   // reflect 45°
          { row: centerR - dc, col: centerC - dr },   // reflect 135°
        );
      }
      return points;

    default:
      return points;
  }
}

/**
 * Deduplicate symmetry points keeping only unique (row, col).
 */
export function dedupeSymmetryPoints(points: SymmetryPoint[]): SymmetryPoint[] {
  const seen = new Set<string>();
  const result: SymmetryPoint[] = [];
  for (const p of points) {
    const key = `${Math.round(p.row)},${Math.round(p.col)}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push({ row: Math.round(p.row), col: Math.round(p.col) });
    }
  }
  return result;
}
