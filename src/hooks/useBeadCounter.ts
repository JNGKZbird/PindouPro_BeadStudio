import { useMemo } from 'react';
import { useProjectStore } from '@/store/useProjectStore';
import type { ColorCount } from '@/types/bead';

export function useBeadCounter() {
  const pattern = useProjectStore((s) => s.pattern);

  const colorCounts = useMemo<ColorCount[]>(() => {
    return pattern?.colorCounts || [];
  }, [pattern?.colorCounts]);

  const totalBeads = useMemo(() => {
    return pattern?.totalBeads || 0;
  }, [pattern]);

  const totalColors = useMemo(() => {
    return pattern?.totalColors || 0;
  }, [pattern]);

  const boardsRequired = useMemo(() => {
    return pattern?.boardsRequired || { x: 0, y: 0, total: 0 };
  }, [pattern]);

  const getTextList = useMemo(() => {
    return () => {
      if (!colorCounts.length) return '';
      const lines = colorCounts.map(
        (c, i) => `${i + 1}. [${c.color.code}] ${c.color.name} × ${c.count} (${c.percentage.toFixed(1)}%)`
      );
      return `拼豆色号清单\n共 ${totalColors} 种颜色 / ${totalBeads} 颗珠子\n\n${lines.join('\n')}`;
    };
  }, [colorCounts, totalColors, totalBeads]);

  return { colorCounts, totalBeads, totalColors, boardsRequired, getTextList };
}
