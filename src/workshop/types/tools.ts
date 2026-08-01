/** All available workshop tool identifiers */
export type WorkshopToolId =
  | 'pen' | 'brush' | 'eraser' | 'fill' | 'eyedropper'
  | 'line' | 'rectangle' | 'spray'
  | 'rect-select' | 'magic-wand' | 'move';

/** Tool category for grouping in toolbar */
export type ToolCategory = 'draw' | 'erase' | 'shape' | 'select' | 'utility';

/** A single configurable option for a tool */
export interface IToolOption {
  key: string;
  label: string;
  type: 'number' | 'boolean' | 'select';
  default: any;
  min?: number;
  max?: number;
  step?: number;
  options?: { label: string; value: any }[];
}

/** Full definition of a registered tool */
export interface IToolDefinition {
  id: WorkshopToolId;
  name: string;
  shortcut: string;
  icon: string;           // Lucide icon name
  category: ToolCategory;
  cursor: string;
  options: IToolOption[];
}
