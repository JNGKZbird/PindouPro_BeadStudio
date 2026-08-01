import { useState, useEffect, useCallback, useRef } from 'react';
import { ArrowLeft, Trash2, FolderOpen, BookOpen, Ghost, AlertTriangle, Search, X, Plus, Tag, Pencil, Check, GripVertical, ArrowUpAZ } from 'lucide-react';
import { useProjectStore } from '@/store/useProjectStore';
import { useHistoryStore } from '@/store/useHistoryStore';
import { ShadowPage } from './ShadowPage';
import { DEFAULT_CONFIG } from '@/lib/constants';
import { getFirstLetter } from '@/lib/pinyin';

interface ProjectEntry {
  fileName: string; name: string; width: number; height: number;
  totalBeads: number; totalColors: number; createdAt: string; paletteId: string;
  sourceImageBase64: string | null; previewUrl: string | null;
  source?: 'image' | 'workshop';
}

interface Category { id: string; name: string; }
interface FileMeta { name?: string; tags?: string[]; order?: number; }

export function BlueprintPage() {
  const [projects, setProjects] = useState<ProjectEntry[]>([]);
  const [meta, setMeta] = useState<{ categories: Category[]; fileMeta: Record<string, FileMeta> }>({ categories: [], fileMeta: {} });
  const [loading, setLoading] = useState(true);
  const [showShadow, setShowShadow] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ProjectEntry | null>(null);
  const [search, setSearch] = useState('');
  const [activeCat, setActiveCat] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'image' | 'workshop'>('all');
  // Rename
  const [editing, setEditing] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  // Tag editor
  const [tagEditor, setTagEditor] = useState<string | null>(null);
  // New category
  const [showAddCat, setShowAddCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  // Alphabetical view
  const [alphaView, setAlphaView] = useState(false);
  // Drag
  const dragItem = useRef<number | null>(null);
  const dragOver = useRef<number | null>(null);
  // Toast
  const [toast, setToast] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [list, m] = await Promise.all([
      window.electronAPI?.listBeadProjects() || [],
      window.electronAPI?.getBlueprintMeta() || { categories: [], fileMeta: {} },
    ]);
    // Merge meta names into project entries, apply sort order
    const merged = (list as ProjectEntry[]).map(p => ({
      ...p,
      name: m.fileMeta[p.fileName]?.name || p.name,
    }));
    // Sort by order if available, then by date
    merged.sort((a, b) => {
      const oa = m.fileMeta[a.fileName]?.order;
      const ob = m.fileMeta[b.fileName]?.order;
      if (oa !== undefined && ob !== undefined) return oa - ob;
      if (oa !== undefined) return -1;
      if (ob !== undefined) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
    setProjects(merged);
    setMeta(m);
    setLoading(false);
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  // Sync localStorage metadata with actual files (prevents ghost duplicates after deletion)
  useEffect(() => {
    (async () => {
      const list = await window.electronAPI?.listBeadProjects() || [];
      const meta = list.map((p: any) => ({ name: p.name, w: p.width, h: p.height, beads: p.totalBeads, colors: p.totalColors }));
      try { localStorage.setItem('pingdou-saved-meta', JSON.stringify(meta)); } catch {}
    })();
  }, [projects]);

  // Dismiss toast on click/keypress (deferred 100ms to avoid self-dismiss)
  useEffect(() => {
    if (!toast) return;
    const dismiss = () => setToast(null);
    const t = setTimeout(dismiss, 3000);
    const id = setTimeout(() => {
      window.addEventListener('click', dismiss, { once: true });
      window.addEventListener('keydown', dismiss, { once: true });
    }, 100);
    return () => { clearTimeout(t); clearTimeout(id); window.removeEventListener('click', dismiss); window.removeEventListener('keydown', dismiss); };
  }, [toast]);

  const confirmAndDelete = useCallback(async () => {
    if (!confirmDelete) return;
    await window.electronAPI?.deleteBeadProject(confirmDelete.fileName);
    setConfirmDelete(null);
    loadData();
  }, [confirmDelete, loadData]);

  const handleRename = useCallback(async (fileName: string) => {
    const name = editName.trim();
    if (!name) return;
    await window.electronAPI?.renameBlueprint(fileName, name);
    setEditing(null);
    loadData();
  }, [editName, loadData]);

  const handleOpen = useCallback(async (entry: ProjectEntry) => {
    const store = useProjectStore.getState();
    const dir = await window.electronAPI?.getBeadProjectsDir();
    if (!dir) return;
    const fp = dir + '\\' + entry.fileName;
    const project = await window.electronAPI?.readFileJson(fp);
    if (!project?.pattern && project?.magic !== 'BEADPROJ') return;
    try { localStorage.removeItem('pingdou-autosave'); localStorage.setItem('pingdou-skip-autosave', String(Date.now())); } catch {}

    // Workshop blueprint → open in workshop editor
    if (project.source === 'workshop' || project.magic === 'BEADPROJ') {
      const { useWorkshopStore } = await import('@/workshop/stores/useWorkshopStore');
      const { useLayerStore } = await import('@/workshop/stores/useLayerStore');
      const { useToolStore } = await import('@/workshop/stores/useToolStore');
      const { deserializeProject } = await import('@/workshop/lib/serialization');

      if (project.magic === 'BEADPROJ' && project.layers) {
        // New BEADPROJ format with layers
        const wp = deserializeProject(project);
        useWorkshopStore.setState({
          canvas: wp.canvas,
          cells: wp.cells,
          colorTable: wp.colorTable,
          zoom: wp.zoom, viewportX: wp.viewportX, viewportY: wp.viewportY,
          projectName: wp.projectName,
          activeColorId: wp.colorTable.values().next().value?.id || null,
        });
        if (wp.layers.length > 0) {
          useLayerStore.setState({ layers: wp.layers, activeLayerId: wp.activeLayerId });
        } else {
          useLayerStore.getState().initDefaultLayer();
        }
      } else {
        // Legacy flat format fallback
        const cells = project.pattern?.cells;
        const wsCells = new Map<string, { row: number; col: number; colorId: string }>();
        const colorTable = new Map<string, any>();
        if (cells) {
          for (let r = 0; r < cells.length; r++) {
            for (let c = 0; c < (cells[r]?.length || 0); c++) {
              const cell = cells[r][c];
              if (cell?.color?.id && cell.color.id !== '_EMPTY') {
                wsCells.set(`${r},${c}`, { row: r, col: c, colorId: cell.color.id });
                if (!colorTable.has(cell.color.id)) colorTable.set(cell.color.id, cell.color);
              }
            }
          }
        }
        useWorkshopStore.setState({
          canvas: { width: project.pattern?.config?.width || project.config?.width || 50, height: project.pattern?.config?.height || project.config?.height || 50, paletteId: project.config?.paletteId || 'perler', origin: { row: 0, col: 0 }, freeMode: false, showGrid: true, showRulers: false, showBoardGuides: false, pegboardSize: { w: 29, h: 29 }, backgroundColor: '#f8fafc' },
          cells: wsCells,
          colorTable,
          zoom: 1, viewportX: 0, viewportY: 0,
          projectName: project.pattern?.sourceImageName || entry.name,
          activeColorId: colorTable.values().next().value?.id || null,
        });
        useLayerStore.getState().initDefaultLayer();
      }
      useWorkshopStore.getState().setSourceFile(entry.fileName);
      try { localStorage.setItem('pingdou-workshop-resume', '1'); } catch {}
      useToolStore.getState().setDrawingMode('pan');
      window.location.hash = '#/workshop';
      return;
    }

    store.setConfig({ ...DEFAULT_CONFIG, ...(project.config || {}) });
    store.setPatternFull(project.pattern);
    if (project.sourceImageBase64) store.setSourceImageFromDataUrl(project.sourceImageBase64, project.pattern.sourceImageName);
    useHistoryStore.getState().clear();
    store.setStage('edit');
    store.setCameFromBlueprint(true);
  }, []);

  const addCategory = async () => {
    if (!newCatName.trim()) return;
    await window.electronAPI?.addCategory(newCatName.trim());
    setNewCatName(''); setShowAddCat(false);
    loadData();
  };

  const deleteCategory = async (catId: string) => {
    await window.electronAPI?.deleteCategory(catId);
    if (activeCat === catId) setActiveCat(null);
    loadData();
  };

  // Filter & sort
  let display = projects;
  // Source filter
  if (sourceFilter !== 'all') {
    display = display.filter(p => (p.source || 'image') === sourceFilter);
  }
  // Search
  if (search.trim()) {
    display = display.filter(p => p.name.toLowerCase().includes(search.toLowerCase()));
  }
  // Category filter
  if (activeCat) {
    display = display.filter(p => (meta.fileMeta[p.fileName]?.tags || []).includes(activeCat));
  }
  // Alphabetical grouping
  const alphaGroups: Record<string, ProjectEntry[]> = {};
  if (alphaView) {
    for (const p of display) {
      const first = getFirstLetter(p.name);
      if (!alphaGroups[first]) alphaGroups[first] = [];
      alphaGroups[first].push(p);
    }
  }

  // Drag handlers
  const handleDragStart = (idx: number) => { dragItem.current = idx; };
  const handleDragEnter = (idx: number) => { dragOver.current = idx; };
  const handleDragEnd = async () => {
    if (dragItem.current === null || dragOver.current === null || dragItem.current === dragOver.current) {
      dragItem.current = null; dragOver.current = null; return;
    }
    const reordered = [...projects];
    const [moved] = reordered.splice(dragItem.current, 1);
    reordered.splice(dragOver.current, 0, moved);
    setProjects(reordered);
    await window.electronAPI?.setBlueprintOrder(reordered.map(p => p.fileName));
    dragItem.current = null; dragOver.current = null;
  };

  const handleBack = () => {
    // Always return to main screen from bookshelf
    useProjectStore.getState().setStage('import');
  };

  const generateThumbnail = (entry: ProjectEntry) => {
    const palettes: Record<string, [string, string]> = {
      'perler': ['#6366f1', '#8b5cf6'], 'hama': ['#3b82f6', '#06b6d4'],
      'artkal': ['#f97316', '#ef4444'], 'artkal_c': ['#22c55e', '#10b981'],
      'nabbi': ['#f59e0b', '#ec4899'], 'universal': ['#6366f1', '#ec4899'],
    };
    const [c1, c2] = palettes[entry.paletteId] || ['#6366f1', '#8b5cf6'];
    return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/>
      </linearGradient></defs>
      <rect width="200" height="200" fill="url(#g)"/>
      <text x="100" y="90" text-anchor="middle" fill="white" font-size="14" font-family="sans-serif">${entry.width}×${entry.height}</text>
      <text x="100" y="115" text-anchor="middle" fill="rgba(255,255,255,0.7)" font-size="11" font-family="sans-serif">${entry.totalBeads}珠 · ${entry.totalColors}色</text>
    </svg>`)}`;
  };

  const formatDate = (d: string) => { try { return new Date(d).toLocaleDateString('zh-CN'); } catch { return d; } };

  if (showShadow) {
    return <ShadowPage onBack={() => { setShowShadow(false); loadData(); }} />;
  }

  return (
    <div className="h-full flex flex-col bg-white dark:bg-surface-900">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-surface-200 dark:border-surface-700">
        <button onClick={handleBack} className="p-1.5 rounded-lg text-surface-500 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors">
          <ArrowLeft size={20} />
        </button>
        <BookOpen size={20} className="text-primary-500" />
        <h1 className="text-lg font-semibold text-surface-900 dark:text-surface-100">蓝图</h1>
        <span className="text-sm text-surface-500">{projects.length} 个项目</span>
        <div className="flex gap-1 ml-3">
          {(['all', 'image', 'workshop'] as const).map(f => (
            <button key={f} onClick={() => setSourceFilter(f)}
              className={`px-2 py-0.5 rounded-full text-[10px] transition-all
                ${sourceFilter === f ? 'bg-primary-500 text-white' : 'bg-surface-100 dark:bg-surface-800 text-surface-500'}`}>
              {f === 'all' ? '全部' : f === 'image' ? '图片生成' : '创意工坊'}
            </button>
          ))}
        </div>
        <div className="flex-1" />
        <button onClick={() => setAlphaView(!alphaView)}
          className={`p-1.5 rounded-lg text-xs transition-colors ${alphaView ? 'bg-primary-500/20 text-primary-400' : 'text-surface-500 hover:bg-surface-200 dark:hover:bg-surface-800'}`}
          title="首字母排列">
          <ArrowUpAZ size={16} />
        </button>
        <button onClick={() => setShowShadow(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-100 dark:bg-surface-800 text-surface-500 dark:text-surface-400 text-xs hover:bg-surface-200 dark:hover:bg-surface-700 transition-colors">
          <Ghost size={14} /> 影子
        </button>
      </div>

      {/* Search + Categories bar */}
      <div className="px-4 py-2 space-y-2 border-b border-surface-200 dark:border-surface-700">
        <div className="flex items-center gap-2">
          <div className="flex-1 relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-surface-400" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="搜索蓝图名称..."
              className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 text-surface-900 dark:text-surface-100 focus:border-primary-500 focus:outline-none" />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-600"><X size={14} /></button>
            )}
          </div>
        </div>
        {/* Categories */}
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button onClick={() => setActiveCat(null)}
            className={`flex-shrink-0 px-3 py-1 rounded-full text-xs transition-all ${!activeCat ? 'bg-primary-500 text-white' : 'bg-surface-100 dark:bg-surface-800 text-surface-500'}`}>
            全部
          </button>
          {meta.categories.map(cat => (
            <span key={cat.id} className={`flex-shrink-0 flex items-center gap-1 px-3 py-1 rounded-full text-xs transition-all group
              ${activeCat === cat.id ? 'bg-primary-500 text-white' : 'bg-surface-100 dark:bg-surface-800 text-surface-500'}`}>
              <button onClick={() => setActiveCat(activeCat === cat.id ? null : cat.id)} className="focus:outline-none">
                {cat.name}
              </button>
              <button onClick={(e) => { e.stopPropagation(); deleteCategory(cat.id); }}
                className="opacity-0 group-hover:opacity-100 hover:text-red-400 transition-opacity ml-0.5 text-sm font-bold">
                ×
              </button>
            </span>
          ))}
          <button onClick={() => setShowAddCat(!showAddCat)}
            className="flex-shrink-0 px-3 py-1 rounded-full text-xs bg-surface-100 dark:bg-surface-800 text-surface-500 hover:text-surface-700 dark:hover:text-surface-300">
            <Plus size={12} className="inline mr-0.5" />分类
          </button>
        </div>
        {showAddCat && (
          <div className="flex gap-1">
            <input value={newCatName} onChange={e => setNewCatName(e.target.value)} onKeyDown={e => e.key === 'Enter' && addCategory()}
              placeholder="新分类名" autoFocus
              className="flex-1 px-2 py-1 text-xs rounded bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 text-surface-900 dark:text-surface-100 focus:border-primary-500 focus:outline-none" />
            <button onClick={addCategory} className="px-3 py-1 text-xs rounded bg-primary-600 text-white hover:bg-primary-700">添加</button>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4">
        {loading ? (
          <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" /></div>
        ) : display.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-surface-500">
            <FolderOpen size={48} className="mb-3 opacity-50" />
            <p className="text-sm">{search ? '没有匹配的蓝图' : '还没有保存的图纸'}</p>
            <p className="text-xs mt-1">{search ? '换个关键词试试' : '在编辑器中点击"保存为蓝图"或按 Ctrl+S'}</p>
          </div>
        ) : alphaView ? (
          // Alphabetical view
          <div>
            {Object.keys(alphaGroups).sort().map(letter => (
              <div key={letter} id={`alpha-${letter}`}>
                <div className="flex items-center gap-2 mt-4 mb-2 first:mt-0">
                  <div className="flex-1 h-px bg-surface-200 dark:bg-surface-700" />
                  <span className="text-lg font-bold text-surface-400 px-2">{letter}</span>
                  <div className="flex-1 h-px bg-surface-200 dark:bg-surface-700" />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                  {alphaGroups[letter].map(entry => renderCard(entry))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          // Normal grid
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {display.map((entry, idx) => renderCard(entry, idx))}
          </div>
        )}
      </div>

      {/* Alphabet quick nav */}
      {alphaView && (
        <div className="fixed right-1 top-1/2 -translate-y-1/2 flex flex-col gap-0.5 z-30">
          {Object.keys(alphaGroups).sort().map(letter => (
            <button key={letter} onClick={() => document.getElementById(`alpha-${letter}`)?.scrollIntoView({ behavior: 'smooth' })}
              className="w-5 h-5 flex items-center justify-center text-[10px] font-bold text-surface-400 hover:text-primary-400 rounded">
              {letter}
            </button>
          ))}
        </div>
      )}

      {/* Tag editor modal */}
      {tagEditor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setTagEditor(null)}>
          <div className="bg-white dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-2xl shadow-2xl p-5 max-w-xs w-full mx-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-3">
              <Tag size={16} className="text-primary-500" />
              <span className="text-sm font-semibold text-surface-900 dark:text-surface-100">编辑分类</span>
            </div>
            <div className="flex flex-wrap gap-1 mb-3">
              {meta.categories.map(cat => {
                const entry = projects.find(p => p.fileName === tagEditor);
                const tags = meta.fileMeta[entry?.fileName || '']?.tags || [];
                const active = tags.includes(cat.id);
                return (
                  <button key={cat.id} onClick={async () => {
                    const newTags = active ? tags.filter(t => t !== cat.id) : [...tags, cat.id];
                    await window.electronAPI?.setBlueprintTags(tagEditor, newTags);
                    loadData();
                  }}
                    className={`px-2 py-0.5 rounded-full text-[10px] transition-all ${active ? 'bg-primary-500 text-white' : 'bg-surface-100 dark:bg-surface-800 text-surface-500'}`}>
                    {cat.name}
                  </button>
                );
              })}
            </div>
            <button onClick={() => setTagEditor(null)} className="w-full py-2 rounded-lg bg-surface-100 dark:bg-surface-800 text-surface-500 text-sm">完成</button>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setConfirmDelete(null)}>
          <div className="bg-white dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-2xl shadow-2xl p-6 max-w-sm w-full mx-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-3"><AlertTriangle size={20} className="text-amber-500" /><span className="text-sm font-semibold text-surface-900 dark:text-surface-100">删除蓝图</span></div>
            <p className="text-sm text-surface-500 dark:text-surface-400 mb-4">是否删除该蓝图：{confirmDelete.name}？</p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirmDelete(null)} className="px-4 py-2 rounded-lg border border-surface-200 dark:border-surface-700 text-surface-500 text-sm">取消</button>
              <button onClick={confirmAndDelete} className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white text-sm font-medium">删除</button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] px-5 py-2.5 rounded-xl bg-primary-500 text-white text-sm font-medium shadow-lg animate-in fade-in slide-in-from-top-4">
          {toast}
        </div>
      )}
    </div>
  );

  function renderCard(entry: ProjectEntry, idx?: number) {
    const fileTags = meta.fileMeta[entry.fileName]?.tags || [];
    const tagNames = fileTags.map(tid => meta.categories.find(c => c.id === tid)?.name).filter(Boolean);
    return (
      <div key={entry.fileName}
        draggable={!alphaView}
        onDragStart={() => idx !== undefined && handleDragStart(idx)}
        onDragEnter={() => idx !== undefined && handleDragEnter(idx)}
        onDragOver={e => e.preventDefault()}
        onDragEnd={handleDragEnd}
        className={`group bg-surface-50 dark:bg-surface-850 rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden
          hover:border-primary-500/50 hover:shadow-lg transition-all ${idx !== undefined ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
        onClick={() => editing !== entry.fileName && tagEditor !== entry.fileName && handleOpen(entry)}>
        <div className="aspect-square relative overflow-hidden">
          <img src={entry.sourceImageBase64 || generateThumbnail(entry)} alt={entry.name} className="w-full h-full object-cover" />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
            <span className="text-white text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity">打开</span>
          </div>
          {idx !== undefined && (
            <div className="absolute top-1 left-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <GripVertical size={14} className="text-white/70" />
            </div>
          )}
        </div>
        <div className="p-2.5">
          {editing === entry.fileName ? (
            <div className="flex gap-1" onClick={e => e.stopPropagation()}>
              <input value={editName} onChange={e => setEditName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleRename(entry.fileName)}
                autoFocus className="flex-1 px-1.5 py-0.5 text-xs rounded border border-primary-500 bg-transparent text-surface-900 dark:text-surface-100 focus:outline-none" />
              <button onClick={() => handleRename(entry.fileName)} className="p-0.5 text-green-500"><Check size={14} /></button>
              <button onClick={() => setEditing(null)} className="p-0.5 text-surface-500"><X size={14} /></button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <div className="text-xs font-medium text-surface-900 dark:text-surface-100 truncate flex-1">{entry.name}</div>
              <button onClick={e => { e.stopPropagation(); setEditing(entry.fileName); setEditName(entry.name); }}
                className="p-0.5 rounded text-surface-400 hover:text-surface-600 dark:hover:text-surface-300 opacity-0 group-hover:opacity-100 transition-opacity">
                <Pencil size={10} />
              </button>
            </div>
          )}
          <div className="text-[10px] text-surface-500 mt-0.5">{entry.width}×{entry.height} · {entry.totalBeads}珠 · {entry.totalColors}色</div>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-[9px] text-surface-400">{formatDate(entry.createdAt)}</span>
            <div className="flex gap-0.5">
              <button onClick={e => { e.stopPropagation(); setTagEditor(entry.fileName); }}
                className="p-1 rounded text-surface-400 hover:text-primary-400 hover:bg-primary-500/10 transition-colors opacity-0 group-hover:opacity-100" title="分类">
                <Tag size={10} />
              </button>
              <button onClick={e => { e.stopPropagation(); setConfirmDelete(entry); }}
                className="p-1 rounded text-surface-400 hover:text-red-400 hover:bg-red-500/10 transition-colors opacity-0 group-hover:opacity-100" title="删除">
                <Trash2 size={10} />
              </button>
            </div>
          </div>
          {tagNames.length > 0 && (
            <div className="flex flex-wrap gap-0.5 mt-1">
              {tagNames.map(tn => (
                <span key={tn} className="px-1 py-0.5 text-[8px] rounded-full bg-primary-500/10 text-primary-400">{tn}</span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }
}
