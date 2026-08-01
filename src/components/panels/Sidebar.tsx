import { useState, useEffect } from 'react';
import { Bookmark, Check } from 'lucide-react';
import { useProjectStore } from '@/store/useProjectStore';
import { SizeControls } from './SizeControls';
import { PaletteSelector } from './PaletteSelector';
import { AdjustmentControls } from './AdjustmentControls';
import { DitherControls } from './DitherControls';
import { BeadStyleSelector } from './BeadStyleSelector';
import { SimplifyControls } from './SimplifyControls';
import { ColorSummary } from './ColorSummary';
import { saveProject } from '@/lib/project-io';

export function Sidebar() {
  const stage = useProjectStore((s) => s.stage);
  const pattern = useProjectStore((s) => s.pattern);
  const config = useProjectStore((s) => s.config);
  const cameFromBlueprint = useProjectStore((s) => s.cameFromBlueprint);
  const [saved, setSaved] = useState(false);
  const [blueprintName, setBlueprintName] = useState('未命名图纸');

  useEffect(() => {
    if (pattern?.sourceImageName) {
      setBlueprintName(pattern.sourceImageName.replace(/\.[^.]+$/, ''));
    }
  }, [pattern?.sourceImageName]);

  const doSave = async () => {
    const store = useProjectStore.getState();
    if (!store.pattern) return;
    store.pattern.sourceImageName = blueprintName;

    await execSave();
  };

  const execSave = async () => {
    setConfirmDlg(null);
    const ok = await saveProject();
    if (ok) {
      setSaved(true);
      try { localStorage.removeItem('pingdou-autosave'); localStorage.setItem('pingdou-last-saved', String(Date.now())); } catch {}
      useProjectStore.getState().showToast(`蓝图"${blueprintName}"已保存`);
      setTimeout(() => setSaved(false), 2000);
    }
  };

  const handleSaveBlueprint = () => {
    const store = useProjectStore.getState();
    if (!store.pattern) return;
    doSave();
  };

  return (
    <aside className="w-72 flex-shrink-0 bg-surface-50 dark:bg-surface-950 border-l border-surface-200 dark:border-surface-700 overflow-y-auto">
      <div className="p-3 space-y-3">
        <Section title="尺寸设置">
          <SizeControls />
        </Section>

        <Section title="色号品牌">
          <PaletteSelector />
        </Section>

        {pattern && (
          <>
            <div className="bg-white dark:bg-surface-850 rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden">
              <div className="px-3 py-2 text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider bg-surface-100 dark:bg-surface-800/50 border-b border-surface-200 dark:border-surface-700">
                保存为蓝图
              </div>
              <div className="p-3 space-y-2">
                <input
                  type="text"
                  value={blueprintName}
                  placeholder="输入蓝图名称"
                  onChange={(e) => setBlueprintName(e.target.value)}
                  className="w-full bg-surface-50 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg px-2.5 py-1.5 text-sm text-surface-900 dark:text-surface-100 focus:border-primary-500 focus:outline-none placeholder:text-surface-400"
                />
                <button
                  onClick={handleSaveBlueprint}
                  className={`w-full flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-medium transition-all
                    ${saved
                      ? 'bg-green-500/20 border border-green-500 text-green-400'
                      : 'bg-primary-500/20 border border-primary-500/30 text-primary-300 hover:bg-primary-500/30'
                    }`}
                >
                  {saved ? <Check size={16} /> : <Bookmark size={16} />}
                  {saved ? '已保存' : '保存'}
                </button>
              </div>
            </div>

            <Section title="珠子风格">
              <BeadStyleSelector />
            </Section>

            <Section title="图像调整">
              <AdjustmentControls />
            </Section>

            <Section title="抖动模式">
              <DitherControls />
            </Section>

            <Section title="简化模式">
              <SimplifyControls />
            </Section>

            <Section title="颜色统计">
              <ColorSummary />
            </Section>
          </>
        )}
      </div>
    </aside>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white dark:bg-surface-850 rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden">
      <div className="px-3 py-2 text-xs font-semibold text-surface-500 dark:text-surface-400 uppercase tracking-wider bg-surface-100 dark:bg-surface-800/50 border-b border-surface-200 dark:border-surface-700">
        {title}
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}
