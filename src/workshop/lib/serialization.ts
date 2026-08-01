import type { ProjectFile } from '@/types/project';
import type { BeadColor } from '@/types/bead';
import type { IWorkshopCanvas } from '../types/canvas';
import type { IWorkshopLayer, WorkshopBlendMode } from '../types/layer';

/** .beadproj is a superset of .bead */
export interface BeadProjectFile extends ProjectFile {
  formatVersion: 'α-1.0';
  magic: 'BEADPROJ';
  metadata: {
    name: string;
    author: string;
    createdAt: string;
    modifiedAt: string;
    software: string;
    softwareVersion: string;
    totalBeads: number;
    totalColors: number;
  };
  canvas: {
    width: number;
    height: number;
    freeMode: boolean;
    origin: { row: number; col: number };
    pegboardSize: { w: number; h: number };
    backgroundColor: string;
  };
  palette: {
    paletteId: string;
    activeBrands: string[];
  };
  layers: SerializedLayer[];
  activeLayerId: string;
  colorTable: SerializedColorEntry[];
  display: {
    beadStyle: string;
    showGrid: boolean;
    showColorLabels: boolean;
    showRowColNumbers: boolean;
    showBoardGuides: boolean;
    zoom: number;
    viewportX: number;
    viewportY: number;
  };
  thumbnailBase64: string;
}

interface SerializedLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number;
  blendMode: WorkshopBlendMode;
  isReference: boolean;
  order: number;
  cells: Array<{ row: number; col: number; colorId: string }>;
  referenceImageBase64?: string;
}

interface SerializedColorEntry {
  id: string;
  brand: string;
  code: string;
  name: string;
  rgb: [number, number, number];
  category: string;
}

export function serializeProject(
  canvas: IWorkshopCanvas,
  cells: Map<string, { row: number; col: number; colorId: string }>,
  colorTable: Map<string, BeadColor>,
  layers: IWorkshopLayer[],
  activeLayerId: string,
  projectName: string,
  zoom: number,
  viewportX: number,
  viewportY: number,
): BeadProjectFile {
  const now = new Date().toISOString();
  const totalBeads = cells.size;
  const uniqueColors = new Set<string>();
  for (const [, cell] of cells) uniqueColors.add(cell.colorId);

  // Serialize layers
  const serializedLayers: SerializedLayer[] = layers.map((l) => ({
    id: l.id,
    name: l.name,
    visible: l.visible,
    locked: l.locked,
    opacity: l.opacity,
    blendMode: l.blendMode,
    isReference: l.isReference,
    order: l.order,
    cells: Array.from(l.cells.values()).map((c) => ({ row: c.row, col: c.col, colorId: c.colorId })),
  }));

  // If no layer store yet (Phase 1+), create a default layer from the workspace cells
  if (serializedLayers.length === 0 && cells.size > 0) {
    serializedLayers.push({
      id: 'default',
      name: '图层 1',
      visible: true,
      locked: false,
      opacity: 1,
      blendMode: 'normal',
      isReference: false,
      order: 0,
      cells: Array.from(cells.values()).map((c) => ({ row: c.row, col: c.col, colorId: c.colorId })),
    });
  }

  // Serialize color table
  const serializedColors: SerializedColorEntry[] = [];
  for (const [, color] of colorTable) {
    serializedColors.push({
      id: color.id,
      brand: color.brand || '',
      code: color.code,
      name: color.name,
      rgb: [...color.rgb],
      category: color.category,
    });
  }

  const beadproj: BeadProjectFile = {
    version: '1.0',
    pattern: null as any, // Keep .bead compatibility
    config: null as any,
    formatVersion: 'α-1.0',
    magic: 'BEADPROJ',
    metadata: {
      name: projectName,
      author: 'JNGKZbird',
      createdAt: now,
      modifiedAt: now,
      software: '拼豆创意工坊 BeadStudio α',
      softwareVersion: 'α-1.0',
      totalBeads,
      totalColors: uniqueColors.size,
    },
    canvas: {
      width: canvas.width,
      height: canvas.height,
      freeMode: canvas.freeMode,
      origin: { ...canvas.origin },
      pegboardSize: { ...canvas.pegboardSize },
      backgroundColor: canvas.backgroundColor,
    },
    palette: {
      paletteId: canvas.paletteId,
      activeBrands: [canvas.paletteId],
    },
    layers: serializedLayers,
    activeLayerId: activeLayerId || 'default',
    colorTable: serializedColors,
    display: {
      beadStyle: 'square',
      showGrid: canvas.showGrid,
      showColorLabels: false,
      showRowColNumbers: canvas.showRulers,
      showBoardGuides: canvas.showBoardGuides,
      zoom,
      viewportX,
      viewportY,
    },
    thumbnailBase64: '',
  };

  return beadproj;
}

export function deserializeProject(
  data: BeadProjectFile
): {
  canvas: IWorkshopCanvas;
  cells: Map<string, { row: number; col: number; colorId: string }>;
  colorTable: Map<string, BeadColor>;
  layers: IWorkshopLayer[];
  activeLayerId: string;
  projectName: string;
  zoom: number;
  viewportX: number;
  viewportY: number;
} {
  // Build color table
  const colorTable = new Map<string, BeadColor>();
  for (const ce of data.colorTable) {
    colorTable.set(ce.id, {
      id: ce.id,
      brand: ce.brand,
      code: ce.code,
      name: ce.name,
      rgb: ce.rgb,
      category: ce.category,
    });
  }

  // Build layers
  const layers: IWorkshopLayer[] = [];
  const allCells = new Map<string, { row: number; col: number; colorId: string }>();

  for (const sl of data.layers) {
    const cells = new Map<string, { row: number; col: number; colorId: string }>();
    for (const c of sl.cells) {
      cells.set(`${c.row},${c.col}`, { row: c.row, col: c.col, colorId: c.colorId });
      allCells.set(`${c.row},${c.col}`, { row: c.row, col: c.col, colorId: c.colorId });
    }
    layers.push({
      id: sl.id,
      name: sl.name,
      cells,
      visible: sl.visible,
      locked: sl.locked,
      opacity: sl.opacity,
      blendMode: sl.blendMode,
      isReference: sl.isReference,
      order: sl.order,
    });
  }

  // If no layers, cells go into workspace directly
  if (layers.length === 0) {
    for (const sl of data.layers) {
      for (const c of sl.cells) {
        allCells.set(`${c.row},${c.col}`, { row: c.row, col: c.col, colorId: c.colorId });
      }
    }
  }

  const canvas: IWorkshopCanvas = {
    width: data.canvas.width,
    height: data.canvas.height,
    paletteId: data.palette.paletteId,
    origin: data.canvas.origin,
    freeMode: data.canvas.freeMode,
    showGrid: data.display.showGrid,
    showRulers: data.display.showRowColNumbers,
    showBoardGuides: data.display.showBoardGuides,
    pegboardSize: data.canvas.pegboardSize,
    backgroundColor: data.canvas.backgroundColor,
  };

  return {
    canvas,
    cells: allCells,
    colorTable,
    layers,
    activeLayerId: data.activeLayerId || layers[0]?.id || '',
    projectName: data.metadata.name || '未命名',
    zoom: data.display.zoom || 1,
    viewportX: data.display.viewportX || 0,
    viewportY: data.display.viewportY || 0,
  };
}
