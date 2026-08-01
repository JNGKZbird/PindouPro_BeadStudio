import type { BeadPattern, BeadCell } from '@/types/bead';

interface PyExportOptions {
  includeMatplotlib: boolean;
  dtype: 'int8' | 'int16';
  encodingStyle: 'numeric' | 'code';
}

const DEFAULT_PY_OPTIONS: PyExportOptions = {
  includeMatplotlib: true,
  dtype: 'int8',
  encodingStyle: 'numeric',
};

export function generatePythonScript(
  pattern: BeadPattern,
  options: Partial<PyExportOptions> = {}
): string {
  const opts = { ...DEFAULT_PY_OPTIONS, ...options };
  const { cells, config } = pattern;
  const rows = cells.length;
  const cols = cells[0]?.length || 0;
  if (rows === 0 || cols === 0) return '';

  // Build color map
  const uniqueColors = new Map<string, number>();
  let nextId = 1;
  for (const row of cells) {
    for (const cell of row) {
      if (!uniqueColors.has(cell.color.id)) {
        uniqueColors.set(cell.color.id, nextId++);
      }
    }
  }

  // Build matrix
  const matrixRows: string[] = [];
  for (let r = 0; r < rows; r++) {
    const rowVals = cells[r].map(c => uniqueColors.get(c.color.id) || 0);
    const rowStr = rowVals.map(v => String(v).padStart(3)).join(', ');
    matrixRows.push(`    [${rowStr}],   # Row ${r + 1}`);
  }

  // Build COLOR_MAP entries
  const colorMapEntries: string[] = [];
  for (const [id, numId] of uniqueColors) {
    const cell = findCell(cells, id);
    if (!cell) continue;
    const cc = cell.color;
    const hex = rgbToHexStr(cc.rgb);
    colorMapEntries.push(
      `    ${numId}: ("${cc.code}", "${cc.name}", (${cc.rgb[0]}, ${cc.rgb[1]}, ${cc.rgb[2]}), "${hex}"),`
    );
  }

  const dtype = opts.dtype === 'int16' ? 'np.int16' : 'np.int8';
  const hasMatplotlib = opts.includeMatplotlib;

  return `"""
拼豆图纸 - 由 拼豆Pro BeadStudio 生成
图纸尺寸: ${cols}×${rows} 珠子
生成时间: ${pattern.createdAt}
色号品牌: ${config.paletteId}
署名: JNGKZbird
"""

import numpy as np
${hasMatplotlib ? 'import matplotlib.pyplot as plt\nfrom matplotlib.patches import Rectangle' : '# matplotlib not included per export settings'}

# ===== 色号映射表 =====
# key: 矩阵中的数字编码, value: (色号, 颜色名, RGB, 十六进制颜色)
COLOR_MAP = {
${colorMapEntries.join('\n')}
}

# ===== 珠子矩阵 =====
# 二维数组，行=Y轴(上到下)，列=X轴(左到右)
# 每个数字对应 COLOR_MAP 的 key
PATTERN = np.array([
${matrixRows.join('\n')}
], dtype=${dtype})

# ===== 色号数量统计 =====
def print_statistics():
    """打印每种色号的数量统计（按数量降序）"""
    unique, counts = np.unique(PATTERN, return_counts=True)
    total = PATTERN.size
    stats = [(c, u) for u, c in zip(unique, counts)]
    stats.sort(reverse=True)

    print(f"{'色号':<8} {'颜色名':<20} {'数量':>6} {'占比':>8}")
    print("-" * 46)
    for count, code in stats:
        bead_code, color_name, rgb, hex_color = COLOR_MAP[code]
        pct = count / total * 100
        print(f"{bead_code:<8} {color_name:<20} {count:>6} {pct:>7.1f}%")
    print("-" * 46)
    print(f"{'合计':<8} {'':<20} {total:>6}")

${hasMatplotlib ? `
# ===== 可视化预览 =====
def preview():
    """使用 matplotlib 显示图纸预览"""
    H, W = PATTERN.shape

    # 构建 RGB 图像
    rgb_image = np.zeros((H, W, 3), dtype=np.uint8)
    for code, (_, _, rgb, _) in COLOR_MAP.items():
        rgb_image[PATTERN == code] = rgb

    fig, axes = plt.subplots(1, 2, figsize=(14, 7),
        gridspec_kw={'width_ratios': [1, 0.45]})

    # 左图：彩色图纸 + 网格线
    ax1 = axes[0]
    ax1.imshow(rgb_image, interpolation='nearest')

    # 网格线（每10格粗线）
    for i in range(0, W + 1):
        lw = 1.5 if i % 10 == 0 else 0.5
        ax1.axvline(i - 0.5, color='gray', linewidth=lw, alpha=0.6)
    for j in range(0, H + 1):
        lw = 1.5 if j % 10 == 0 else 0.5
        ax1.axhline(j - 0.5, color='gray', linewidth=lw, alpha=0.6)

    ax1.set_title(f'Bead Pattern ({W}x{H})', fontsize=14, fontweight='bold')
    ax1.set_xlabel('Column')
    ax1.set_ylabel('Row')
    ax1.set_xlim(-0.5, W - 0.5)
    ax1.set_ylim(H - 0.5, -0.5)

    # 右图：颜色图例
    ax2 = axes[1]
    ax2.axis('off')
    ax2.set_title('Color Legend', fontsize=14, fontweight='bold')

    unique_codes = sorted(np.unique(PATTERN), key=lambda c: -np.sum(PATTERN == c))
    y_pos = 0.95
    for code in unique_codes:
        bead_code, color_name, rgb, hex_color = COLOR_MAP[code]
        count = np.sum(PATTERN == code)
        ax2.add_patch(Rectangle((0.02, y_pos - 0.025), 0.04, 0.04,
            facecolor=hex_color, edgecolor='#333', linewidth=0.5,
            transform=ax2.transAxes))
        ax2.text(0.08, y_pos, f'[{bead_code}] {color_name}  x{count}',
            transform=ax2.transAxes, fontsize=9, va='center',
            fontfamily='monospace')
        y_pos -= 0.05
        if y_pos < 0.02:
            break

    plt.tight_layout()
    plt.show()
` : '# matplotlib preview disabled'}

# ===== 主入口 =====
if __name__ == '__main__':
    print_statistics()
    ${hasMatplotlib ? 'preview()' : 'pass'}
`;
}

function findCell(cells: BeadCell[][], colorId: string): BeadCell | null {
  for (const row of cells) {
    for (const cell of row) {
      if (cell.color.id === colorId) return cell;
    }
  }
  return null;
}

function rgbToHexStr(rgb: [number, number, number]): string {
  return '#' + rgb.map(c => Math.round(c).toString(16).padStart(2, '0')).join('');
}
