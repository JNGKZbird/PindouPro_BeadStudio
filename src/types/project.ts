import type { BeadPattern, PatternConfig, AppStage, BeadCell } from './bead';

export interface ProjectFile {
  version: string;
  pattern: BeadPattern;
  config: PatternConfig;
  sourceImageBase64?: string;
}

export interface HistoryEntry {
  type: 'config-change' | 'pattern-regenerate';
  config: PatternConfig;
  cells: BeadCell[][] | null;
  timestamp: number;
}

export { type BeadPattern } from './bead';
