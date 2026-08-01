import { useState, useCallback, useRef } from 'react';
import { Upload, Image, Clipboard, PenLine, X, FolderOpen, Dices } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useProjectStore } from '@/store/useProjectStore';
import { useWorkshopStore } from '@/workshop/stores/useWorkshopStore';
import { useLayerStore } from '@/workshop/stores/useLayerStore';
import { useImageProcessor } from '@/hooks/useImageProcessor';
import { useHistoryStore } from '@/store/useHistoryStore';
import { decodeBlueprintSeed, decodeWorkshopSeed } from '@/lib/seed';
import { DEFAULT_CONFIG } from '@/lib/constants';

async function openProjectFilePicker(): Promise<any | null> {
  if (!window.electronAPI?.pickBeadFile) return null;
  const fp = await window.electronAPI.pickBeadFile();
  if (!fp) return null;
  const data = await window.electronAPI.readFileJson(fp);
  if (!data) return null;
  data._filePath = fp;
  return data;
}

function openProjectFromData(data: any) {
  const store = useProjectStore.getState();
  const cfg = data.config || {};
  store.setConfig({ ...cfg });
  if (data.pattern) store.setPatternFull(data.pattern);
  useHistoryStore.getState().clear();
  store.setStage('edit');
}

export function ImageImport() {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [overwriteDlg, setOverwriteDlg] = useState<{ type: 'image' | 'workshop'; onProceed: () => void } | null>(null);
  const [secondConfirm, setSecondConfirm] = useState(false);
  const [deleteDlg, setDeleteDlg] = useState<'image' | 'workshop' | null>(null);
  const navigate = useNavigate();
  const { setSourceImage } = useProjectStore();
  const { loadImageFromFile, loadImageFromDataUrl } = useImageProcessor();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [seedInput, setSeedInput] = useState('');
  const [seedMsg, setSeedMsg] = useState<string | null>(null);
  const [seedMsgOk, setSeedMsgOk] = useState(true);
  const [seedLoading, setSeedLoading] = useState(false);

  const handleImportSeed = async () => {
    const s = seedInput.trim();
    if (!s) return;
    setSeedLoading(true);
    setSeedMsg(null);
    try {
      const data = await decodeBlueprintSeed(s);
      // Build BeadCell[][] from seed
      const colorMap = new Map<string, { id: string; code: string; name: string; rgb: [number, number, number]; category: string }>();
      for (const c of data.colors) {
        colorMap.set(c.id, { id: c.id, code: c.code, name: c.code, rgb: c.rgb, category: '' });
      }
      const cells: any[][] = [];
      for (let r = 0; r < data.height; r++) {
        const row: any[] = [];
        for (let c = 0; c < data.width; c++) {
          const idx = data.cells[r]?.[c] ?? -1;
          if (idx >= 0 && idx < data.colors.length) {
            row.push({ row: r, col: c, color: { ...colorMap.get(data.colors[idx].id)!, id: data.colors[idx].id, code: data.colors[idx].code, rgb: data.colors[idx].rgb } });
          } else {
            row.push({ row: r, col: c, color: { id: '_EMPTY', code: '', name: '', rgb: [0, 0, 0] as [number, number, number], category: '' } });
          }
        }
        cells.push(row);
      }
      const store = useProjectStore.getState();
      store.setConfig({ ...DEFAULT_CONFIG, width: data.width, height: data.height, paletteId: data.paletteId, beadStyle: data.beadStyle as any, ditherMode: data.ditherMode as any, ditherStrength: data.ditherStrength, brightness: data.brightness, contrast: data.contrast, saturation: data.saturation, simplifyLevel: data.simplifyLevel });
      // Clear old source image & autosave so seed data doesn't interfere
      store.sourceImage = null;
      store.sourceImageDataUrl = null;
      try { localStorage.removeItem('pingdou-autosave'); } catch {}
      store.setPattern(cells);
      store.setStage('edit');
      setSeedMsgOk(true);
      setSeedMsg(`已导入: ${data.sourceName}`);
      setSeedInput('');
    } catch (e: any) {
      setSeedMsgOk(false);
      setSeedMsg(e.message || '导入失败');
    }
    setSeedLoading(false);
  };

  const handleImportWorkshopSeed = async () => {
    const s = seedInput.trim();
    if (!s) return;
    setSeedLoading(true);
    setSeedMsg(null);
    try {
      const data = await decodeWorkshopSeed(s);

      // Validate
      if (!data.layers || data.layers.length === 0) throw new Error('种子中没有图层数据');
      if (!data.colors || data.colors.length === 0) throw new Error('种子中没有颜色数据');

      // Build color table
      const palette = await import('@/lib/palettes').then(m => m.getPalette(data.paletteId));
      const colorTable = new Map<string, any>();
      if (palette) { for (const c of palette.colors) colorTable.set(c.id, c); }
      for (const c of data.colors) {
        if (!colorTable.has(c.id)) colorTable.set(c.id, { id: c.id, code: c.code, name: c.code, rgb: c.rgb, category: '' });
      }

      // Build layer cell Maps from decoded 2D arrays
      let totalCells = 0;
      const layerCellsArr: Map<string, { row: number; col: number; colorId: string }>[] = [];
      for (const sl of data.layers) {
        const lc = new Map<string, { row: number; col: number; colorId: string }>();
        for (let r = 0; r < sl.cells.length; r++) {
          const row = sl.cells[r];
          if (!row) continue;
          for (let c = 0; c < row.length; c++) {
            const idx = row[c];
            if (idx >= 0 && idx < data.colors.length) {
              const colorId = data.colors[idx].id;
              lc.set(`${r},${c}`, { row: r, col: c, colorId });
              totalCells++;
            }
          }
        }
        layerCellsArr.push(lc);
      }

      // Build composite from visible, non-reference layers (top-first = reverse order)
      const composite = new Map<string, { row: number; col: number; colorId: string }>();
      for (let i = data.layers.length - 1; i >= 0; i--) {
        const l = data.layers[i];
        if (!l.visible || l.isReference) continue;
        for (const [key, cell] of layerCellsArr[i]) {
          if (!composite.has(key)) composite.set(key, cell);
        }
      }

      if (composite.size === 0 && totalCells > 0) throw new Error('所有图层均不可见或被标记为参考层');

      // Set workshop store state
      const ws = useWorkshopStore.getState();
      ws.canvas = {
        width: data.width, height: data.height, paletteId: data.paletteId,
        origin: { row: 0, col: 0 }, freeMode: false,
        showGrid: true, showRulers: false, showBoardGuides: false,
        pegboardSize: { w: 29, h: 29 }, backgroundColor: data.backgroundColor || '#f8fafc',
      };
      useWorkshopStore.setState({
        cells: composite,
        colorTable,
        zoom: data.zoom || 1, viewportX: data.viewportX || 0, viewportY: data.viewportY || 0,
        projectName: data.projectName,
        activeColorId: data.colors[0]?.id || null,
      });

      // Restore layer store
      const restoredLayers = data.layers.map((sl, i) => ({
        id: sl.id, name: sl.name, cells: layerCellsArr[i],
        visible: sl.visible, locked: sl.locked,
        opacity: sl.opacity, blendMode: sl.blendMode,
        isReference: sl.isReference, order: i,
        imageDataBase64: null,
      }));
      useLayerStore.setState({
        layers: restoredLayers as any,
        activeLayerId: data.activeLayerId || (restoredLayers[0]?.id ?? ''),
      });

      useWorkshopStore.getState().setSourceFile(null);
      try { localStorage.setItem('pingdou-workshop-resume', '1'); } catch {}

      const cellInfo = composite.size > 0 ? `${composite.size} 珠` : '空画布';
      setSeedMsgOk(true);
      setSeedMsg(`已导入: ${data.projectName} (${data.width}×${data.height}, ${cellInfo})`);
      setSeedInput('');
      navigate('/workshop');
    } catch (e: any) {
      setSeedMsgOk(false);
      setSeedMsg(e.message || '导入失败');
    }
    setSeedLoading(false);
  };

  const checkOverwriteThen = (type: 'image' | 'workshop', onProceed: () => void) => {
    const key = type === 'image' ? 'pingdou-autosave' : 'pingdou-workshop-autosave';
    try {
      if (localStorage.getItem(key)) { setOverwriteDlg({ type, onProceed }); return; }
    } catch {}
    onProceed();
  };

  const handleSaveAndNew = async (type: 'image' | 'workshop') => {
    if (type === 'image') {
      const { saveProject } = await import('@/lib/project-io');
      await saveProject();
    } else {
      const store = useWorkshopStore.getState();
      if (store.cells.size > 0) {
        try { localStorage.removeItem('pingdou-workshop-autosave'); } catch {}
        // Quick save without full conversion
      }
    }
    const key = type === 'image' ? 'pingdou-autosave' : 'pingdou-workshop-autosave';
    try { localStorage.removeItem(key); } catch {}
    setOverwriteDlg(null);
  };

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    if (!file.type.match(/^image\/(png|jpeg|gif|webp|bmp)/)) {
      setError('不支持的图片格式，请使用 PNG、JPG、WebP、GIF 或 BMP');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setError('图片文件过大，请选择小于 50MB 的图片');
      return;
    }
    try {
      const img = await loadImageFromFile(file);
      // Auto-set initial dimensions preserving aspect ratio
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;
      const maxDim = 50;
      let nw: number, nh: number;
      if (iw >= ih) {
        nw = maxDim;
        nh = Math.max(5, Math.round(maxDim * ih / iw));
      } else {
        nh = maxDim;
        nw = Math.max(5, Math.round(maxDim * iw / ih));
      }
      useProjectStore.getState().updateConfig({ width: nw, height: nh });
      const reader = new FileReader();
      reader.onload = () => {
        try { localStorage.removeItem('pingdou-autosave'); } catch {}
        setSourceImage(img, reader.result as string, file.name);
      };
      reader.readAsDataURL(file);
    } catch {
      setError('图片加载失败，请重试');
    }
  }, [loadImageFromFile, setSourceImage]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) checkOverwriteThen('image', () => handleFile(file));
  }, [handleFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleClickUpload = useCallback(async () => {
    setError(null);
    try {
      const filePath = await window.electronAPI?.pickImageFile();
      if (!filePath) return;
      const dataUrl = await window.electronAPI?.imageToDataURL(filePath);
      if (!dataUrl) { setError('图片读取失败'); return; }
      const img = await loadImageFromDataUrl(dataUrl);
      const iw2 = img.naturalWidth;
      const ih2 = img.naturalHeight;
      const maxD = 50;
      if (iw2 >= ih2) {
        useProjectStore.getState().updateConfig({ width: maxD, height: Math.max(5, Math.round(maxD * ih2 / iw2)) });
      } else {
        useProjectStore.getState().updateConfig({ width: Math.max(5, Math.round(maxD * iw2 / ih2)), height: maxD });
      }
      const fileName = filePath.split(/[\\/]/).pop() || 'image';
      try { localStorage.removeItem('pingdou-autosave'); } catch {}
      setSourceImage(img, dataUrl, fileName);
    } catch {
      setError('图片加载失败');
    }
  }, [loadImageFromDataUrl, setSourceImage]);

  const handlePaste = useCallback(async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          checkOverwriteThen('image', () => handleFile(file));
          return;
        }
      }
    }
  }, [handleFile]);

  const [mode, setMode] = useState<'image' | 'workshop'>(() => {
    try { return (localStorage.getItem('pingdou-home-mode') as 'image' | 'workshop') || 'image'; } catch { return 'image'; }
  });

  const switchMode = (m: 'image' | 'workshop') => {
    setMode(m);
    try { localStorage.setItem('pingdou-home-mode', m); } catch {}
  };

  return (
    <div className="w-full max-w-xl mx-auto p-8 focus:outline-none"
      onPaste={mode === 'image' ? handlePaste : undefined}
      tabIndex={0}>
      {/* Logo */}
      <div className="text-center mb-6">
        <div className="w-16 h-16 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center
          transition-transform duration-500 hover:scale-105">
          {mode === 'image' ? <Image size={32} className="text-white" /> : <PenLine size={32} className="text-white" />}
        </div>
        <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100 mb-4">拼豆Pro BeadStudio</h1>

        {/* Mode toggle */}
        <div className="inline-flex rounded-xl bg-surface-100 dark:bg-surface-800 p-0.5 shadow-inner">
          <button
            onClick={() => switchMode('image')}
            className={`relative px-7 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 min-w-[120px]
              ${mode === 'image'
                ? 'bg-white dark:bg-surface-700 text-surface-900 dark:text-surface-100 shadow-md'
                : 'text-surface-500 dark:text-surface-400 hover:text-surface-600 dark:hover:text-surface-300'}`}>
            图片生成
          </button>
          <button
            onClick={() => switchMode('workshop')}
            className={`relative px-7 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 min-w-[120px]
              ${mode === 'workshop'
                ? 'bg-white dark:bg-surface-700 text-surface-900 dark:text-surface-100 shadow-md'
                : 'text-surface-500 dark:text-surface-400 hover:text-surface-600 dark:hover:text-surface-300'}`}>
            创意工坊
          </button>
        </div>
      </div>

      {/* Resume unsaved work buttons */}
      {(() => {
        const hasImg = (() => { try { return !!localStorage.getItem('pingdou-autosave'); } catch { return false; } })();
        const hasWs = (() => { try { return !!localStorage.getItem('pingdou-workshop-autosave'); } catch { return false; } })();
        if (!hasImg && !hasWs) return null;
        return (
          <div className="flex justify-center gap-2 mb-4">
            {hasImg && (
              <span className="relative group inline-block">
                <button onClick={() => {
                  try {
                    const raw = localStorage.getItem('pingdou-autosave');
                    if (raw) {
                      const data = JSON.parse(raw);
                      const store = useProjectStore.getState();
                      if (data.config) store.setConfig(data.config);
                      if (data.pattern) store.setPatternFull(data.pattern);
                      if (data.zoom) store.setZoom(data.zoom);
                      if (data.sourceImageBase64) store.setSourceImageFromDataUrl(data.sourceImageBase64, data.sourceImageName || data.pattern?.sourceImageName);
                    }
                  } catch {}
                }}
                  className="px-3 py-1 text-[11px] rounded-full bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 text-surface-600 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-700 hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                  继续图片创作
                </button>
                <span onClick={(e) => { e.stopPropagation(); setDeleteDlg('image'); }}
                  className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity">
                  <X size={10} />
                </span>
              </span>
            )}
            {hasWs && (
              <span className="relative group inline-block">
                <button onClick={async () => {
                  const ok = await useWorkshopStore.getState().restoreAutosave();
                  if (ok) {
                    // Layers are restored inside restoreAutosave; only init if no layers restored
                    if (useLayerStore.getState().layers.length === 0) {
                      useLayerStore.getState().initDefaultLayer();
                    }
                    navigate('/workshop');
                  }
                }}
                  className="px-3 py-1 text-[11px] rounded-full bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 text-surface-600 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-700 hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
                  继续工坊创作
                </button>
                <span onClick={(e) => { e.stopPropagation(); setDeleteDlg('workshop'); }}
                  className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-500 text-white flex items-center justify-center cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity">
                  <X size={10} />
                </span>
              </span>
            )}
          </div>
        );
      })()}

      {/* Content area with transition */}
      <div className="relative min-h-[300px]">
        {/* Image mode */}
        <div className={`transition-all duration-300 ${mode === 'image' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 absolute inset-0 pointer-events-none'}`}>
          <p className="text-sm text-center text-surface-500 dark:text-surface-400 mb-4">导入图片，生成拼豆图纸</p>
          <div
            className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-200 h-[280px] flex flex-col items-center justify-center
              ${isDragging
                ? 'border-primary-500 bg-primary-500/10 shadow-[0_0_40px_rgba(99,102,241,0.3)]'
                : 'border-surface-200 dark:border-surface-700 hover:border-surface-300 dark:hover:border-surface-500 bg-surface-100 dark:bg-surface-800/30'
              }`}
            onDrop={handleDrop} onDragOver={handleDragOver} onDragLeave={handleDragLeave}>
            <Upload size={40} className={`mx-auto mb-4 ${isDragging ? 'text-primary-400' : 'text-surface-400 dark:text-surface-500'}`} />
            <p className="text-surface-700 dark:text-surface-300 font-medium mb-2">
              {isDragging ? '释放鼠标导入图片' : '拖拽图片到此处'}
            </p>
            <p className="text-sm text-surface-500 mb-4">或使用以下方式导入</p>
            <div className="flex gap-3 justify-center">
              <button onClick={handleClickUpload}
                className="px-4 py-2 rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition-colors text-sm font-medium">
                选择文件
              </button>
              <div className="px-4 py-2 rounded-lg bg-surface-200 dark:bg-surface-700 text-surface-700 dark:text-surface-300 text-sm font-medium flex items-center gap-2">
                <Clipboard size={14} /> Ctrl+V 粘贴
              </div>
            </div>
            <p className="text-xs text-surface-400 dark:text-surface-600 mt-4">支持 PNG / JPG / WebP / BMP，最大 50MB</p>
            <div className="w-full mt-4 pt-4 border-t border-surface-200 dark:border-surface-700">
              <button onClick={async (e) => { e.stopPropagation();
                const data = await openProjectFilePicker();
                if (!data) return;
                if (data.magic === 'BEADPROJ') {
                  useProjectStore.getState().showToast('此项目来自创意工坊，请在"创意工坊"面板中打开');
                  return;
                }
                checkOverwriteThen('image', () => openProjectFromData(data));
              }}
                className="w-full py-2 rounded-lg text-surface-500 dark:text-surface-400 text-sm hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors flex items-center justify-center gap-2">
                <FolderOpen size={16} />
                打开已有项目
              </button>
            </div>
          </div>
        </div>

        {/* Workshop mode */}
        <div className={`transition-all duration-300 ${mode === 'workshop' ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 absolute inset-0 pointer-events-none'}`}>
          <p className="text-sm text-center text-surface-500 dark:text-surface-400 mb-4">空白画布，自由绘制原创拼豆设计</p>
          <div className="border-2 border-dashed border-surface-200 dark:border-surface-700 rounded-2xl p-12 text-center bg-surface-100 dark:bg-surface-800/30 hover:border-primary-400 transition-colors h-[280px] flex flex-col items-center justify-center">
            <PenLine size={40} className="mx-auto mb-3 text-surface-400 dark:text-surface-500" />
            <p className="text-surface-700 dark:text-surface-300 font-medium mb-2">从零开始创作</p>
            <p className="text-sm text-surface-500 mb-4">选择画布尺寸与调色板，开始绘制</p>
            <button onClick={() => checkOverwriteThen('workshop', () => navigate('/workshop'))}
              className="px-4 py-2 rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition-colors text-sm font-medium">
              进入工坊
            </button>
            <div className="w-full mt-4 pt-4 border-t border-surface-200 dark:border-surface-700">
              <button onClick={async (e) => { e.stopPropagation();
                const data = await openProjectFilePicker();
                if (!data) return;
                if (data.magic !== 'BEADPROJ') {
                  useProjectStore.getState().showToast('此项目来自图片生成，请在"图片生成"面板中打开');
                  return;
                }
                checkOverwriteThen('workshop', async () => {
                  const { deserializeProject } = await import('@/workshop/lib/serialization');
                  const wp = deserializeProject(data);
                  useWorkshopStore.setState({
                    canvas: wp.canvas, cells: wp.cells, colorTable: wp.colorTable,
                    zoom: wp.zoom, viewportX: wp.viewportX, viewportY: wp.viewportY,
                    projectName: wp.projectName,
                    activeColorId: wp.colorTable.values().next().value?.id || null,
                  });
                  if (wp.layers.length > 0) {
                    useLayerStore.setState({ layers: wp.layers, activeLayerId: wp.activeLayerId });
                  } else {
                    useLayerStore.getState().initDefaultLayer();
                  }
                  try { localStorage.setItem('pingdou-workshop-resume', '1'); } catch {}
                  navigate('/workshop');
                });
              }}
                className="w-full py-2 rounded-lg text-surface-500 dark:text-surface-400 text-sm hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors flex items-center justify-center gap-2">
                <FolderOpen size={16} />
                打开已有项目
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Seed import — PDB1 for image mode, PDW1 for workshop mode */}
      <div className="mt-6 pt-6 border-t border-surface-200 dark:border-surface-700">
        <div className="flex items-center gap-1.5 mb-2">
          <Dices size={14} className="text-primary-500" />
          <span className="text-xs font-semibold text-surface-500 uppercase tracking-wider">导入种子</span>
          <span className="text-[10px] text-surface-400 ml-1">{mode === 'image' ? 'PDB1' : 'PDW1'}</span>
        </div>
        <div className="flex gap-2">
          <input
            value={seedInput}
            onChange={e => setSeedInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && (mode === 'image' ? handleImportSeed() : handleImportWorkshopSeed())}
            placeholder={`粘贴 ${mode === 'image' ? 'PDB1' : 'PDW1'}:... 种子码`}
            className="flex-1 px-3 py-2 text-xs rounded-lg bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 text-surface-900 dark:text-surface-100 focus:border-primary-500 focus:outline-none font-mono"
          />
          <button
            onClick={mode === 'image' ? handleImportSeed : handleImportWorkshopSeed}
            disabled={seedLoading || !seedInput.trim()}
            className="px-4 py-2 text-xs rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-medium disabled:opacity-50 transition-colors"
          >
            {seedLoading ? '导入中...' : '导入'}
          </button>
        </div>
        {seedMsg && (
          <div className={`mt-2 text-xs ${seedMsgOk ? 'text-green-500' : 'text-red-400'}`}>{seedMsg}</div>
        )}
      </div>

      {error && (
        <div className="mt-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>
      )}

      <input ref={fileInputRef} type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/bmp" className="hidden"
        onChange={(e) => { const file = e.target.files?.[0]; if (file) checkOverwriteThen('image', () => handleFile(file)); e.target.value = ''; }} />

      {/* Overwrite confirmation dialog */}
      {overwriteDlg && !secondConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setOverwriteDlg(null)}>
          <div className="bg-white dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-2xl shadow-2xl p-6 max-w-sm w-full mx-4" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-100 mb-3">已有未保存的创作</h2>
            <p className="text-sm text-surface-500 dark:text-surface-400 mb-4">
              当前有未保存为蓝图的{overwriteDlg.type === 'image' ? '图片' : '工坊'}创作，新建将会覆盖它。
            </p>
            <div className="flex flex-col gap-2">
              <button onClick={() => { handleSaveAndNew(overwriteDlg.type); overwriteDlg.onProceed(); }}
                className="w-full py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium">
                保存为蓝图并新建
              </button>
              <button onClick={() => setSecondConfirm(true)}
                className="w-full py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 text-sm font-medium">
                丢弃并新建
              </button>
              <button onClick={() => setOverwriteDlg(null)}
                className="w-full py-2 rounded-lg border border-surface-200 dark:border-surface-700 text-surface-500 text-sm">取消</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete autosave confirmation */}
      {deleteDlg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setDeleteDlg(null)}>
          <div className="bg-white dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-2xl shadow-2xl p-6 max-w-sm w-full mx-4" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-100 mb-3">删除创作进程</h2>
            <p className="text-sm text-surface-500 dark:text-surface-400 mb-4">
              确定要删除未保存的{deleteDlg === 'image' ? '图片' : '工坊'}创作吗？此操作不可恢复。
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setDeleteDlg(null)} className="px-4 py-2 rounded-lg border border-surface-200 dark:border-surface-700 text-surface-500 text-sm">取消</button>
              <button onClick={() => {
                const key = deleteDlg === 'image' ? 'pingdou-autosave' : 'pingdou-workshop-autosave';
                try { localStorage.removeItem(key); } catch {}
                setDeleteDlg(null);
              }} className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white text-sm font-medium">删除</button>
            </div>
          </div>
        </div>
      )}

      {/* Second confirmation */}
      {overwriteDlg && secondConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setSecondConfirm(false)}>
          <div className="bg-white dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-2xl shadow-2xl p-6 max-w-sm w-full mx-4" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-100 mb-3">确认丢弃</h2>
            <p className="text-sm text-surface-500 dark:text-surface-400 mb-4">
              旧的{overwriteDlg.type === 'image' ? '图片' : '工坊'}创作尚未保存为蓝图，确定要丢弃吗？
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setSecondConfirm(false)}
                className="px-4 py-2 rounded-lg border border-surface-200 dark:border-surface-700 text-surface-500 text-sm">返回</button>
              <button onClick={() => {
                const key = overwriteDlg.type === 'image' ? 'pingdou-autosave' : 'pingdou-workshop-autosave';
                try { localStorage.removeItem(key); } catch {}
                setOverwriteDlg(null); setSecondConfirm(false);
                overwriteDlg.onProceed();
              }}
                className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white text-sm font-medium">确认丢弃</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
