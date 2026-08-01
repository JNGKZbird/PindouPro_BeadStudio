import { useCallback } from 'react';
import { useProjectStore } from '@/store/useProjectStore';

/**
 * Resize an image using an offscreen canvas.
 * Returns resized ImageData.
 */
function resizeImageToCanvas(
  img: HTMLImageElement,
  targetWidth: number,
  targetHeight: number
): ImageData {
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  return ctx.getImageData(0, 0, targetWidth, targetHeight);
}

export function useImageProcessor() {
  const { sourceImage, config } = useProjectStore();

  const getProcessedImageData = useCallback((): ImageData | null => {
    if (!sourceImage) return null;
    return resizeImageToCanvas(sourceImage, config.width, config.height);
  }, [sourceImage, config.width, config.height]);

  const loadImageFromDataUrl = useCallback((dataUrl: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = dataUrl;
    });
  }, []);

  const loadImageFromFile = useCallback((file: File): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = reader.result as string;
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsDataURL(file);
    });
  }, []);

  return { getProcessedImageData, loadImageFromDataUrl, loadImageFromFile };
}
