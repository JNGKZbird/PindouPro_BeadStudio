/** Blend mode for layer compositing */
export type WorkshopBlendMode = 'normal' | 'multiply' | 'screen' | 'overlay';

/** A single layer in the workshop canvas */
export interface IWorkshopLayer {
  id: string;
  name: string;
  cells: Map<string, { row: number; col: number; colorId: string }>;
  visible: boolean;
  locked: boolean;
  opacity: number;        // 0-1
  blendMode: WorkshopBlendMode;
  isReference: boolean;
  order: number;          // 0 = bottom-most
}

/** A reference image layer (does not participate in exports) */
export interface IReferenceLayer extends IWorkshopLayer {
  isReference: true;
  imageDataBase64: string;
  fitMode: 'fill' | 'fit' | 'stretch';
  imageScaleX: number;
  imageScaleY: number;
  imageOffsetX: number;
  imageOffsetY: number;
}
