/**
 * Drawing algorithms for workshop tools.
 * Bresenham line, rectangle, brush patterns, spray.
 */

export interface Point { row: number; col: number; }

/** Bresenham line algorithm */
export function bresenhamLine(r0: number, c0: number, r1: number, c1: number): Point[] {
  const points: Point[] = [];
  let x0 = Math.round(c0), y0 = Math.round(r0);
  let x1 = Math.round(c1), y1 = Math.round(r1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  while (true) {
    points.push({ row: y0, col: x0 });
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return points;
}

/** Bresenham line with variable width (thick line) */
export function thickLine(r0: number, c0: number, r1: number, c1: number, width: number): Point[] {
  const core = bresenhamLine(r0, c0, r1, c1);
  if (width <= 1) return core;
  const result = new Map<string, Point>();
  const halfW = Math.floor(width / 2);
  for (const p of core) {
    for (let dr = -halfW; dr <= halfW; dr++) {
      for (let dc = -halfW; dc <= halfW; dc++) {
        const key = `${p.row + dr},${p.col + dc}`;
        if (!result.has(key)) {
          result.set(key, { row: p.row + dr, col: p.col + dc });
        }
      }
    }
  }
  return Array.from(result.values());
}

/** Rectangle fill or outline */
export function rectanglePoints(
  r0: number, c0: number, r1: number, c1: number,
  mode: 'fill' | 'outline' | 'both'
): Point[] {
  const minR = Math.min(r0, r1), maxR = Math.max(r0, r1);
  const minC = Math.min(c0, c1), maxC = Math.max(c0, c1);
  const result: Point[] = [];

  if (mode === 'fill' || mode === 'both') {
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        result.push({ row: r, col: c });
      }
    }
  }

  if (mode === 'outline' || mode === 'both') {
    const outlineSet = new Map<string, Point>();
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (r === minR || r === maxR || c === minC || c === maxC) {
          const key = `${r},${c}`;
          outlineSet.set(key, { row: r, col: c });
        }
      }
    }
    for (const p of outlineSet.values()) {
      result.push(p);
    }
  }

  return result;
}

/** Rounded rectangle */
export function roundedRectPoints(
  r0: number, c0: number, r1: number, c1: number,
  radius: number, mode: 'fill' | 'outline' | 'both'
): Point[] {
  if (radius <= 0) return rectanglePoints(r0, c0, r1, c1, mode);
  const minR = Math.min(r0, r1), maxR = Math.max(r0, r1);
  const minC = Math.min(c0, c1), maxC = Math.max(c0, c1);
  const r = Math.min(radius, Math.floor(Math.min(maxR - minR, maxC - minC) / 2));
  const result: Point[] = [];
  const set = new Map<string, Point>();

  function add(pt: Point) {
    const key = `${pt.row},${pt.col}`;
    if (!set.has(key)) { set.set(key, pt); result.push(pt); }
  }

  const innerR0 = minR + r, innerR1 = maxR - r;
  const innerC0 = minC + r, innerC1 = maxC - r;

  for (let row = minR; row <= maxR; row++) {
    for (let col = minC; col <= maxC; col++) {
      let inside = false;
      if (row >= innerR0 && row <= innerR1) {
        inside = col >= minC && col <= maxC;
      } else if (col >= innerC0 && col <= innerC1) {
        inside = row >= minR && row <= maxR;
      } else {
        // Corner zones - check distance from corner center
        const cr = row < innerR0 ? innerR0 : innerR1;
        const cc = col < innerC0 ? innerC0 : innerC1;
        const dr = row - cr, dc = col - cc;
        inside = (dr * dr + dc * dc) <= r * r;
      }
      if (inside) {
        if (mode === 'fill' || mode === 'both') add({ row, col });
        if (mode === 'outline') {
          // Check if adjacent cell is outside
          const neighbors = [[-1, 0], [1, 0], [0, -1], [0, 1]];
          let isEdge = false;
          for (const [nrx, ncx] of neighbors) {
            const nr = row + nrx, nc = col + ncx;
            const inCornerR = nr < innerR0 || nr > innerR1;
            const inCornerC = nc < innerC0 || nc > innerC1;
            if (inCornerR || inCornerC) {
              const cnr = nr < innerR0 ? innerR0 : innerR1;
              const cnc = nc < innerC0 ? innerC0 : innerC1;
              const ndr = nr - cnr, ndc = nc - cnc;
              if (ndr * ndr + ndc * ndc > r * r) { isEdge = true; break; }
            }
          }
          if (isEdge) add({ row, col });
        }
      }
    }
  }
  return result;
}

/** Brush shape offsets */
export function getBrushOffsets(size: number, shape: 'square' | 'round'): Point[] {
  const points: Point[] = [];
  const half = Math.floor(size / 2);
  if (shape === 'square') {
    for (let dr = -half; dr <= half; dr++) {
      for (let dc = -half; dc <= half; dc++) {
        points.push({ row: dr, col: dc });
      }
    }
  } else {
    const radius = size / 2;
    for (let dr = -half; dr <= half; dr++) {
      for (let dc = -half; dc <= half; dc++) {
        if (dr * dr + dc * dc <= radius * radius) {
          points.push({ row: dr, col: dc });
        }
      }
    }
  }
  return points;
}

/** Box-Muller random spray pattern */
export function sprayPoints(
  centerR: number, centerC: number,
  density: number, scatter: number
): Point[] {
  const points: Point[] = [];
  const count = Math.max(1, Math.round(density * 0.3));
  const sigma = scatter / 3;
  for (let i = 0; i < count; i++) {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    const offset = Math.round(z * sigma);
    // Random angle for another sample
    let u2 = 0, v2 = 0;
    while (u2 === 0) u2 = Math.random();
    while (v2 === 0) v2 = Math.random();
    const z2 = Math.sqrt(-2.0 * Math.log(u2)) * Math.sin(2.0 * Math.PI * v2);
    const offset2 = Math.round(z2 * sigma);
    points.push({ row: centerR + offset, col: centerC + offset2 });
  }
  return points;
}

/** Constrain line to 45-degree angles when shift is held */
export function snapAngle(r0: number, c0: number, r1: number, c1: number): { row: number; col: number } {
  const dr = r1 - r0;
  const dc = c1 - c0;
  const angle = Math.atan2(dr, dc);
  const snapped = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
  const dist = Math.sqrt(dr * dr + dc * dc);
  return {
    row: r0 + Math.round(Math.sin(snapped) * dist),
    col: c0 + Math.round(Math.cos(snapped) * dist),
  };
}
