import { useRef, useCallback } from 'react';
import type { BeadColor, BeadCell, DitherMode } from '@/types/bead';
import { pixelsToBeadCells } from '@/lib/bead-pattern';
import { useProjectStore } from '@/store/useProjectStore';

export function useColorQuantizer() {
  const workerRef = useRef<Worker | null>(null);
  const { setProcessingProgress, setIsProcessing, setPattern } = useProjectStore();

  const quantize = useCallback((
    imageData: ImageData,
    palette: BeadColor[],
    ditherMode: DitherMode,
    ditherStrength: number,
    brightness: number,
    contrast: number,
    saturation: number,
    useWorker = false
  ): Promise<BeadCell[][]> => {
    return new Promise((resolve, reject) => {
      setIsProcessing(true);
      setProcessingProgress(0);

      if (useWorker) {
        try {
          const worker = new Worker(
            new URL('@/workers/color-quantizer.worker.ts', import.meta.url),
            { type: 'module' }
          );
          workerRef.current = worker;

          worker.onmessage = (e) => {
            const msg = e.data;
            if (msg.type === 'progress') {
              setProcessingProgress(msg.progress);
            } else if (msg.type === 'result') {
              setIsProcessing(false);
              worker.terminate();
              workerRef.current = null;
              if (msg.error) {
                reject(new Error(msg.error));
              } else {
                // Convert flat to 2D
                const { width, height } = imageData;
                const cells: BeadCell[][] = [];
                for (let y = 0; y < height; y++) {
                  cells[y] = [];
                  for (let x = 0; x < width; x++) {
                    cells[y][x] = msg.cells[y * width + x];
                  }
                }
                resolve(cells);
              }
            }
          };

          worker.onerror = (e) => {
            setIsProcessing(false);
            worker.terminate();
            workerRef.current = null;
            reject(e);
          };

          worker.postMessage({
            pixels: imageData.data,
            width: imageData.width,
            height: imageData.height,
            palette,
            ditherMode,
            ditherStrength,
            brightness,
            contrast,
            saturation,
          });
        } catch {
          // Fall back to main thread
          runOnMainThread();
        }
      } else {
        runOnMainThread();
      }

      function runOnMainThread() {
        // Use setTimeout to let the UI update
        setTimeout(() => {
          try {
            const cells = pixelsToBeadCells(
              imageData, palette, ditherMode, ditherStrength,
              brightness, contrast, saturation,
              (pct) => setProcessingProgress(pct)
            );
            setIsProcessing(false);
            resolve(cells);
          } catch (e) {
            setIsProcessing(false);
            reject(e);
          }
        }, 50);
      }
    });
  }, [setIsProcessing, setProcessingProgress]);

  const cancelQuantize = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
      setIsProcessing(false);
    }
  }, [setIsProcessing]);

  return { quantize, cancelQuantize };
}
