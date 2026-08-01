// Shared cell timestamp tracking for gradient-fill animation.
// Used by both useWorkshopStore (write) and WorkshopCanvas (read/clean).

const FADE_DURATION = 300;

const timestamps = new Map<string, number>();
let animStarter: (() => void) | null = null;

export const cellTimestamps = timestamps;
export const FADE_MS = FADE_DURATION;

export function recordCellTimestamp(row: number, col: number) {
  timestamps.set(`${row},${col}`, performance.now());
  animStarter?.();
}

export function setAnimStarter(fn: (() => void) | null) {
  animStarter = fn;
}
