// @author JNGKZbird
import type { PaletteBrand } from '@/types/palette';
import { rgbToLab } from './color';
import perlerData from '@/assets/palettes/perler.json';
import hamaData from '@/assets/palettes/hama.json';
import artkalData from '@/assets/palettes/artkal.json';
import artkalCData from '@/assets/palettes/artkal_c.json';
import nabbiData from '@/assets/palettes/nabbi.json';
import universalData from '@/assets/palettes/universal.json';

function precomputeLab(palette: PaletteBrand): PaletteBrand {
  return {
    ...palette,
    colors: palette.colors.map(c => ({
      ...c,
      lab: c.lab || rgbToLab(c.rgb[0], c.rgb[1], c.rgb[2]),
    })),
  };
}

const PALETTE_MAP: Record<string, PaletteBrand> = {
  perler: precomputeLab(perlerData as PaletteBrand),
  hama: precomputeLab(hamaData as PaletteBrand),
  artkal: precomputeLab(artkalData as PaletteBrand),
  artkal_c: precomputeLab(artkalCData as PaletteBrand),
  nabbi: precomputeLab(nabbiData as PaletteBrand),
  universal: precomputeLab(universalData as PaletteBrand),
};

export async function getPalette(brandId: string): Promise<PaletteBrand | null> {
  return PALETTE_MAP[brandId] || null;
}

/** Build a universal palette by merging only the selected sub-brands */
export async function getFilteredUniversal(brandIds: string[]): Promise<PaletteBrand | null> {
  const allColors: Array<{ id: string; code: string; name: string; rgb: [number,number,number]; category: string; source: string }> = [];

  for (const bid of brandIds) {
    const p = PALETTE_MAP[bid];
    if (!p) continue;
    for (const c of p.colors) {
      allColors.push({
        id: c.id,
        code: c.code,
        name: c.name,
        rgb: c.rgb,
        category: c.category,
        source: bid,
      });
    }
  }
  if (allColors.length === 0) return null;

  // Deduplicate by RGB proximity
  const merged: PaletteBrand['colors'] = [];
  const used = new Set<number>();
  for (let i = 0; i < allColors.length; i++) {
    if (used.has(i)) continue;
    const a = allColors[i];
    used.add(i);
    // Prefer Artkal codes
    let primary = a;
    for (let j = i + 1; j < allColors.length; j++) {
      if (used.has(j)) continue;
      const b = allColors[j];
      const dr = a.rgb[0] - b.rgb[0];
      const dg = a.rgb[1] - b.rgb[1];
      const db = a.rgb[2] - b.rgb[2];
      if (Math.sqrt(dr*dr + dg*dg + db*db) < 8) {
        if (b.source === 'artkal' || b.source === 'artkal_c') primary = b;
        used.add(j);
      }
    }
    merged.push({
      id: `univ-${merged.length}`,
      code: primary.code,
      name: primary.name,
      rgb: primary.rgb,
      category: primary.category,
      lab: rgbToLab(primary.rgb[0], primary.rgb[1], primary.rgb[2]),
    });
  }

  return {
    brand: 'universal',
    name: `通用综合 (${brandIds.length}品牌)`,
    country: '综合',
    version: '1.0',
    pegboardSize: { w: 29, h: 29 },
    colors: merged,
  };
}

// Helper for PaletteSelector useEffect
export async function loadPalette(brandId: string, activeBrands: string[]): Promise<PaletteBrand | null> {
  if (brandId === 'universal') {
    return getFilteredUniversal(activeBrands);
  }
  return PALETTE_MAP[brandId] || null;
}

export function clearPaletteCache() {}
