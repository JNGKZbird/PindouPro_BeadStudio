// @author JNGKZbird
/**
 * CIE Lab color space conversion and Delta E 2000 color difference.
 * Reference: http://www.brucelindbloom.com/
 */

// D65 reference white
const REF_X = 95.047;
const REF_Y = 100.0;
const REF_Z = 108.883;

/** sRGB (0-255) to CIE Lab */
export function rgbToLab(r: number, g: number, b: number): [number, number, number] {
  let rr = r / 255;
  let gg = g / 255;
  let bb = b / 255;

  rr = rr > 0.04045 ? Math.pow((rr + 0.055) / 1.055, 2.4) : rr / 12.92;
  gg = gg > 0.04045 ? Math.pow((gg + 0.055) / 1.055, 2.4) : gg / 12.92;
  bb = bb > 0.04045 ? Math.pow((bb + 0.055) / 1.055, 2.4) : bb / 12.92;

  const x = (rr * 0.4124564 + gg * 0.3575761 + bb * 0.1804375) * 100;
  const y = (rr * 0.2126729 + gg * 0.7151522 + bb * 0.0721750) * 100;
  const z = (rr * 0.0193339 + gg * 0.1191920 + bb * 0.9503041) * 100;

  const fx = x / REF_X > 0.008856 ? Math.cbrt(x / REF_X) : (7.787 * x / REF_X) + 16 / 116;
  const fy = y / REF_Y > 0.008856 ? Math.cbrt(y / REF_Y) : (7.787 * y / REF_Y) + 16 / 116;
  const fz = z / REF_Z > 0.008856 ? Math.cbrt(z / REF_Z) : (7.787 * z / REF_Z) + 16 / 116;

  const L = (116 * fy) - 16;
  const a = 500 * (fx - fy);
  const bbLab = 200 * (fy - fz);

  return [L, a, bbLab];
}

/** Delta E 2000 color difference */
export function deltaE2000(lab1: [number, number, number], lab2: [number, number, number]): number {
  const [L1, a1, b1] = lab1;
  const [L2, a2, b2] = lab2;

  const C1 = Math.sqrt(a1 * a1 + b1 * b1);
  const C2 = Math.sqrt(a2 * a2 + b2 * b2);
  const CBar = (C1 + C2) / 2;

  const G = 0.5 * (1 - Math.sqrt(Math.pow(CBar, 7) / (Math.pow(CBar, 7) + Math.pow(25, 7))));
  const a1p = a1 * (1 + G);
  const a2p = a2 * (1 + G);

  const C1p = Math.sqrt(a1p * a1p + b1 * b1);
  const C2p = Math.sqrt(a2p * a2p + b2 * b2);

  let h1p = Math.atan2(b1, a1p);
  if (h1p < 0) h1p += 2 * Math.PI;
  let h2p = Math.atan2(b2, a2p);
  if (h2p < 0) h2p += 2 * Math.PI;

  const dLp = L2 - L1;
  const dCp = C2p - C1p;

  let dhp = h2p - h1p;
  if (dhp > Math.PI) dhp -= 2 * Math.PI;
  if (dhp < -Math.PI) dhp += 2 * Math.PI;
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(dhp / 2);

  const LBar = (L1 + L2) / 2;
  const CpBar = (C1p + C2p) / 2;

  let hpBar = (h1p + h2p) / 2;
  if (Math.abs(h1p - h2p) > Math.PI) {
    hpBar = hpBar - Math.PI;
  }
  if (hpBar < 0) hpBar += 2 * Math.PI;

  const T = 1 - 0.17 * Math.cos(hpBar - Math.PI / 6)
    + 0.24 * Math.cos(2 * hpBar)
    + 0.32 * Math.cos(3 * hpBar + Math.PI / 30)
    - 0.20 * Math.cos(4 * hpBar - 7 * Math.PI / 20);

  const dTheta = (30 * Math.PI) / 180 * Math.exp(-Math.pow((hpBar * 180 / Math.PI - 275) / 25, 2));

  const RC = 2 * Math.sqrt(Math.pow(CpBar, 7) / (Math.pow(CpBar, 7) + Math.pow(25, 7)));

  const SL = 1 + (0.015 * Math.pow(LBar - 50, 2)) / Math.sqrt(20 + Math.pow(LBar - 50, 2));
  const SC = 1 + 0.045 * CpBar;
  const SH = 1 + 0.015 * CpBar * T;

  const RT = -Math.sin(2 * dTheta) * RC;

  const term = Math.pow(dLp / SL, 2)
    + Math.pow(dCp / SC, 2)
    + Math.pow(dHp / SH, 2)
    + RT * (dCp / SC) * (dHp / SH);

  return Math.sqrt(Math.max(0, term));
}

/** Find nearest palette color by deltaE2000, with chroma-aware penalty */
export function findNearestColor(
  r: number, g: number, b: number,
  palette: import('@/types/bead').BeadColor[]
): import('@/types/bead').BeadColor {
  const lab = rgbToLab(r, g, b);
  // Source chroma: sqrt(a² + b²) — higher = more saturated
  const srcChroma = Math.sqrt(lab[1] * lab[1] + lab[2] * lab[2]);

  let best = palette[0];
  let bestDist = Infinity;
  for (const color of palette) {
    if (!color.lab) continue;
    let d = deltaE2000(lab, color.lab as [number, number, number]);
    // Penalize achromatic matches for chromatic source pixels
    if (srcChroma > 8) {
      const palChroma = Math.sqrt(color.lab[1] * color.lab[1] + color.lab[2] * color.lab[2]);
      if (palChroma < 3) {
        d *= 1 + (srcChroma / 30); // boost deltaE for gray/white matches
      }
    }
    if (d < bestDist) { bestDist = d; best = color; }
  }
  return best;
}

/** Adjust brightness: -50 to +50 */
export function adjustBrightness(r: number, g: number, b: number, value: number): [number, number, number] {
  const v = value * 2.55;
  return [
    Math.max(0, Math.min(255, r + v)),
    Math.max(0, Math.min(255, g + v)),
    Math.max(0, Math.min(255, b + v)),
  ];
}

/** Adjust contrast: -50 to +50 */
export function adjustContrast(r: number, g: number, b: number, value: number): [number, number, number] {
  const factor = (259 * (value + 255)) / (255 * (259 - value));
  return [
    Math.max(0, Math.min(255, factor * (r - 128) + 128)),
    Math.max(0, Math.min(255, factor * (g - 128) + 128)),
    Math.max(0, Math.min(255, factor * (b - 128) + 128)),
  ];
}

/** Adjust saturation: -50 to +50 */
export function adjustSaturation(r: number, g: number, b: number, value: number): [number, number, number] {
  const factor = 1 + value / 50;
  const gray = 0.299 * r + 0.587 * g + 0.114 * b;
  return [
    Math.max(0, Math.min(255, gray + factor * (r - gray))),
    Math.max(0, Math.min(255, gray + factor * (g - gray))),
    Math.max(0, Math.min(255, gray + factor * (b - gray))),
  ];
}

/** RGB to hex string */
export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(c => Math.round(c).toString(16).padStart(2, '0')).join('');
}

/** Lighten a hex color by a percentage (0-100) */
export function lightenColor(hex: string, percent: number): string {
  const num = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (num >> 16) + percent));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0x00FF) + percent));
  const b = Math.max(0, Math.min(255, (num & 0x0000FF) + percent));
  return rgbToHex(r, g, b);
}

/** Darken a hex color by a percentage (0-100) */
export function darkenColor(hex: string, percent: number): string {
  return lightenColor(hex, -percent);
}
