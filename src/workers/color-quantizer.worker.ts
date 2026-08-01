import type { BeadColor, DitherMode } from '@/types/bead';
import { findNearestColor } from '@/lib/color';
import { quantizeWithDithering } from '@/lib/dithering';

interface WorkerInput {
  pixels: Uint8ClampedArray;
  width: number;
  height: number;
  palette: BeadColor[];
  ditherMode: DitherMode;
  ditherStrength: number;
  brightness: number;
  contrast: number;
  saturation: number;
}

interface WorkerProgress {
  type: 'progress';
  progress: number;
}

interface WorkerResult {
  type: 'result';
  cells: Array<{ row: number; col: number; color: BeadColor }>;
}

type WorkerMessage = WorkerProgress | WorkerResult;

self.onmessage = (e: MessageEvent<WorkerInput>) => {
  const { pixels, width, height, palette, ditherMode, ditherStrength, brightness, contrast, saturation } = e.data;

  try {
    const imageData = new ImageData(pixels, width, height);

    if (ditherMode === 'none') {
      // Direct nearest-neighbor (fastest path)
      const cells: Array<{ row: number; col: number; color: BeadColor }> = [];
      const totalPixels = width * height;

      for (let i = 0; i < totalPixels; i++) {
        const idx = i * 4;
        const color = findNearestColor(
          pixels[idx], pixels[idx + 1], pixels[idx + 2], palette
        );
        cells.push({
          row: Math.floor(i / width),
          col: i % width,
          color,
        });

        if (i % Math.max(1, Math.floor(totalPixels / 20)) === 0) {
          self.postMessage({ type: 'progress', progress: Math.round((i / totalPixels) * 100) });
        }
      }
      self.postMessage({ type: 'progress', progress: 100 });
      self.postMessage({ type: 'result', cells });
    } else {
      // Use dithering
      const progressFn = (pct: number) => {
        self.postMessage({ type: 'progress', progress: pct });
      };

      const flatResult = quantizeWithDithering(
        imageData, palette, ditherMode, ditherStrength, brightness, contrast, saturation
      );

      progressFn(100);
      self.postMessage({ type: 'result', cells: flatResult });
    }
  } catch (e: any) {
    self.postMessage({ type: 'result', cells: [], error: e.message });
  }
};
