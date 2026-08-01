import { create } from 'zustand';
import type { BeadColor } from '@/types/bead';
import type { WorkshopToolId } from '../types/tools';

export type SymmetryMode = 'none' | 'horizontal' | 'vertical' | 'quad' | 'radial-4' | 'radial-8';
export type BrushShape = 'square' | 'round';
export type RectMode = 'fill' | 'outline' | 'both';
export type DrawingMode = 'draw' | 'pan';

interface ToolState {
  activeToolId: WorkshopToolId;
  foregroundColor: BeadColor | null;
  backgroundColor: BeadColor | null;
  drawingMode: DrawingMode;

  // Tool options
  brushSize: number;
  brushShape: BrushShape;
  tolerance: number;
  fillCrossLayer: boolean;
  rectMode: RectMode;
  rectCornerRadius: number;
  lineWidth: number;
  sprayDensity: number;
  sprayScatter: number;
  symmetryMode: SymmetryMode;

  // Color history
  recentColors: Array<{ id: string; code: string; name: string; rgb: [number, number, number] }>;
  addRecentColor: (color: { id: string; code: string; name: string; rgb: [number, number, number] }) => void;

  // Display
  beadStyle: 'square' | 'round' | 'hollow-round';
  showGrid: boolean;
  showColorLabels: boolean;
  labelFontSize: number;
  labelOpacity: number;
  gradientFill: boolean;

  // Sensitivity
  panSensitivity: number;
  zoomSensitivity: number;

  // Actions
  setTool: (id: WorkshopToolId) => void;
  setOption: (key: string, value: any) => void;
  setBrushSize: (v: number) => void;
  setForegroundColor: (color: BeadColor | null) => void;
  setBackgroundColor: (color: BeadColor | null) => void;
  swapColors: () => void;
  resetColors: () => void;
  setDrawingMode: (mode: DrawingMode) => void;
  toggleDrawingMode: () => void;
}

export const useToolStore = create<ToolState>((set, get) => ({
  activeToolId: 'pen',
  foregroundColor: null,
  backgroundColor: null,
  drawingMode: 'pan',

  brushSize: 1,
  brushShape: 'square',
  tolerance: 10,
  fillCrossLayer: false,
  rectMode: 'fill',
  rectCornerRadius: 0,
  lineWidth: 1,
  sprayDensity: 50,
  sprayScatter: 2,
  symmetryMode: 'none',

  beadStyle: 'square',
  showGrid: true,
  showColorLabels: false,
  labelFontSize: 7,
  labelOpacity: 100,
  gradientFill: true,
  recentColors: [],
  addRecentColor: (color) => set((s) => {
    const filtered = s.recentColors.filter((c) => c.id !== color.id);
    const next = [color, ...filtered].slice(0, 10);
    return { recentColors: next };
  }),
  panSensitivity: 100,
  zoomSensitivity: 100,

  setTool: (id) => set({ activeToolId: id }),

  setOption: (key, value) => set({ [key]: value } as any),

  setBrushSize: (v) => set({ brushSize: v }),

  setForegroundColor: (color) => set({ foregroundColor: color }),

  setBackgroundColor: (color) => set({ backgroundColor: color }),

  swapColors: () => {
    const { foregroundColor, backgroundColor } = get();
    set({ foregroundColor: backgroundColor, backgroundColor: foregroundColor });
  },

  resetColors: () => {
    set({ foregroundColor: null, backgroundColor: null });
  },

  setDrawingMode: (mode) => set({ drawingMode: mode }),

  toggleDrawingMode: () => set((s) => ({
    drawingMode: s.drawingMode === 'draw' ? 'pan' : 'draw',
  })),
}));
