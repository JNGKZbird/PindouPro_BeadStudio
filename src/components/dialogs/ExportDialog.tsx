import { useState } from 'react';
import { X, FileImage, FileSpreadsheet, Code, Save, Dices } from 'lucide-react';
import { useProjectStore } from '@/store/useProjectStore';
import { renderPatternToPng } from '@/lib/export-png';
import { generateCsv } from '@/lib/export-csv';
import { generatePythonScript } from '@/lib/export-python';
import { encodeBlueprintSeed } from '@/lib/seed';

interface Props {
  onClose: () => void;
  onSaveProject?: () => Promise<boolean>;
  mode: 'blueprint' | 'workshop';
  getWorkshopSeed?: (fmt: 'compact' | 'word') => Promise<string>;
}

const FORMATS = [
  { id: 'png', label: 'PNG 图片', icon: FileImage, desc: '高清位图，可选多倍分辨率' },
  { id: 'csv', label: 'CSV 清单', icon: FileSpreadsheet, desc: '色号数量统计表格' },
  { id: 'python', label: 'Python 脚本', icon: Code, desc: 'numpy矩阵+matplotlib预览' },
  { id: 'seed', label: '种子 (短码)', icon: Dices, desc: '纯中文短码，~1600字，复制粘贴分享' },
  { id: 'seed-word', label: '种子 (助记词)', icon: Dices, desc: '二字词，如"明月 清泉 古道..."可朗读' },
  { id: 'project', label: '项目文件 (.bead)', icon: Save, desc: '保存完整项目，可重新打开编辑' },
];

export function ExportDialog({ onClose, onSaveProject, mode, getWorkshopSeed }: Props) {
  const { pattern } = useProjectStore();
  const [format, setFormat] = useState('png');
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageOk, setMessageOk] = useState(true);

  if (!pattern) return null;

  const handleExport = async () => {
    setExporting(true);
    setMessage(null);
    try {
      switch (format) {
        case 'png': {
          const dataUrl = await renderPatternToPng(pattern, { scale: 2 });
          const base64Png = dataUrl.split(',')[1];
          const fp = await window.electronAPI?.saveExportFile(
            pattern.sourceImageName?.replace(/\.[^.]+$/, '') + '_beads.png', 'png', 'PNG 图片'
          );
          if (fp) {
            await window.electronAPI?.writeFile(fp, base64Png, 'base64');
            setMessageOk(true);
            setMessage('PNG 导出成功!');
          }
          break;
        }
        case 'csv': {
          const csv = generateCsv(pattern.colorCounts, pattern.sourceImageName || 'pattern');
          const fp = await window.electronAPI?.saveExportFile(
            pattern.sourceImageName?.replace(/\.[^.]+$/, '') + '_colors.csv', 'csv', 'CSV 文件'
          );
          if (fp) {
            await window.electronAPI?.writeFile(fp, csv, 'utf8');
            setMessageOk(true);
            setMessage('CSV 导出成功!');
          }
          break;
        }
        case 'python': {
          const script = generatePythonScript(pattern);
          const fp = await window.electronAPI?.saveExportFile(
            pattern.sourceImageName?.replace(/\.[^.]+$/, '') + '_pattern.py', 'py', 'Python 文件'
          );
          if (fp) {
            await window.electronAPI?.writeFile(fp, script, 'utf8');
            setMessageOk(true);
            setMessage('Python 脚本导出成功!');
          }
          break;
        }
        case 'seed':
        case 'seed-word': {
          const fmt = format === 'seed-word' ? 'word' : 'compact';
          let seed: string;
          if (mode === 'workshop' && getWorkshopSeed) {
            seed = await getWorkshopSeed(fmt);
          } else {
            seed = await encodeBlueprintSeed(
              pattern.cells, pattern.config, pattern.colorCounts || [],
              pattern.sourceImageName || '未命名', fmt,
            );
          }
          await navigator.clipboard.writeText(seed);
          const label = fmt === 'word' ? '助记词' : '短码';
          setMessageOk(true);
          setMessage(`种子 (${label}) 已复制到剪贴板! 共 ${seed.length} 字符`);
          break;
        }
        case 'project': {
          if (onSaveProject) {
            const ok = await onSaveProject();
            if (ok) { setMessageOk(true); setMessage('项目文件导出成功!'); }
            else { setMessageOk(false); setMessage('保存失败，请重试'); }
          } else {
            const data = { version: '1.0', pattern: { config: pattern.config, cells: pattern.cells, totalBeads: pattern.totalBeads, totalColors: pattern.totalColors, colorCounts: pattern.colorCounts, sourceImageName: pattern.sourceImageName, createdAt: pattern.createdAt, boardsRequired: pattern.boardsRequired }, config: pattern.config, source: 'image' };
            const fp = await window.electronAPI?.saveExportFile(
              (pattern.sourceImageName || 'pattern').replace(/\.[^.]+$/, '') + '.bead', 'bead', '拼豆项目'
            );
            if (fp) {
              await window.electronAPI?.writeFileJson(fp, data);
              setMessageOk(true);
              setMessage('项目文件导出成功!');
            }
          }
          break;
        }
      }
    } catch (e: any) {
      setMessageOk(false);
      setMessage('导出失败: ' + (e.message || '未知错误'));
    }
    setExporting(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={onClose}>
      <div
        className="bg-white dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-2xl shadow-2xl w-full max-w-md p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-surface-900 dark:text-surface-100">导出图纸</h2>
          <button onClick={onClose} className="p-1 rounded-lg text-surface-400 dark:text-surface-500 hover:text-surface-700 dark:hover:text-surface-200 transition-colors">
            <X size={20} />
          </button>
        </div>

        {/* Format options */}
        <div className="space-y-2 mb-4">
          {FORMATS.map((f) => {
            const Icon = f.icon;
            return (
              <button
                key={f.id}
                onClick={() => setFormat(f.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-left
                  ${format === f.id
                    ? 'border-primary-500 bg-primary-500/10 text-primary-700 dark:text-primary-200'
                    : 'border-surface-200 dark:border-surface-700 text-surface-500 dark:text-surface-400 hover:border-surface-300 dark:hover:border-surface-500'
                  }`}
              >
                <Icon size={20} className={format === f.id ? 'text-primary-400' : 'text-surface-400 dark:text-surface-500'} />
                <div>
                  <div className="text-sm font-medium">{f.label}</div>
                  <div className="text-[10px] text-surface-500">{f.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        {message && (
          <div className={`mb-4 p-3 rounded-lg text-sm ${messageOk ? 'bg-green-500/10 border border-green-500/30 text-green-400' : 'bg-red-500/10 border border-red-500/30 text-red-400'}`}>
            {message}
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-primary-600 to-accent-600 text-white font-medium
              hover:from-primary-500 hover:to-accent-500 disabled:opacity-50 transition-all"
          >
            {exporting ? '导出中...' : `导出 ${FORMATS.find(f => f.id === format)?.label || ''}`}
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-surface-200 dark:border-surface-700 text-surface-500 dark:text-surface-400 hover:text-surface-700 dark:hover:text-surface-200 transition-colors"
          >
            取消
          </button>
        </div>
      </div>
    </div>
  );
}
