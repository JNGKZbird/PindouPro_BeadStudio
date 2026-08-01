import type { BeadColor } from './bead';

export interface PaletteBrand {
  id: string;
  name: string;
  country: string;
  pegboardSize: { w: number; h: number };
  colors: BeadColor[];
}
