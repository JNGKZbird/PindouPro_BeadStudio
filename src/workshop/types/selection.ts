/** A selection region on the canvas */
export interface IWorkshopSelection {
  id: string;
  type: 'rectangle' | 'magic';
  cellKeys: Set<string>;           // "${row},${col}"
  bounds: {
    minRow: number;
    minCol: number;
    maxRow: number;
    maxCol: number;
  };
  floating: boolean;
  floatingOffset?: { dRow: number; dCol: number };
}

/** Clipboard data for copy/paste operations */
export interface IClipboardData {
  cells: Map<string, { row: number; col: number; colorId: string }>;
  bounds: { rows: number; cols: number };
  sourceLayerId: string;
}
