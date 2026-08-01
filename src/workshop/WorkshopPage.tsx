// @author JNGKZbird
import { useState, useCallback, useEffect } from 'react';
import { PenLine, Save, Download, Layers, Eye, EyeOff, Lock, Unlock, Trash2, Plus, ChevronUp, ChevronDown, Merge, ArrowLeft, Square, Circle, CircleDot, Grid3X3, Type, BookOpen, ZoomIn, ZoomOut, Maximize2, Bookmark, Check, ArrowUp, ArrowDown, ArrowLeftIcon, ArrowRight, Image, Minus, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useProjectStore } from '@/store/useProjectStore';
import { useWorkshopStore } from './stores/useWorkshopStore';
import { useToolStore } from './stores/useToolStore';
import { useLayerStore } from './stores/useLayerStore';
import { useSelectionStore } from './stores/useSelectionStore';
import { WorkshopCanvas } from './canvas/WorkshopCanvas';
import { ToolBar } from './tools/ToolBar';
import { PaletteBrowser } from './panels/PaletteBrowser';
import { ExportDialog } from '@/components/dialogs/ExportDialog';
import { serializeProject } from './lib/serialization';
import { encodeWorkshopSeed } from '@/lib/seed';

type PageStage = 'new' | 'edit';

const PALETTE_OPTIONS = [
  { id: 'perler', name: 'Perler' },
  { id: 'hama', name: 'Hama' },
  { id: 'artkal', name: 'Artkal S' },
  { id: 'artkal_c', name: 'Artkal C' },
  { id: 'nabbi', name: 'Nabbi' },
  { id: 'universal', name: '通用综合' },
];

const PRESET_SIZES = [
  { label: '29×29 (1板)', w: 29, h: 29 },
  { label: '50×50', w: 50, h: 50 },
  { label: '58×58 (2×2)', w: 58, h: 58 },
  { label: '100×100', w: 100, h: 100 },
  { label: '200×200', w: 200, h: 200 },
];

export function WorkshopPage() {
  const navigate = useNavigate();
  const [stage, setStage] = useState<PageStage>(() => {
    try {
      if (localStorage.getItem('pingdou-workshop-resume')) { localStorage.removeItem('pingdou-workshop-resume'); return 'edit'; }
    } catch {}
    return 'new';
  });
  const [showLayerPanel, setShowLayerPanel] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const canvas = useWorkshopStore((s) => s.canvas);
  const cells = useWorkshopStore((s) => s.cells);
  const wsAutoSave = useWorkshopStore((s) => s.autoSave);

  // Auto-save on cell or canvas changes
  useEffect(() => {
    const unsub = useWorkshopStore.subscribe((state, prev) => {
      if (state.cells !== prev.cells || state.canvas !== prev.canvas) state.autoSave();
    });
    return unsub;
  }, []);
  const colorTable = useWorkshopStore((s) => s.colorTable);
  const zoom = useWorkshopStore((s) => s.zoom);
  const projectName = useWorkshopStore((s) => s.projectName);
  const setProjectName = useWorkshopStore((s) => s.setProjectName);
  const activeToolId = useToolStore((s) => s.activeToolId);
  const foregroundColor = useToolStore((s) => s.foregroundColor);
  const beadStyle = useToolStore((s) => s.beadStyle);
  const wsShowGrid = useToolStore((s) => s.showGrid);
  const wsShowLabels = useToolStore((s) => s.showColorLabels);
  const wsLabelSize = useToolStore((s) => s.labelFontSize);
  const wsLabelOpacity = useToolStore((s) => s.labelOpacity);
  const wsGradientFill = useToolStore((s) => s.gradientFill);
  const setToolOption = useToolStore((s) => s.setOption);
  const wsZoom = useWorkshopStore((s) => s.zoom);
  const setWsZoom = useWorkshopStore((s) => s.setZoom);
  const [saved, setSaved] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [saveDlg, setSaveDlg] = useState<{ onOverwrite: () => void; onSaveAs: () => void } | null>(null);
  const sourceFile = useWorkshopStore((s) => s.sourceFile);

  const layers = useLayerStore((s) => s.layers);
  const activeLayerId = useLayerStore((s) => s.activeLayerId);
  const setActiveLayer = useLayerStore((s) => s.setActiveLayer);
  const setLayerVisibility = useLayerStore((s) => s.setLayerVisibility);
  const setLayerLock = useLayerStore((s) => s.setLayerLock);
  const setLayerBlendMode = useLayerStore((s) => s.setLayerBlendMode);
  const setLayerOpacity = useLayerStore((s) => s.setLayerOpacity);
  const setLayerReference = useLayerStore((s) => s.setLayerReference);
  const setLayerName = useLayerStore((s) => s.setLayerName);
  const addLayer = useLayerStore((s) => s.addLayer);
  const removeLayer = useLayerStore((s) => s.removeLayer);
  const moveLayerUp = useLayerStore((s) => s.moveLayerUp);
  const moveLayerDown = useLayerStore((s) => s.moveLayerDown);
  const mergeAllVisible = useLayerStore((s) => s.mergeAllVisible);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  }, []);

  const totalBeads = cells.size;
  const uniqueColors = new Set<string>();
  for (const [, cell] of cells) uniqueColors.add(cell.colorId);

  // ── New canvas state ──
  const [newW, setNewW] = useState('50');
  const [newH, setNewH] = useState('50');
  const [newPalette, setNewPalette] = useState('perler');

  const handleCreateCanvas = async () => {
    const w = Number(newW);
    const h = Number(newH);
    if (!newW.trim() || !newH.trim() || isNaN(w) || isNaN(h) || w < 5 || w > 9999 || h < 5 || h > 9999) {
      showToast('画布尺寸须为 5-9999 之间的有效数字');
      return;
    }
    await useWorkshopStore.getState().initCanvas(w, h, newPalette);
    useLayerStore.getState().initDefaultLayer();
    useWorkshopStore.getState().setSourceFile(null);
    setStage('edit');
  };

  // ── Save as .beadproj (full project with layers) ──
  const handleSave = useCallback(async () => {
    const ws = useWorkshopStore.getState();
    const { cells, colorTable, canvas, zoom, viewportX, viewportY } = ws;
    if (cells.size === 0) { showToast('画布为空，无法保存'); return; }

    const ls = useLayerStore.getState();
    const projectData = serializeProject(
      canvas, cells, colorTable,
      ls.layers, ls.activeLayerId,
      projectName, zoom, viewportX, viewportY,
    );

    const doSave = async (overwrite: boolean) => {
      if (overwrite && sourceFile) {
        const dir = await window.electronAPI?.getBeadProjectsDir();
        if (dir) {
          const fp = dir + '\\' + sourceFile;
          await window.electronAPI?.writeFileJson(fp, projectData);
          try { localStorage.removeItem('pingdou-autosave'); localStorage.removeItem('pingdou-workshop-autosave'); localStorage.setItem('pingdou-last-saved', String(Date.now())); } catch {}
          setSaved(true); setTimeout(() => setSaved(false), 2000);
          useWorkshopStore.getState().showToast('已覆盖保存');
          return;
        }
      }
      if (window.electronAPI?.saveProjectToBookshelf) {
        const result = await window.electronAPI.saveProjectToBookshelf(projectData);
        if (result?.fileName) {
          useWorkshopStore.getState().setSourceFile(result.fileName);
          try { localStorage.removeItem('pingdou-autosave'); localStorage.removeItem('pingdou-workshop-autosave'); localStorage.setItem('pingdou-last-saved', String(Date.now())); } catch {}
          setSaved(true); setTimeout(() => setSaved(false), 2000);
          useWorkshopStore.getState().showToast(`蓝图"${projectName}"已保存`);
          return;
        }
      }
    };

    if (sourceFile) {
      setSaveDlg({
        onOverwrite: () => doSave(true),
        onSaveAs: () => doSave(false),
      });
      return;
    }
    await doSave(false);
  }, [showToast, projectName, sourceFile]);

  // ── Export PNG ──
  const handleExportPng = useCallback(async () => {
    const store = useWorkshopStore.getState();
    const canvasEl = document.createElement('canvas');
    const cellSize = 16;
    canvasEl.width = store.canvas.width * cellSize;
    canvasEl.height = store.canvas.height * cellSize;
    const ctx = canvasEl.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);

    for (const [, cell] of store.cells) {
      const color = store.colorTable.get(cell.colorId);
      if (!color) continue;
      const [cr, cg, cb] = color.rgb;
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(cell.col * cellSize + 0.5, cell.row * cellSize + 0.5, cellSize - 1, cellSize - 1);
    }

    const dataUrl = canvasEl.toDataURL('image/png');
    if (window.electronAPI?.saveExportFile) {
      const fp = await window.electronAPI.saveExportFile('workshop-export.png', 'png', 'PNG图片');
      if (fp) {
        const base64 = dataUrl.split(',')[1];
        await window.electronAPI.writeFile(fp, base64, 'base64');
        showToast('PNG 导出成功');
      }
    } else {
      const a = document.createElement('a');
      a.href = dataUrl; a.download = 'workshop-export.png'; a.click();
      showToast('PNG 导出成功 (浏览器模式)');
    }
  }, [showToast]);

  // ── New canvas page ──
  if (stage === 'new') {
    return (
      <div className="h-screen flex items-center justify-center bg-white dark:bg-surface-900">
        {/* Back button */}
        <button onClick={() => navigate('/')}
          className="absolute top-4 left-4 p-2 rounded-lg text-surface-500 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors"
          title="返回主界面">
          <ArrowLeft size={20} />
        </button>
        <div className="text-center max-w-sm w-full mx-4">
          <div className="w-16 h-16 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
            <PenLine size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100 mb-1">
            拼豆创意工坊 α
          </h1>
          <p className="text-sm text-surface-500 dark:text-surface-400 mb-6">
            空白画布，自由绘制原创拼豆设计
          </p>

          <div className="bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl p-4 space-y-3 text-left">
            <div>
              <label className="text-[10px] text-surface-500 uppercase tracking-wider">画布尺寸</label>
              <div className="flex gap-2 mt-1">
                <div className="flex-1">
                  <input type="text" inputMode="numeric" value={newW}
                    onChange={(e) => setNewW(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-surface-100 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg px-2 py-1.5 text-sm text-surface-900 dark:text-surface-100 focus:border-primary-500 focus:outline-none" />
                </div>
                <span className="text-surface-400 self-center">×</span>
                <div className="flex-1">
                  <input type="text" inputMode="numeric" value={newH}
                    onChange={(e) => setNewH(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-surface-100 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg px-2 py-1.5 text-sm text-surface-900 dark:text-surface-100 focus:border-primary-500 focus:outline-none" />
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {PRESET_SIZES.map((ps) => (
                <button key={ps.label} onClick={() => { setNewW(String(ps.w)); setNewH(String(ps.h)); }}
                  className={`px-2 py-0.5 text-[10px] rounded-full transition-colors
                    ${newW === ps.w && newH === ps.h ? 'bg-primary-500 text-white' : 'bg-surface-100 dark:bg-surface-800 text-surface-500 hover:text-surface-700'}`}>
                  {ps.label}
                </button>
              ))}
            </div>
            <div>
              <label className="text-[10px] text-surface-500 uppercase tracking-wider">调色板</label>
              <select value={newPalette} onChange={(e) => setNewPalette(e.target.value)}
                className="w-full mt-1 bg-surface-100 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg px-2 py-1.5 text-sm text-surface-900 dark:text-surface-100 focus:border-primary-500 focus:outline-none">
                {PALETTE_OPTIONS.map((p) => (<option key={p.id} value={p.id}>{p.name}</option>))}
              </select>
            </div>
          </div>

          <button onClick={handleCreateCanvas}
            className="w-full mt-4 px-6 py-3 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors">
            创建画布
          </button>

        </div>
      </div>
    );
  }

  // ── Editor page ──
  return (
    <div className="h-screen flex flex-col overflow-hidden bg-white dark:bg-surface-900">
      {/* Top Toolbar — matches main app layout */}
      <header className="h-12 flex items-center gap-1 px-3 bg-surface-100 dark:bg-surface-950 border-b border-surface-200 dark:border-surface-700 flex-shrink-0">
        {/* Back button */}
        <button
          onClick={() => navigate('/')}
          className="p-1.5 rounded text-surface-500 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-800 hover:text-surface-700 transition-colors"
          title="返回主界面">
          <ArrowLeft size={18} />
        </button>

        {/* Logo */}
        <div className="flex items-center gap-2 mr-3">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
            <PenLine size={14} className="text-white" />
          </div>
          <span className="text-sm font-semibold text-surface-900 dark:text-surface-100 hidden sm:inline">创意工坊</span>
        </div>

        <span className="w-px h-6 bg-surface-200 dark:bg-surface-700 mx-1" />

        <button onClick={handleSave}
          className={`p-2 rounded-lg transition-colors ${saved ? 'text-green-400' : 'text-surface-500 dark:text-surface-300 hover:text-surface-700 dark:hover:text-surface-100 hover:bg-surface-200 dark:hover:bg-surface-800'}`}
          title="保存为蓝图">
          {saved ? <Check size={18} /> : <Bookmark size={18} />}
        </button>
        <button onClick={() => {
          // Sync workshop data to main store for export
          const ws = useWorkshopStore.getState();
          const { cells, colorTable, canvas } = ws;
          let minR=Infinity,maxR=-Infinity,minC=Infinity,maxC=-Infinity;
          for(const [k] of cells){const[r,c]=k.split(',').map(Number);if(r<minR)minR=r;if(r>maxR)maxR=r;if(c<minC)minC=c;if(c>maxC)maxC=c;}
          const w=maxC-minC+1,h=maxR-minR+1;
          const beadCells:any[][]=[];
          for(let r=0;r<h;r++){beadCells[r]=[];for(let c=0;c<w;c++){const cell=cells.get(`${r+minR},${c+minC}`);beadCells[r][c]=cell&&colorTable.get(cell.colorId)?{row:r,col:c,color:colorTable.get(cell.colorId)!}:{row:r,col:c,color:{id:'_EMPTY',code:'',name:'',rgb:[0,0,0],category:''}};}}
          const totalBeads=beadCells.flat().filter((c:any)=>c.color.id!=='_EMPTY').length;
          const uniqueColors=new Set(beadCells.flat().filter((c:any)=>c.color.id!=='_EMPTY').map((c:any)=>c.color.id));
          useProjectStore.getState().setPattern(beadCells);
          setShowExport(true);
        }}
          className="p-2 rounded-lg text-surface-500 dark:text-surface-300 hover:text-surface-700 dark:hover:text-surface-100 hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors"
          title="导出">
          <Download size={18} />
        </button>

        <span className="w-px h-6 bg-surface-200 dark:bg-surface-700 mx-1" />

        <span className="text-[10px] text-surface-500">{canvas.width}×{canvas.height}</span>
        <span className="text-[10px] text-surface-500">| {totalBeads}珠 | {uniqueColors.size}色 | {Math.round(zoom * 100)}%</span>
        {foregroundColor && (
          <span className="text-[10px] text-surface-500 flex items-center gap-0.5">
            | <span className="inline-block w-2.5 h-2.5 rounded-sm border border-surface-300"
              style={{ backgroundColor: '#' + foregroundColor.rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('') }} />
            {foregroundColor.code}
          </span>
        )}

        {/* Zoom controls */}
        <span className="w-px h-6 bg-surface-200 dark:bg-surface-700 mx-1" />
        <button onClick={() => setWsZoom(Math.max(0.1, wsZoom - 0.25))} className="p-2 rounded-lg text-surface-500 dark:text-surface-300 hover:text-surface-700 dark:hover:text-surface-100 hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors" title="缩小">
          <ZoomOut size={18} />
        </button>
        <span className="text-xs text-surface-500 dark:text-surface-400 w-12 text-center tabular-nums">{Math.round(wsZoom * 100)}%</span>
        <button onClick={() => setWsZoom(Math.min(8, wsZoom + 0.25))} className="p-2 rounded-lg text-surface-500 dark:text-surface-300 hover:text-surface-700 dark:hover:text-surface-100 hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors" title="放大">
          <ZoomIn size={18} />
        </button>
        <button onClick={() => setWsZoom(1)} className="p-2 rounded-lg text-surface-500 dark:text-surface-300 hover:text-surface-700 dark:hover:text-surface-100 hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors" title="重置缩放">
          <Maximize2 size={18} />
        </button>

        <span className="w-px h-6 bg-surface-200 dark:bg-surface-700 mx-1" />
        <button onClick={() => { navigate('/'); useProjectStore.getState().setStage('blueprint'); }} className="p-2 rounded-lg text-surface-500 dark:text-surface-300 hover:text-surface-700 dark:hover:text-surface-100 hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors" title="蓝图">
          <BookOpen size={18} />
        </button>

        <input
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
          className="bg-transparent text-xs text-surface-700 dark:text-surface-300 border border-transparent hover:border-surface-300 dark:hover:border-surface-600 focus:border-primary-500 rounded px-1.5 py-0.5 w-36 focus:outline-none"
          placeholder="蓝图名称"
        />

        <div className="flex-1" />

        <button onClick={() => setShowLayerPanel(!showLayerPanel)}
          className={`p-2 rounded-lg text-xs transition-colors flex items-center gap-1
            ${showLayerPanel ? 'bg-primary-500/20 text-primary-500' : 'text-surface-500 dark:text-surface-400 hover:text-surface-700 dark:hover:text-surface-100 hover:bg-surface-200 dark:hover:bg-surface-800'}`}
          title="图层面板">
          <Layers size={16} /> 图层
        </button>

        <span className="w-px h-6 bg-surface-200 dark:bg-surface-700 mx-1" />

        <button className="p-2 rounded-lg text-surface-500 dark:text-surface-300 hover:text-surface-700 dark:hover:text-surface-100 hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors"
          onClick={() => window.electronAPI?.minimizeWindow()} title="最小化">
          <Minus size={16} />
        </button>
        <button className="p-2 rounded-lg text-surface-500 dark:text-surface-300 hover:text-surface-700 dark:hover:text-surface-100 hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors"
          onClick={() => window.electronAPI?.maximizeWindow()} title="最大化">
          <Square size={14} />
        </button>
        <button className="p-2 rounded-lg text-surface-500 dark:text-surface-300 hover:text-red-500 hover:bg-red-500/10 transition-colors"
          onClick={() => window.electronAPI?.closeWindow()} title="关闭">
          <X size={16} />
        </button>
      </header>

      {/* Editor area */}
      <div className="flex-1 flex overflow-hidden">
        <ToolBar />
        <WorkshopCanvas />
        <aside className="w-64 flex-shrink-0 bg-surface-50 dark:bg-surface-950 border-l border-surface-200 dark:border-surface-700 overflow-y-auto">
          <div className="p-2 space-y-2">
            <div className="bg-white dark:bg-surface-850 rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden">
              <div className="px-3 py-1.5 text-[10px] font-semibold text-surface-500 uppercase tracking-wider bg-surface-100 dark:bg-surface-800/50 border-b border-surface-200 dark:border-surface-700">珠子风格</div>
              <div className="p-2 flex gap-1">
                {([['square', Square, '方珠'],['round', Circle, '圆珠'],['hollow-round', CircleDot, '中空']] as const).map(([style, Icon, label]) => (
                  <button key={style} onClick={() => setToolOption('beadStyle', style)}
                    className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[10px] transition-all ${beadStyle===style?'bg-primary-500/20 border border-primary-500 text-primary-300':'border border-surface-200 dark:border-surface-700 text-surface-500 dark:text-surface-400 hover:border-surface-400'}`}>
                    <Icon size={14} /> {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="bg-white dark:bg-surface-850 rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden">
              <div className="px-3 py-1.5 text-[10px] font-semibold text-surface-500 uppercase tracking-wider bg-surface-100 dark:bg-surface-800/50 border-b border-surface-200 dark:border-surface-700">显示选项</div>
              <div className="p-2 space-y-1.5">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-surface-700 dark:text-surface-300"><input type="checkbox" checked={wsShowGrid} onChange={e => setToolOption('showGrid', e.target.checked)} className="rounded accent-primary-500" /> 网格</label>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-surface-700 dark:text-surface-300"><input type="checkbox" checked={wsShowLabels} onChange={e => setToolOption('showColorLabels', e.target.checked)} className="rounded accent-primary-500" /> 色号标签</label>
                <label className="flex items-center gap-2 cursor-pointer text-xs text-surface-700 dark:text-surface-300"><input type="checkbox" checked={wsGradientFill} onChange={e => setToolOption('gradientFill', e.target.checked)} className="rounded accent-primary-500" /> 渐变填充</label>
                {wsShowLabels && (<>
                  <div className="flex items-center gap-2"><span className="text-[10px] text-surface-500 w-8">字号</span><input type="range" min="2" max="14" value={wsLabelSize} onChange={e => setToolOption('labelFontSize', Number(e.target.value))} className="flex-1 h-1 rounded-full appearance-none bg-surface-200 dark:bg-surface-700 cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2 [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-500" /><span className="text-[10px] text-surface-500 w-5">{wsLabelSize}</span></div>
                  <div className="flex items-center gap-2"><span className="text-[10px] text-surface-500 w-8">深浅</span><input type="range" min="0" max="100" value={wsLabelOpacity} onChange={e => setToolOption('labelOpacity', Number(e.target.value))} className="flex-1 h-1 rounded-full appearance-none bg-surface-200 dark:bg-surface-700 cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2 [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-500" /><span className="text-[10px] text-surface-500 w-8">{wsLabelOpacity}%</span></div>
                </>)}
              </div>
            </div>
            <div className="bg-white dark:bg-surface-850 rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden">
              <div className="px-3 py-1.5 text-[10px] font-semibold text-surface-500 uppercase tracking-wider bg-surface-100 dark:bg-surface-800/50 border-b border-surface-200 dark:border-surface-700">扩展画布</div>
              <div className="p-2">
                <div className="grid grid-cols-3 gap-1">
                  <div /><button onClick={() => useWorkshopStore.getState().expandCanvas('top', 5)} className="p-1.5 rounded bg-surface-100 dark:bg-surface-800 text-surface-500 hover:bg-surface-200 transition-colors flex justify-center" title="向上扩展5行"><ArrowUp size={14} /></button><div />
                  <button onClick={() => useWorkshopStore.getState().expandCanvas('left', 5)} className="p-1.5 rounded bg-surface-100 dark:bg-surface-800 text-surface-500 hover:bg-surface-200 transition-colors flex justify-center" title="向左扩展5列"><ArrowLeftIcon size={14} /></button>
                  <div className="flex items-center justify-center text-[9px] text-surface-400">{canvas.width}×{canvas.height}</div>
                  <button onClick={() => useWorkshopStore.getState().expandCanvas('right', 5)} className="p-1.5 rounded bg-surface-100 dark:bg-surface-800 text-surface-500 hover:bg-surface-200 transition-colors flex justify-center" title="向右扩展5列"><ArrowRight size={14} /></button>
                  <div /><button onClick={() => useWorkshopStore.getState().expandCanvas('bottom', 5)} className="p-1.5 rounded bg-surface-100 dark:bg-surface-800 text-surface-500 hover:bg-surface-200 transition-colors flex justify-center" title="向下扩展5行"><ArrowDown size={14} /></button><div />
                </div>
              </div>
            </div>
            <PaletteBrowser />
            <ColorStatsPanel />
          </div>
        </aside>

        {/* Layer Panel (toggleable overlay on right side) */}
        {showLayerPanel && (
          <div className="w-56 flex-shrink-0 bg-surface-50 dark:bg-surface-950 border-l border-surface-200 dark:border-surface-700 overflow-y-auto">
            <div className="p-2 border-b border-surface-200 dark:border-surface-700">
              <h3 className="text-xs font-semibold text-surface-500 uppercase tracking-wider flex items-center gap-1">
                <Layers size={12} /> 图层 ({layers.length})
              </h3>
            </div>

            {/* Layer list */}
            <div className="p-1">
              {layers.map((layer) => {
                const isActive = layer.id === activeLayerId;
                const cellCount = layer.cells.size;
                return (
                  <div key={layer.id}
                    onClick={() => setActiveLayer(layer.id)}
                    className={`mb-1 rounded-lg border transition-all cursor-pointer
                      ${isActive
                        ? 'border-primary-500 bg-primary-500/10'
                        : 'border-transparent hover:bg-surface-100 dark:hover:bg-surface-800'}`}>
                    <div className="flex items-center gap-1.5 px-2 py-2">
                      {/* Visibility toggle */}
                      <button onClick={(e) => { e.stopPropagation(); setLayerVisibility(layer.id, !layer.visible); }}
                        className="p-0.5 text-surface-400 hover:text-surface-600">
                        {layer.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                      {/* Lock toggle */}
                      <button onClick={(e) => { e.stopPropagation(); setLayerLock(layer.id, !layer.locked); }}
                        className="p-0.5 text-surface-400 hover:text-surface-600">
                        {layer.locked ? <Lock size={13} /> : <Unlock size={13} />}
                      </button>
                      {/* Reference toggle */}
                      <button onClick={(e) => { e.stopPropagation(); setLayerReference(layer.id, !layer.isReference); }}
                        className={`p-0.5 rounded-full transition-colors ${layer.isReference ? 'text-amber-500' : 'text-surface-400 hover:text-surface-600'}`}
                        title={layer.isReference ? '取消参考' : '设为参考图层'}>
                        <div className={`w-2.5 h-2.5 rounded-full border-2 transition-all ${layer.isReference ? 'bg-amber-500 border-amber-500' : 'border-current'}`} />
                      </button>
                      {/* Name */}
                      <input
                        value={layer.name}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setLayerName(layer.id, e.target.value)}
                        className={`text-xs truncate flex-1 bg-transparent border-b border-transparent hover:border-surface-300 dark:hover:border-surface-600 focus:border-primary-500 focus:outline-none px-0.5 ${isActive ? 'font-medium text-primary-600' : 'text-surface-600 dark:text-surface-400'}`}
                      />
                      <span className="text-[10px] text-surface-400">{cellCount}</span>
                    </div>
                    {/* Layer actions */}
                    {isActive && (
                      <div className="px-2 pb-2 space-y-1.5">
                        <div className="flex items-center gap-1">
                          <button onClick={(e) => { e.stopPropagation(); moveLayerUp(layer.id); }}
                            className="p-1 text-surface-400 hover:text-surface-600" title="上移">
                            <ChevronUp size={12} />
                          </button>
                          <button onClick={(e) => { e.stopPropagation(); moveLayerDown(layer.id); }}
                            className="p-1 text-surface-400 hover:text-surface-600" title="下移">
                            <ChevronDown size={12} />
                          </button>
                          {layers.length > 1 && (
                            <button onClick={(e) => { e.stopPropagation(); removeLayer(layer.id); }}
                              className="p-1 text-red-400 hover:text-red-500" title="删除">
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                        {/* Blend mode */}
                        <select
                          value={layer.blendMode}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setLayerBlendMode(layer.id, e.target.value as any)}
                          className="w-full text-[11px] bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded px-1.5 py-1 text-surface-600 dark:text-surface-400"
                        >
                          <option value="normal">正常</option>
                          <option value="multiply">正片叠底</option>
                          <option value="screen">滤色</option>
                          <option value="overlay">叠加</option>
                        </select>
                        {/* Opacity */}
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] text-surface-400 w-8">不透明</span>
                          <input
                            type="range"
                            min="0" max="100"
                            value={Math.round(layer.opacity * 100)}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setLayerOpacity(layer.id, Number(e.target.value) / 100)}
                            className="flex-1 h-1 bg-surface-200 dark:bg-surface-600 rounded-full appearance-none cursor-pointer
                              [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-primary-500"
                          />
                          <span className="text-[8px] text-surface-400 w-5 text-right">{Math.round(layer.opacity * 100)}%</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Layer actions */}
            <div className="p-2 border-t border-surface-200 dark:border-surface-700 space-y-1">
              <button onClick={() => addLayer()}
                className="w-full py-1.5 text-xs rounded bg-surface-100 dark:bg-surface-800 text-surface-600 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-700 flex items-center justify-center gap-1">
                <Plus size={13} /> 新建图层
              </button>
              <button onClick={async () => {
                if (window.electronAPI?.pickImageFile) {
                  const filePath = await window.electronAPI.pickImageFile();
                  if (!filePath) return;
                  const dataUrl = await window.electronAPI.imageToDataURL(filePath);
                  if (dataUrl) {
                    const name = filePath.split(/[/\\]/).pop() || '参考图';
                    useLayerStore.getState().addReferenceLayer(name, dataUrl);
                  }
                }
              }}
                className="w-full py-1.5 text-xs rounded bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/30 flex items-center justify-center gap-1 border border-amber-200 dark:border-amber-800">
                <Image size={13} /> 添加参考图
              </button>
              {layers.length > 1 && (
                <button onClick={() => mergeAllVisible()}
                  className="w-full py-1.5 text-xs rounded bg-surface-100 dark:bg-surface-800 text-surface-600 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-700 flex items-center justify-center gap-1">
                  <Merge size={13} /> 合并可见层
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Toast notification */}
      {toast && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-[9999] px-4 py-2 rounded-lg bg-primary-500 text-white text-xs font-medium shadow-lg animate-in fade-in">
          {toast}
        </div>
      )}
      {showExport && <ExportDialog onClose={() => setShowExport(false)} mode="workshop"
        getWorkshopSeed={async (fmt) => {
          const ws = useWorkshopStore.getState();
          const ls = useLayerStore.getState();
          return encodeWorkshopSeed(
            ws.canvas, ws.cells, ws.colorTable,
            ls.layers.map(l => ({ id: l.id, name: l.name, visible: l.visible, locked: l.locked, opacity: l.opacity, blendMode: l.blendMode, isReference: l.isReference, cells: l.cells })),
            ls.activeLayerId, ws.projectName, ws.zoom, ws.viewportX, ws.viewportY, fmt,
          );
        }}
        onSaveProject={async () => {
        const ws = useWorkshopStore.getState();
        if (ws.cells.size === 0) { showToast('画布为空'); return false; }
        const ls = useLayerStore.getState();
        const data = serializeProject(ws.canvas, ws.cells, ws.colorTable, ls.layers, ls.activeLayerId, ws.projectName, ws.zoom, ws.viewportX, ws.viewportY);
        const fp = await window.electronAPI?.saveExportFile(
          (ws.projectName || 'workshop').replace(/\.[^.]+$/, '') + '.bead', 'bead', '拼豆项目'
        );
        if (fp) {
          await window.electronAPI?.writeFileJson(fp, data);
          ws.setSourceFile(fp.split(/[/\\]/).pop() || null);
          showToast('项目文件导出成功!');
          return true;
        }
        return false;
      }} />}
      <WorkshopToast />

      {/* Overwrite dialog */}
      {saveDlg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setSaveDlg(null)}>
          <div className="bg-white dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-2xl shadow-2xl p-6 max-w-sm w-full mx-4" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-100 mb-3">保存蓝图</h2>
            <p className="text-sm text-surface-500 dark:text-surface-400 mb-4">该蓝图从书架打开，已在修改。要覆盖原蓝图还是另存为新蓝图？</p>
            <div className="flex flex-col gap-2">
              <button onClick={() => { saveDlg.onOverwrite(); setSaveDlg(null); }}
                className="w-full py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium">覆盖原蓝图</button>
              <button onClick={() => { saveDlg.onSaveAs(); setSaveDlg(null); }}
                className="w-full py-2.5 rounded-lg border border-surface-200 dark:border-surface-700 text-surface-700 dark:text-surface-300 hover:bg-surface-100 dark:hover:bg-surface-800 text-sm font-medium">另存为新蓝图</button>
              <button onClick={() => setSaveDlg(null)}
                className="w-full py-2 rounded-lg text-surface-500 text-sm">取消</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** Color statistics panel for workshop */
function ColorStatsPanel() {
  const cells = useWorkshopStore((s) => s.cells);
  const colorTable = useWorkshopStore((s) => s.colorTable);
  const [sortBy, setSortBy] = useState<'count' | 'code'>('count');

  const counts = new Map<string, number>();
  for (const [, cell] of cells) {
    counts.set(cell.colorId, (counts.get(cell.colorId) || 0) + 1);
  }
  const sorted = [...counts.entries()]
    .map(([id, count]) => ({ color: colorTable.get(id), id, count }))
    .filter(c => c.color)
    .sort((a, b) => sortBy === 'count' ? b.count - a.count : (a.color?.code || '').localeCompare(b.color?.code || ''));

  const total = [...counts.values()].reduce((a, b) => a + b, 0);

  return (
    <div className="bg-white dark:bg-surface-850 rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden">
      <div className="px-3 py-1.5 text-[10px] font-semibold text-surface-500 uppercase tracking-wider bg-surface-100 dark:bg-surface-800/50 border-b border-surface-200 dark:border-surface-700">颜色统计</div>
      <div className="p-2">
        <div className="flex gap-1 mb-2">
          {(['count', 'code'] as const).map(k => (
            <button key={k} onClick={() => setSortBy(k)}
              className={`flex-1 text-[10px] py-0.5 rounded transition-colors ${sortBy === k ? 'bg-primary-600 text-white' : 'bg-surface-200 dark:bg-surface-700 text-surface-500'}`}>
              {k === 'count' ? '数量' : '色号'}
            </button>
          ))}
        </div>
        <div className="max-h-48 overflow-y-auto space-y-0.5">
          {sorted.map(({ color, id, count }) => {
            if (!color) return null;
            const hex = '#' + color.rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
            return (
              <div key={id} className="flex items-center gap-1.5 px-1.5 py-0.5 rounded text-[10px] hover:bg-surface-100 dark:hover:bg-surface-800">
                <div className="w-3.5 h-3.5 rounded-sm flex-shrink-0 border border-surface-300" style={{ backgroundColor: hex }} />
                <span className="text-surface-600 dark:text-surface-400 w-8 font-mono">{color.code}</span>
                <span className="flex-1 text-surface-400 truncate">{color.name.split(' / ')[0]}</span>
                <span className="text-surface-500 tabular-nums">{count}</span>
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between pt-1.5 mt-1 border-t border-surface-200 dark:border-surface-700 text-[10px]">
          <span className="text-surface-500">{sorted.length}色</span>
          <span className="text-surface-600 font-medium">{total}颗</span>
        </div>
      </div>
    </div>
  );
}

/** Watch workspace store toast and auto-dismiss */
function WorkshopToast() {
  const toast = useWorkshopStore((s) => s.toast);
  const dismissToast = useWorkshopStore((s) => s.dismissToast);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(dismissToast, 2500);
    return () => clearTimeout(t);
  }, [toast, dismissToast]);

  if (!toast) return null;
  return (
    <div className="fixed top-12 left-1/2 -translate-x-1/2 z-[9999] px-4 py-2 rounded-lg bg-amber-500 text-white text-xs font-medium shadow-lg">
      {toast}
    </div>
  );
}
