import type { ColorCount } from '@/types/bead';

export function generateCsv(colorCounts: ColorCount[], patternName: string): string {
  const bom = '﻿';
  const header = '序号,色号,颜色名,RGB,数量,占比(%)';
  const rows = colorCounts.map((cc, i) => {
    const rgb = cc.color.rgb.join(';');
    return `${i + 1},${cc.color.code},"${cc.color.name}",${rgb},${cc.count},${cc.percentage.toFixed(1)}`;
  });
  const total = colorCounts.reduce((s, c) => s + c.count, 0);
  const totalRow = `合计,,,${colorCounts.length}种颜色,${total},100.0`;
  return [bom, header, ...rows, totalRow].join('\n');
}
