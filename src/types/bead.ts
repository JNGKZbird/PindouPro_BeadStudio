/** 珠子渲染样式 */
export type BeadStyle = 'square' | 'round' | 'hollow-round';

/** 抖动画类型 */
export type DitherMode = 'none' | 'floyd-steinberg' | 'atkinson' | 'ordered';

/** 单个珠子颜色定义 */
export interface BeadColor {
  id: string;
  brand: string;
  code: string;
  name: string;
  rgb: [number, number, number];
  lab?: [number, number, number];
  category: string;
}

/** 图纸配置 */
export interface PatternConfig {
  width: number;
  height: number;
  paletteId: string;
  ditherMode: DitherMode;
  ditherStrength: number;
  beadStyle: BeadStyle;
  showGrid: boolean;
  showColorLabels: boolean;
  showRowColNumbers: boolean;
  showBoardGuides: boolean;
  pegboardSize: { w: number; h: number };
  brightness: number;
  contrast: number;
  saturation: number;
  simplifyLevel: number;
  dragSensitivity: number;
}

/** 图纸上单个珠子的数据 */
export interface BeadCell {
  row: number;
  col: number;
  color: BeadColor;
}

/** 色号统计条目 */
export interface ColorCount {
  color: BeadColor;
  count: number;
  percentage: number;
}

/** 工作流阶段 */
export type AppStage = 'import' | 'edit' | 'export' | 'blueprint';

export const EMPTY_COLOR: BeadColor = {
  id: '_EMPTY', code: '', name: '空', rgb: [0,0,0], category: '特殊',
};

