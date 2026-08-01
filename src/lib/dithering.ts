// @author JNGKZbird
import type { BeadColor } from '@/types/bead';
import { findNearestColor } from './color';

type DitherMode = 'none' | 'floyd-steinberg' | 'atkinson' | 'ordered';

interface PixelData {
  r: number; g: number; b: number;
}

function clamp(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

// 4x4 Bayer matrix
const BAYER_4 = [
  [ 0,  8,  2, 10],
  [12,  4, 14,  6],
  [ 3, 11,  1,  9],
  [15,  7, 13,  5],
];

/**
 * Quantize pixels with optional dithering.
 * Returns a 2D array of BeadCell.
 */
export function quantizeWithDithering(
  pixels: ImageData,
  palette: BeadColor[],
  mode: DitherMode,
  strength: number,
  brightness: number,
  contrast: number,
  saturation: number
): Array<{ row: number; col: number; color: BeadColor }> {
  const { data, width, height } = pixels;
  const result: Array<{ row: number; col: number; color: BeadColor }> = [];

  // Build float buffer for error diffusion
  const buf: PixelData[][] = [];
  for (let y = 0; y < height; y++) {
    buf[y] = [];
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      buf[y][x] = { r: data[i], g: data[i + 1], b: data[i + 2] };
    }
  }

  const applyAdjustments = (r: number, g: number, b: number): [number, number, number] => {
    // This is simplified - full adjustment functions from color.ts are used
    // For dithering we just apply clamping after error diffusion
    return [clamp(r), clamp(g), clamp(b)];
  };

  if (mode === 'none') {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = buf[y][x];
        const c = findNearestColor(p.r, p.g, p.b, palette);
        result.push({ row: y, col: x, color: c });
      }
    }
    return result;
  }

  if (mode === 'ordered') {
    const bayerSize = 4;
    const bayerScale = (strength * 64) / 16;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const p = buf[y][x];
        const threshold = BAYER_4[y % bayerSize][x % bayerSize] * bayerScale - bayerScale * 8;
        const nr = clamp(p.r + threshold);
        const ng = clamp(p.g + threshold);
        const nb = clamp(p.b + threshold);
        const c = findNearestColor(nr, ng, nb, palette);
        result.push({ row: y, col: x, color: c });
      }
    }
    return result;
  }

  // Error diffusion: Floyd-Steinberg or Atkinson
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = buf[y][x];
      const oldR = p.r, oldG = p.g, oldB = p.b;
      const c = findNearestColor(clamp(oldR), clamp(oldG), clamp(oldB), palette);
      result.push({ row: y, col: x, color: c });

      const errR = oldR - c.rgb[0];
      const errG = oldG - c.rgb[1];
      const errB = oldB - c.rgb[2];

      const dist = (dx: number, dy: number, w: number) => {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          buf[ny][nx].r += errR * w * strength;
          buf[ny][nx].g += errG * w * strength;
          buf[ny][nx].b += errB * w * strength;
        }
      };

      if (mode === 'floyd-steinberg') {
        dist(1, 0, 7 / 16);
        dist(-1, 1, 3 / 16);
        dist(0, 1, 5 / 16);
        dist(1, 1, 1 / 16);
      } else if (mode === 'atkinson') {
        const w = 1 / 8;
        dist(1, 0, w);
        dist(2, 0, w);
        dist(-1, 1, w);
        dist(0, 1, w);
        dist(1, 1, w);
        dist(0, 2, w);
      }
    }
  }

  return result;
}
