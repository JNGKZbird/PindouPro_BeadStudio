import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Trash2, RotateCcw, AlertTriangle } from 'lucide-react';

interface ProjectEntry {
  fileName: string; name: string; width: number; height: number;
  totalBeads: number; totalColors: number; createdAt: string; paletteId: string;
}

export function ShadowPage({ onBack }: { onBack: () => void }) {
  const [projects, setProjects] = useState<ProjectEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState<{ type: 'restore' | 'delete' | 'clear'; item?: ProjectEntry } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const list = await window.electronAPI?.listShadowProjects();
    setProjects(list || []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleRestore = async (entry: ProjectEntry) => {
    await window.electronAPI?.restoreShadowProject(entry.fileName);
    setConfirm(null);
    load();
  };

  const handleDelete = async (entry: ProjectEntry) => {
    await window.electronAPI?.permanentDeleteProject(entry.fileName);
    setConfirm(null);
    load();
  };

  const handleClearAll = async () => {
    await window.electronAPI?.clearShadow();
    setConfirm(null);
    load();
  };

  const formatDate = (d: string) => { try { return new Date(d).toLocaleDateString('zh-CN'); } catch { return d; } };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-surface-900">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-surface-200 dark:border-surface-700">
        <button onClick={onBack}
          className="p-1.5 rounded-lg text-surface-500 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-800 transition-colors">
          <ArrowLeft size={20} />
        </button>
        <span className="text-lg font-semibold text-surface-900 dark:text-surface-100">影子</span>
        <span className="text-sm text-surface-500">{projects.length} 个项目</span>
        <div className="flex-1" />
        {projects.length > 0 && (
          <button onClick={() => setConfirm({ type: 'clear' })}
            className="px-3 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs hover:bg-red-500/20 transition-colors">
            一键删除
          </button>
        )}
      </div>

      {/* List */}
      <div className="flex-1 overflow-auto p-4">
        {loading ? (
          <div className="flex items-center justify-center h-64">
            <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-surface-500">
            <RotateCcw size={48} className="mb-3 opacity-50" />
            <p className="text-sm">影子是空的</p>
            <p className="text-xs mt-1">从蓝图中删除的项目会出现在这里</p>
          </div>
        ) : (
          <div className="space-y-2">
            {projects.map((entry) => (
              <div key={entry.fileName}
                className="flex items-center gap-3 p-3 rounded-xl bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700">
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-surface-900 dark:text-surface-100 truncate">{entry.name}</div>
                  <div className="text-[10px] text-surface-500">{entry.width}×{entry.height} · {entry.totalBeads}珠 · {formatDate(entry.createdAt)}</div>
                </div>
                <button
                  onClick={() => setConfirm({ type: 'restore', item: entry })}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs hover:bg-cyan-500/20 transition-colors"
                >
                  <RotateCcw size={12} /> 恢复
                </button>
                <button
                  onClick={() => setConfirm({ type: 'delete', item: entry })}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs hover:bg-red-500/20 transition-colors"
                >
                  <Trash2 size={12} /> 删除
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmation dialog */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setConfirm(null)}>
          <div className="bg-white dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-2xl shadow-2xl p-6 max-w-sm w-full mx-4"
            onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle size={20} className="text-amber-500" />
              <span className="text-sm font-semibold text-surface-900 dark:text-surface-100">
                {confirm.type === 'restore' ? '恢复蓝图' : confirm.type === 'clear' ? '清空影子' : '永久删除'}
              </span>
            </div>
            <p className="text-sm text-surface-500 dark:text-surface-400 mb-4">
              {confirm.type === 'restore' ? `是否恢复该蓝图：${confirm.item?.name}？` :
               confirm.type === 'clear' ? `确认清空影子中的所有 ${projects.length} 个项目吗？此操作将移入系统回收站。` :
               `是否永久删除该蓝图：${confirm.item?.name}？此操作将移入系统回收站。`}
            </p>
            <div className="flex gap-2 justify-end">
              <button onClick={() => setConfirm(null)}
                className="px-4 py-2 rounded-lg border border-surface-200 dark:border-surface-700 text-surface-500 text-sm">
                取消
              </button>
              <button
                onClick={() => {
                  if (confirm.type === 'restore' && confirm.item) handleRestore(confirm.item);
                  else if (confirm.type === 'delete' && confirm.item) handleDelete(confirm.item);
                  else if (confirm.type === 'clear') handleClearAll();
                }}
                className={`px-4 py-2 rounded-lg text-white text-sm font-medium
                  ${confirm.type === 'restore'
                    ? 'bg-cyan-500 hover:bg-cyan-600'
                    : 'bg-red-500 hover:bg-red-600'
                  }`}>
                {confirm.type === 'restore' ? '恢复' : '删除'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
