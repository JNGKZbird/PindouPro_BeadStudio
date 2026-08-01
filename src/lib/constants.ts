import type { PatternConfig } from '@/types/bead';

export const DEFAULT_CONFIG: PatternConfig = {
  width: 50,
  height: 50,
  paletteId: 'universal',
  ditherMode: 'none',
  ditherStrength: 1.0,
  beadStyle: 'square',
  showGrid: true,
  showColorLabels: false,
  showRowColNumbers: false,
  showBoardGuides: false,
  labelFontSize: 2,
  labelOpacity: 100,
  pegboardSize: { w: 29, h: 29 },
  brightness: 0,
  contrast: 0,
  saturation: 0,
  simplifyLevel: 0,
  dragSensitivity: 1.0,
  zoomSensitivity: 1.0,
};

/** Simplify thresholds: percentage of total beads below which a color is considered "rare" */
export const SIMPLIFY_THRESHOLDS = [0, 0.1, 0.3, 0.8, 2, 5];

export const PRESET_SIZES = [
  { label: '1板 (29×29)', w: 29, h: 29 },
  { label: '1大板 (49×69)', w: 49, h: 69 },
  { label: '2×2小板 (58×58)', w: 58, h: 58 },
  { label: '3×3小板 (87×87)', w: 87, h: 87 },
  { label: '100×100', w: 100, h: 100 },
];

export const MIN_DIMENSION = 5;
export const MAX_DIMENSION = 500;
export const MAX_IMAGE_DIMENSION = 4096;

export const PEGBOARD_SIZES: Record<string, { w: number; h: number }> = {
  perler: { w: 29, h: 29 },
  hama: { w: 29, h: 29 },
  artkal: { w: 29, h: 29 },
  custom: { w: 29, h: 29 },
};
