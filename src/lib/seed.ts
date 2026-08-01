// @author JNGKZbird
// Seed encode/decode — binary + base16384 compact OR word mnemonic
// PDB1/PDW1: compact  |  PDB1-W/PDW1-W: word (助记词)

import type { BeadCell, BeadColor, PatternConfig, ColorCount } from '@/types/bead';

// ── Public types ──

export type SeedPrefix = 'PDB1' | 'PDW1' | 'PDB1-W' | 'PDW1-W';

export interface BlueprintSeed {
  prefix: 'PDB1' | 'PDB1-W';
  sourceName: string;
  width: number; height: number;
  paletteId: string; beadStyle: string;
  ditherMode: string; ditherStrength: number;
  brightness: number; contrast: number; saturation: number; simplifyLevel: number;
  colors: { id: string; code: string; rgb: [number, number, number] }[];
  cells: number[][];
}

export interface WorkshopLayerData {
  id: string; name: string;
  visible: boolean; locked: boolean;
  opacity: number; blendMode: string; isReference: boolean;
  cells: number[][];
}

export interface WorkshopSeed {
  prefix: 'PDW1' | 'PDW1-W';
  projectName: string;
  width: number; height: number;
  paletteId: string; backgroundColor: string;
  zoom: number; viewportX: number; viewportY: number;
  colors: { id: string; code: string; rgb: [number, number, number] }[];
  layers: WorkshopLayerData[];
  activeLayerId: string;
}

export type SeedData = BlueprintSeed | WorkshopSeed;

// ═══════════════════════════════════════════
// BASE16384 — 14 bits/char, pure CJK (U+4E00-U+8DFF)
// ═══════════════════════════════════════════

const B14_START = 0x4E00;
const B14_BITS = 14;
const B14_MASK = (1 << B14_BITS) - 1;

function b14Encode(buf: Uint8Array): string {
  let result = '';
  const len = buf.length;
  result += String.fromCodePoint(B14_START + ((len >> 28) & B14_MASK));
  result += String.fromCodePoint(B14_START + ((len >> 14) & B14_MASK));
  result += String.fromCodePoint(B14_START + (len & B14_MASK));
  let buffer = 0, bits = 0;
  const push = (v: number) => { result += String.fromCodePoint(B14_START + v); };
  for (const byte of buf) {
    buffer = (buffer << 8) | byte; bits += 8;
    while (bits >= B14_BITS) { push((buffer >>> (bits - B14_BITS)) & B14_MASK); bits -= B14_BITS; }
  }
  if (bits > 0) push((buffer << (B14_BITS - bits)) & B14_MASK);
  return result;
}

function b14Decode(str: string): Uint8Array {
  const cp = (i: number) => { const c = str.codePointAt(i) ?? B14_START; return c >= B14_START && c <= B14_START + B14_MASK ? c - B14_START : 0; };
  const len = (cp(0) << 28) | (cp(1) << 14) | cp(2);
  const out = new Uint8Array(len);
  let bi = 0, buffer = 0, bits = 0;
  for (let i = 3; i < str.length && bi < len; i++) {
    buffer = (buffer << B14_BITS) | cp(i); bits += B14_BITS;
    while (bits >= 8 && bi < len) { out[bi++] = (buffer >>> (bits - 8)) & 0xFF; bits -= 8; }
  }
  return out;
}

// ═══════════════════════════════════════════
// WORD MNEMONIC — 2048 two-char Chinese words, 11 bits each
// ═══════════════════════════════════════════

const FIRST = '明清风碧流飞松竹梅春桃柳荷菊兰秋长落繁皓彩惊细薄初晚归夜鹤燕蝶蝉蛙鹭鱼鹿白青红紫金玉石云水火山海天地日月星辰花草木林光雪霜露';
const SECOND = '月风海云空日星霞雷雨雾雪露霜花絮香光影涛声韵色山水石玉林竹松柳荷莲菊梅兰桂杏桃李燕莺鹤雁鹊鹭鸥鱼蛙蝉蝶蜂萤龙虎马牛鹿兔凤麟';
const WORDS: string[] = [];
for (const a of FIRST) for (const b of SECOND) { if (WORDS.length < 2048) WORDS.push(a + b); }

function wordEncode(buf: Uint8Array): string {
  const result: string[] = [];
  const len = buf.length;
  result.push(WORDS[(len >> 22) & 0x7FF], WORDS[(len >> 11) & 0x7FF], WORDS[len & 0x7FF]);
  let buffer = 0, bits = 0;
  for (const byte of buf) {
    buffer = (buffer << 8) | byte; bits += 8;
    while (bits >= 11) { result.push(WORDS[(buffer >>> (bits - 11)) & 0x7FF]); bits -= 11; }
  }
  if (bits > 0) result.push(WORDS[(buffer << (11 - bits)) & 0x7FF]);
  return result.join(' ');
}

function wordDecode(str: string): Uint8Array {
  const tokens = str.trim().split(/\s+/);
  if (tokens.length < 4) throw new Error('助记词种子太短');
  const wordIdx = new Map<string, number>();
  for (let i = 0; i < WORDS.length; i++) wordIdx.set(WORDS[i], i);
  const get = (t: string) => wordIdx.get(t) ?? 0;
  const len = (get(tokens[0]) << 22) | (get(tokens[1]) << 11) | get(tokens[2]);
  if (len === 0 || len > 50_000_000) throw new Error('助记词种子数据异常');
  const out = new Uint8Array(len);
  let bi = 0, buffer = 0, bits = 0;
  for (let i = 3; i < tokens.length && bi < len; i++) {
    buffer = (buffer << 11) | get(tokens[i]); bits += 11;
    while (bits >= 8 && bi < len) { out[bi++] = (buffer >>> (bits - 8)) & 0xFF; bits -= 8; }
  }
  return out;
}

// ═══════════════════════════════════════════
// Deflate helpers
// ═══════════════════════════════════════════

async function deflateRaw(buf: Uint8Array): Promise<Uint8Array> {
  try {
    const cs = new CompressionStream('deflate-raw');
    const w = cs.writable.getWriter(); w.write(buf); w.close();
    const r = cs.readable.getReader();
    const chunks: Uint8Array[] = [];
    while (true) { const { done, value } = await r.read(); if (done) break; chunks.push(value); }
    const total = chunks.reduce((s, c) => s + c.length, 0);
    const out = new Uint8Array(total); let off = 0;
    for (const c of chunks) { out.set(c, off); off += c.length; }
    return out;
  } catch { return buf; }
}

async function inflateRaw(buf: Uint8Array): Promise<Uint8Array> {
  try {
    const ds = new DecompressionStream('deflate-raw');
    const w = ds.writable.getWriter(); w.write(buf); w.close();
    const r = ds.readable.getReader();
    const chunks: Uint8Array[] = [];
    while (true) { const { done, value } = await r.read(); if (done) break; chunks.push(value); }
    const total = chunks.reduce((s, c) => s + c.length, 0);
    const out = new Uint8Array(total); let off = 0;
    for (const c of chunks) { out.set(c, off); off += c.length; }
    return out;
  } catch { return buf; }
}

// ═══════════════════════════════════════════
// Binary pack/unpack (for non-layer data)
// ═══════════════════════════════════════════

class BinWriter {
  private chunks: Uint8Array[] = []; private len = 0;
  u8(v: number) { const a = new Uint8Array(1); a[0] = v; this.chunks.push(a); this.len += 1; }
  u16(v: number) { const a = new Uint8Array(2); a[0] = v >> 8; a[1] = v & 0xff; this.chunks.push(a); this.len += 2; }
  str(s: string) { const e = new TextEncoder().encode(s); this.u16(e.length); this.chunks.push(e); this.len += e.length; }
  bytes(b: Uint8Array) { this.chunks.push(b); this.len += b.length; }
  f32(v: number) { const b = new ArrayBuffer(4); new DataView(b).setFloat32(0, v, false); this.bytes(new Uint8Array(b)); }
  build(): Uint8Array { const out = new Uint8Array(this.len); let off = 0; for (const c of this.chunks) { out.set(c, off); off += c.length; } return out; }
}

class BinReader {
  private pos = 0;
  constructor(private buf: Uint8Array) {}
  u8() { return this.buf[this.pos++]; }
  u16() { const v = (this.buf[this.pos] << 8) | this.buf[this.pos + 1]; this.pos += 2; return v; }
  str(): string { const len = this.u16(); const s = new TextDecoder().decode(this.buf.slice(this.pos, this.pos + len)); this.pos += len; return s; }
  bytes(n: number): Uint8Array { const b = this.buf.slice(this.pos, this.pos + n); this.pos += n; return b; }
  f32(): number { const v = new DataView(this.buf.buffer, this.buf.byteOffset + this.pos, 4).getFloat32(0, false); this.pos += 4; return Math.round(v * 100) / 100; }
}

// ═══════════════════════════════════════════
// ENCODE
// ═══════════════════════════════════════════

function packBlueprint(
  sourceName: string, cells: BeadCell[][], config: PatternConfig,
  colorList: [string, string, number, number, number][],
): Uint8Array {
  const h = cells.length, w = cells[0]?.length || 0;
  const wtr = new BinWriter();
  wtr.u8(0x50); wtr.u8(0x44); wtr.u8(0x42); wtr.u8(0x31);
  wtr.u16(w); wtr.u16(h);
  wtr.str(config.paletteId || 'perler');
  wtr.u8({ square: 0, round: 1, 'hollow-round': 2 }[config.beadStyle || 'square'] ?? 0);
  wtr.u8({ none: 0, 'floyd-steinberg': 1, atkinson: 2, ordered: 3 }[config.ditherMode] ?? 0);
  wtr.u16(Math.round(config.ditherStrength * 100));
  wtr.u8(config.brightness); wtr.u8(config.contrast); wtr.u8(config.saturation);
  wtr.u8(Math.round(config.simplifyLevel));
  wtr.u8(colorList.length);
  for (const [id, code, r, g, b] of colorList) { wtr.str(id); wtr.str(code); wtr.u8(r); wtr.u8(g); wtr.u8(b); }
  wtr.str(sourceName || '未命名');
  const cellBytes = new Uint8Array(w * h);
  for (let r = 0; r < h; r++)
    for (let c = 0; c < w; c++) {
      const cell = cells[r]?.[c];
      cellBytes[r * w + c] = (cell && cell.color.id !== '_EMPTY') ? (colorList.findIndex(cl => cl[0] === cell.color.id)) : 255;
    }
  wtr.bytes(cellBytes);
  return wtr.build();
}

async function binaryToSeed(bin: Uint8Array, prefix: 'PDB1' | 'PDW1', fmt: 'compact' | 'word'): Promise<string> {
  const compressed = await deflateRaw(bin);
  const p = fmt === 'word' ? prefix + '-W' : prefix;
  if (fmt === 'compact') return `${p}:${b14Encode(compressed)}`;
  return `${p}:${wordEncode(compressed)}`;
}

async function seedToBinary(seed: string): Promise<{ bin: Uint8Array; fmt: 'compact' | 'word' }> {
  const m = seed.match(/^(PDB1|PDW1)(-W)?:(.+)$/s);
  if (!m) throw new Error('无效的种子格式');
  const fmt: 'compact' | 'word' = m[2] === '-W' ? 'word' : 'compact';
  const payload = m[3];
  const compressed = fmt === 'compact' ? b14Decode(payload) : wordDecode(payload);
  const bin = await inflateRaw(compressed);
  return { bin, fmt };
}

export async function encodeBlueprintSeed(
  cells: BeadCell[][], config: PatternConfig, colorCounts: ColorCount[], sourceName: string,
  fmt: 'compact' | 'word' = 'compact',
): Promise<string> {
  const colorList: [string, string, number, number, number][] = [];
  for (const cc of colorCounts) {
    if (cc.color.id === '_EMPTY') continue;
    colorList.push([cc.color.id, cc.color.code, Math.round(cc.color.rgb[0]), Math.round(cc.color.rgb[1]), Math.round(cc.color.rgb[2])]);
  }
  const bin = packBlueprint(sourceName, cells, config, colorList);
  return binaryToSeed(bin, 'PDB1', fmt);
}

export async function encodeWorkshopSeed(
  canvas: { width: number; height: number; paletteId: string; backgroundColor: string },
  _compositeCells: Map<string, { row: number; col: number; colorId: string }>,
  colorTable: Map<string, BeadColor>,
  layers: { id: string; name: string; visible: boolean; locked: boolean; opacity: number; blendMode: string; isReference: boolean;
    cells: Map<string, { row: number; col: number; colorId: string }>; }[],
  activeLayerId: string, projectName: string,
  zoom: number, viewportX: number, viewportY: number,
  fmt: 'compact' | 'word' = 'compact',
): Promise<string> {
  if (!layers || layers.length === 0) throw new Error('导出失败：画布中没有图层数据');

  const colorList: [string, string, number, number, number][] = [];
  const colorIdx = new Map<string, number>();
  for (const [id, color] of colorTable) {
    if (id === '_EMPTY') continue;
    colorIdx.set(id, colorList.length);
    colorList.push([color.id, color.code, Math.round(color.rgb[0]), Math.round(color.rgb[1]), Math.round(color.rgb[2])]);
  }

  // Serialize everything as JSON (only 4-byte magic for validation)
  const layerJson = layers.map(l => {
    let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
    for (const [, cell] of l.cells) {
      if (cell.row < minR) minR = cell.row; if (cell.row > maxR) maxR = cell.row;
      if (cell.col < minC) minC = cell.col; if (cell.col > maxC) maxC = cell.col;
    }
    const flat: number[] = [];
    let ox = 0, oy = 0, lw = 0, lh = 0;
    if (l.cells.size > 0) {
      lh = maxR - minR + 1; lw = maxC - minC + 1;
      ox = minC; oy = minR;
      for (let i = 0; i < lw * lh; i++) flat.push(-1);
      for (const [, cell] of l.cells) {
        const idx = colorIdx.get(cell.colorId) ?? -1;
        flat[(cell.row - minR) * lw + (cell.col - minC)] = idx;
      }
    }
    return { id: l.id, n: l.name, v: l.visible, lk: l.locked, rf: l.isReference, op: l.opacity, bm: l.blendMode, ox, oy, lw, lh, d: flat };
  });

  const payload = {
    w: canvas.width, h: canvas.height,
    p: canvas.paletteId || 'perler', bg: canvas.backgroundColor || '#f8fafc',
    z: zoom, vx: viewportX, vy: viewportY,
    n: projectName || '未命名工坊项目',
    c: colorList.map(([id, code, r, g, b]) => [id, code, r, g, b]),
    ly: layerJson, al: activeLayerId,
  };

  const json = JSON.stringify(payload);
  const jsonBytes = new TextEncoder().encode(json);
  const bin = new Uint8Array(4 + jsonBytes.length);
  bin[0] = 0x50; bin[1] = 0x44; bin[2] = 0x57; bin[3] = 0x31; // "PDW1"
  bin.set(jsonBytes, 4);

  // Self-test
  try {
    const test = unpackWorkshop(bin);
    if (!test.layers || test.layers.length === 0) {
      throw new Error(`自检失败：编码后图层数据为空`);
    }
  } catch (e: any) {
    if (e.message && e.message.startsWith('自检')) throw e;
    throw new Error(`自检失败：${e.message}`);
  }

  return binaryToSeed(bin, 'PDW1', fmt);
}

// ═══════════════════════════════════════════
// DECODE
// ═══════════════════════════════════════════

function unpackBlueprint(bin: Uint8Array): BlueprintSeed {
  const r = new BinReader(bin);
  if (r.u8() !== 0x50 || r.u8() !== 0x44 || r.u8() !== 0x42 || r.u8() !== 0x31) throw new Error('不是有效的PDB1种子');
  const w = r.u16(), h = r.u16();
  const paletteId = r.str();
  const beadStyle = ['square', 'round', 'hollow-round'][r.u8()] || 'square';
  const ditherMode = ['none', 'floyd-steinberg', 'atkinson', 'ordered'][r.u8()] || 'none';
  const ditherStrength = r.u16() / 100;
  const bv = r.u8(), cv = r.u8(), sv = r.u8();
  const brightness = bv > 127 ? bv - 256 : bv;
  const contrast = cv > 127 ? cv - 256 : cv;
  const saturation = sv > 127 ? sv - 256 : sv;
  const simplifyLevel = r.u8();
  const colorCount = r.u8();
  const colors: { id: string; code: string; rgb: [number, number, number] }[] = [];
  for (let i = 0; i < colorCount; i++) {
    const id = r.str(), code = r.str();
    colors.push({ id, code, rgb: [r.u8(), r.u8(), r.u8()] });
  }
  const sourceName = r.str();
  const cells: number[][] = [];
  const cellBytes = r.bytes(w * h);
  for (let row = 0; row < h; row++) {
    const line: number[] = [];
    for (let col = 0; col < w; col++) line.push(cellBytes[row * w + col] === 255 ? -1 : cellBytes[row * w + col]);
    cells.push(line);
  }
  return { prefix: 'PDB1', sourceName, width: w, height: h, paletteId, beadStyle, ditherMode, ditherStrength, brightness, contrast, saturation, simplifyLevel, colors, cells };
}

function unpackWorkshop(bin: Uint8Array): WorkshopSeed {
  if (bin[0] !== 0x50 || bin[1] !== 0x44 || bin[2] !== 0x57 || bin[3] !== 0x31) throw new Error('不是有效的PDW1种子');
  const json = new TextDecoder().decode(bin.slice(4));
  const d = JSON.parse(json);

  const w: number = d.w, h: number = d.h;
  const colors: { id: string; code: string; rgb: [number, number, number] }[] =
    (d.c || []).map(([id, code, r, g, b]: any) => ({ id, code, rgb: [r, g, b] as [number, number, number] }));

  const layers: WorkshopLayerData[] = (d.ly || []).map((lj: any) => {
    const flat: number[] = lj.d || [];
    const ox: number = lj.ox ?? 0, oy: number = lj.oy ?? 0;
    const lw: number = lj.lw ?? (flat.length > 0 ? w : 0);
    const lh: number = lj.lh ?? (flat.length > 0 ? h : 0);
    // Reconstruct full-canvas 2D array from bounding-box flat data
    const cells: number[][] = [];
    for (let row = 0; row < h; row++) {
      const line: number[] = [];
      for (let col = 0; col < w; col++) {
        if (row >= oy && row < oy + lh && col >= ox && col < ox + lw) {
          line.push(flat[(row - oy) * lw + (col - ox)]);
        } else {
          line.push(-1);
        }
      }
      cells.push(line);
    }
    return {
      id: lj.id, name: lj.n,
      visible: lj.v !== false, locked: !!lj.lk, isReference: !!lj.rf,
      opacity: lj.op ?? 1, blendMode: lj.bm || 'normal',
      cells,
    };
  });

  return {
    prefix: 'PDW1', projectName: d.n || '',
    width: w, height: h,
    paletteId: d.p || 'perler', backgroundColor: d.bg || '#f8fafc',
    zoom: d.z ?? 1, viewportX: d.vx ?? 0, viewportY: d.vy ?? 0,
    colors, layers, activeLayerId: d.al || '',
  };
}

function detectAndParsePrefix(seed: string): SeedPrefix {
  const m = seed.match(/^(PDB1|PDW1)(-W)?:/);
  if (!m) throw new Error('无效的种子格式');
  return (m[1] + (m[2] || '')) as SeedPrefix;
}

export async function decodeBlueprintSeed(seed: string): Promise<BlueprintSeed> {
  const prefix = detectAndParsePrefix(seed);
  if (!prefix.startsWith('PDB1')) throw new Error(`这是创意工坊的种子，请在图片生成页面导入`);
  const { bin } = await seedToBinary(seed);
  const data = unpackBlueprint(bin);
  return { ...data, prefix: 'PDB1' };
}

export async function decodeWorkshopSeed(seed: string): Promise<WorkshopSeed> {
  const prefix = detectAndParsePrefix(seed);
  if (!prefix.startsWith('PDW1')) throw new Error(`这是图片生成的种子，请在创意工坊页面导入`);
  const { bin } = await seedToBinary(seed);
  const data = unpackWorkshop(bin);
  return { ...data, prefix: 'PDW1' };
}

export async function decodeSeed(seed: string): Promise<SeedData> {
  const prefix = detectAndParsePrefix(seed);
  if (prefix.startsWith('PDB1')) return decodeBlueprintSeed(seed);
  if (prefix.startsWith('PDW1')) return decodeWorkshopSeed(seed);
  throw new Error('不支持的种子版本');
}
