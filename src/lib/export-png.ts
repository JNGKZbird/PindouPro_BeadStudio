import type { BeadPattern, BeadStyle } from '@/types/bead';
import { rgbToHex, darkenColor } from './color';
import { MIN_DIMENSION } from './constants';

interface PngExportOptions {
  scale: number; // 1x, 2x, 4x
  beadStyle: BeadStyle;
  showGrid: boolean;
  showColorLabels: boolean;
  showRowColNumbers: boolean;
  showBoardGuides: boolean;
  background: 'white' | 'transparent';
}

const DEFAULT_PNG_OPTIONS: PngExportOptions = {
  scale: 2,
  beadStyle: 'square',
  showGrid: true,
  showColorLabels: false,
  showRowColNumbers: true,
  showBoardGuides: false,
  background: 'white',
};

/**
 * Render a bead pattern to a canvas and return as a data URL.
 * Uses vanilla Canvas 2D API (not Konva) for export rendering.
 */
export async function renderPatternToPng(
  pattern: BeadPattern,
  options: Partial<PngExportOptions> = {}
): Promise<string> {
  const opts = { ...DEFAULT_PNG_OPTIONS, ...options };
  const { cells, config } = pattern;
  const rows = cells.length;
  const cols = cells[0]?.length || 0;
  if (rows === 0 || cols === 0) return '';

  const rulerSize = opts.showRowColNumbers ? 30 : 0;
  const cellSize = opts.scale * 16;
  const gap = opts.beadStyle === 'square' ? Math.max(1, opts.scale) : Math.max(1, opts.scale);
  const labelFontSize = Math.max(6, cellSize * 0.55);

  const canvasW = cols * cellSize + rulerSize;
  const canvasH = rows * cellSize + rulerSize;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d')!;

  // Background
  if (opts.background === 'white') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasW, canvasH);
  }

  // Draw ruler background
  if (opts.showRowColNumbers) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvasW, rulerSize);
    ctx.fillRect(0, 0, rulerSize, canvasH);
  }

  // Draw beads
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = cells[r][c];
      if (cell.color.id === '_EMPTY') continue; // skip empty cells → white background
      const x = rulerSize + c * cellSize;
      const y = rulerSize + r * cellSize;
      const hex = rgbToHex(cell.color.rgb[0], cell.color.rgb[1], cell.color.rgb[2]);

      if (opts.beadStyle === 'square') {
        ctx.fillStyle = hex;
        ctx.fillRect(x + gap / 2, y + gap / 2, cellSize - gap, cellSize - gap);
      } else if (opts.beadStyle === 'round') {
        const cx = x + cellSize / 2;
        const cy = y + cellSize / 2;
        const radius = (cellSize - gap) * 0.42;
        // Radial gradient for bead highlight
        const grad = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.3, radius * 0.1, cx, cy, radius);
        const lighterHex = lightenRgb(cell.color.rgb, 40);
        grad.addColorStop(0, lighterHex);
        grad.addColorStop(0.7, hex);
        grad.addColorStop(1, darkenColor(hex, 30));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = darkenColor(hex, 15);
        ctx.lineWidth = opts.scale;
        ctx.stroke();
      } else if (opts.beadStyle === 'hollow-round') {
        const cx = x + cellSize / 2;
        const cy = y + cellSize / 2;
        const radius = (cellSize - gap) * 0.42;
        ctx.fillStyle = '#f5f0e8';
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = hex;
        ctx.lineWidth = Math.max(1.5, opts.scale * 1.5);
        ctx.stroke();
        // Color label in center
        ctx.fillStyle = darkenColor(hex, 20);
        ctx.font = `bold ${labelFontSize}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cell.color.code, cx, cy);
      }
    }
  }

  // Draw grid
  if (opts.showGrid) {
    for (let r = 0; r <= rows; r++) {
      const y = rulerSize + r * cellSize;
      if (r % 10 === 0) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = Math.max(1, opts.scale * 1.5);
      } else {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = Math.max(0.5, opts.scale * 0.5);
      }
      ctx.beginPath();
      ctx.moveTo(rulerSize, y);
      ctx.lineTo(rulerSize + cols * cellSize, y);
      ctx.stroke();
    }
    for (let c = 0; c <= cols; c++) {
      const x = rulerSize + c * cellSize;
      if (c % 10 === 0) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = Math.max(1, opts.scale * 1.5);
      } else {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = Math.max(0.5, opts.scale * 0.5);
      }
      ctx.beginPath();
      ctx.moveTo(x, rulerSize);
      ctx.lineTo(x, rulerSize + rows * cellSize);
      ctx.stroke();
    }
  }

  // Draw color labels on beads (square & round modes)
  if (opts.showColorLabels && opts.beadStyle !== 'hollow-round' && cellSize >= 8 * opts.scale) {
    ctx.font = `${labelFontSize}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = cells[r][c];
        const cx = rulerSize + c * cellSize + cellSize / 2;
        const cy = rulerSize + r * cellSize + cellSize / 2;
        ctx.strokeStyle = darkenColor(rgbToHex(cell.color.rgb[0], cell.color.rgb[1], cell.color.rgb[2]), 30);
        ctx.lineWidth = Math.max(1, opts.scale);
        ctx.strokeText(cell.color.code, cx, cy);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(cell.color.code, cx, cy);
      }
    }
  }

  // Draw row/col numbers
  if (opts.showRowColNumbers) {
    ctx.font = `${Math.max(8, 10 * opts.scale)}px "JetBrains Mono", monospace`;
    ctx.fillStyle = '#64748b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const boardW = config.pegboardSize.w;
    const boardH = config.pegboardSize.h;

    for (let c = 0; c < cols; c++) {
      const x = rulerSize + c * cellSize + cellSize / 2;
      ctx.fillStyle = (c > 0 && c % boardW === 0) ? '#6366f1' : '#64748b';
      ctx.font = `${Math.max(8, 10 * opts.scale)}px "JetBrains Mono", monospace`;
      ctx.fillText(String(c + 1), x, rulerSize / 2);
    }
    for (let r = 0; r < rows; r++) {
      const y = rulerSize + r * cellSize + cellSize / 2;
      ctx.fillStyle = (r > 0 && r % boardH === 0) ? '#6366f1' : '#64748b';
      ctx.font = `${Math.max(8, 10 * opts.scale)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'right';
      ctx.fillText(String(r + 1), rulerSize - 4, y);
    }
  }

  // Draw board guides
  if (opts.showBoardGuides) {
    const pw = config.pegboardSize.w * cellSize;
    const ph = config.pegboardSize.h * cellSize;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(1, opts.scale);
    ctx.setLineDash([Math.max(4, 4 * opts.scale), Math.max(4, 4 * opts.scale)]);
    for (let bx = 1; bx < Math.ceil(cols / config.pegboardSize.w); bx++) {
      const x = rulerSize + bx * pw;
      ctx.beginPath();
      ctx.moveTo(x, rulerSize);
      ctx.lineTo(x, rulerSize + rows * cellSize);
      ctx.stroke();
    }
    for (let by = 1; by < Math.ceil(rows / config.pegboardSize.h); by++) {
      const y = rulerSize + by * ph;
      ctx.beginPath();
      ctx.moveTo(rulerSize, y);
      ctx.lineTo(rulerSize + cols * cellSize, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Board labels
    const bxCount = Math.ceil(cols / config.pegboardSize.w);
    const byCount = Math.ceil(rows / config.pegboardSize.h);
    ctx.font = `bold ${Math.max(10, 12 * opts.scale)}px sans-serif`;
    ctx.fillStyle = '#ef4444';
    for (let by = 0; by < byCount; by++) {
      for (let bx = 0; bx < bxCount; bx++) {
        const lx = rulerSize + bx * pw + pw / 2;
        const ly = rulerSize + by * ph + ph / 2;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`板 ${by + 1}-${bx + 1}`, lx, ly);
      }
    }
  }

  return canvas.toDataURL('image/png');
}

function lightenRgb(rgb: [number, number, number], amount: number): string {
  const r = Math.min(255, rgb[0] + amount);
  const g = Math.min(255, rgb[1] + amount);
  const b = Math.min(255, rgb[2] + amount);
  return `rgb(${r},${g},${b})`;
}
