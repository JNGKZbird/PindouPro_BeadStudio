import { useRef, useEffect, useState } from 'react';
import { Layer, Line, Rect, Group } from 'react-konva';
import { useSelectionStore } from '../stores/useSelectionStore';
import { useWorkshopStore } from '../stores/useWorkshopStore';

interface Props {
  offsetX: number;
  offsetY: number;
  cellSize: number;
  rows: number;
  cols: number;
}

export function SelectionOverlay({ offsetX, offsetY, cellSize, rows, cols }: Props) {
  const selectionType = useSelectionStore((s) => s.selectionType);
  const bounds = useSelectionStore((s) => s.bounds);
  const floating = useSelectionStore((s) => s.floating);
  const floatingData = useSelectionStore((s) => s.floatingData);
  const floatingOffset = useSelectionStore((s) => s.floatingOffset);
  const selectedCells = useSelectionStore((s) => s.selectedCells);
  const moveFloating = useSelectionStore((s) => s.moveFloating);

  // Marching ants offset
  const [dashOffset, setDashOffset] = useState(0);

  useEffect(() => {
    if (!bounds || (selectionType !== 'rectangle' && selectionType !== 'magic')) return;
    let raf: number;
    let lastTime = performance.now();
    const animate = (time: number) => {
      setDashOffset((prev) => (prev + (time - lastTime) * 0.03) % 16);
      lastTime = time;
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [bounds, selectionType]);

  if (!bounds && !floating) return null;

  const cellKeys = selectedCells.size > 0 ? Array.from(selectedCells) : [];

  return (
    <>
      {/* Selection marching ants + magic highlights (non-interactive) */}
      <Layer listening={false}>
        {bounds && selectionType === 'rectangle' && (
          <Line
            points={[
              offsetX + bounds.minCol * cellSize, offsetY + bounds.minRow * cellSize,
              offsetX + (bounds.maxCol + 1) * cellSize, offsetY + bounds.minRow * cellSize,
              offsetX + (bounds.maxCol + 1) * cellSize, offsetY + (bounds.maxRow + 1) * cellSize,
              offsetX + bounds.minCol * cellSize, offsetY + (bounds.maxRow + 1) * cellSize,
            ]}
            closed
            stroke="#6366f1"
            strokeWidth={2}
            dash={[6, 4]}
            dashOffset={-dashOffset}
            fill="rgba(99,102,241,0.08)"
          />
        )}

        {bounds && selectionType === 'magic' && cellKeys.map((key) => {
          const [r, c] = key.split(',').map(Number);
          return (
            <Rect
              key={key}
              x={offsetX + c * cellSize + 1}
              y={offsetY + r * cellSize + 1}
              width={cellSize - 2}
              height={cellSize - 2}
              fill="rgba(99,102,241,0.25)"
              stroke="#6366f1"
              strokeWidth={1}
            />
          );
        })}
      </Layer>

      {/* Floating selection preview (interactive, draggable) */}
      {floating && floatingData && (
        <Layer>
          <Group
            x={offsetX + floatingOffset.dCol * cellSize}
            y={offsetY + floatingOffset.dRow * cellSize}
            draggable
            dragBoundFunc={(pos) => {
              const col = Math.round((pos.x - offsetX) / cellSize);
              const row = Math.round((pos.y - offsetY) / cellSize);
              return { x: offsetX + col * cellSize, y: offsetY + row * cellSize };
            }}
            onDragMove={(e) => {
              const col = Math.round((e.target.x() - offsetX) / cellSize);
              const row = Math.round((e.target.y() - offsetY) / cellSize);
              const cur = useSelectionStore.getState().floatingOffset;
              const dR = row - cur.dRow;
              const dC = col - cur.dCol;
              if (dR !== 0 || dC !== 0) {
                moveFloating(dR, dC);
              }
            }}
          >
            {/* Invisible hit area */}
            <Rect
              x={0} y={0}
              width={floatingData.bounds.cols * cellSize}
              height={floatingData.bounds.rows * cellSize}
              fill="transparent"
            />
            {/* Bead previews */}
            {Array.from(floatingData.cells.entries()).map(([key, cell]) => {
              const [r, c] = key.split(',').map(Number);
              const color = useWorkshopStore.getState().colorTable.get(cell.colorId);
              if (!color) return null;
              const hex = '#' + color.rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
              return (
                <Rect
                  key={key}
                  x={c * cellSize + 1}
                  y={r * cellSize + 1}
                  width={cellSize - 2}
                  height={cellSize - 2}
                  fill={hex}
                  opacity={0.6}
                />
              );
            })}
            {/* Green outline */}
            <Line
              points={[
                0, 0,
                floatingData.bounds.cols * cellSize, 0,
                floatingData.bounds.cols * cellSize, floatingData.bounds.rows * cellSize,
                0, floatingData.bounds.rows * cellSize,
              ]}
              closed
              stroke="#22c55e"
              strokeWidth={2}
              dash={[8, 4]}
            />
          </Group>
        </Layer>
      )}
    </>
  );
}
