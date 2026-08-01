import type { BeadCell, BeadColor } from '@/types/bead';

/** Grid metrics computed from canvas state */
export interface GridMetrics {
  rows: number;
  cols: number;
  cellSize: number;
  gridW: number;
  gridH: number;
  offsetX: number;
  offsetY: number;
  ruleSize: number;
}

/** Workshop canvas configuration */
export interface IWorkshopCanvas {
  width: number;           // 5-500
  height: number;
  paletteId: string;
  origin: { row: number; col: number };
  freeMode: boolean;
  showGrid: boolean;
  showRulers: boolean;
  showBoardGuides: boolean;
  pegboardSize: { w: number; h: number };
  backgroundColor: string;
}

/** Extended bead cell for workshop use (does not modify original BeadCell) */
export interface IWorkshopBeadCell extends BeadCell {
  locked?: boolean;
  metadata?: {
    placedAt?: string;
    placedBy?: string;
  };
}

/** Sparse cell storage entry */
export interface SparseCell {
  row: number;
  col: number;
  colorId: string;
}
