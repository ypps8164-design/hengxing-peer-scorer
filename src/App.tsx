import { useState } from 'react';
import { Smartphone } from 'lucide-react';
import type { Mode } from './types';
import { useLocalStorage } from './hooks';
import { sfx } from './lib/audio';
import { TopBar } from './components/TopBar';
import { SparringMode } from './modes/SparringMode';
import { PoomsaeMode } from './modes/PoomsaeMode';
import { HistoryModal } from './components/HistoryModal';
import { SettingsModal } from './components/SettingsModal';

export default function App() {
  const [mode, setMode] = useLocalStorage<Mode>('tkd.mode', 'sparring');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dismissPortraitHint, setDismissPortraitHint] = useState(false);

  const handleModeChange = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    sfx.tap();
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-ink text-slate-100 select-none">
      <TopBar
        mode={mode}
        onMode={handleModeChange}
        onHistory={() => setHistoryOpen(true)}
        onSettings={() => setSettingsOpen(true)}
      />

      <main className="relative min-h-0 flex-1 overflow-hidden">
        {mode === 'sparring' ? (
          <SparringMode onOpenHistory={() => setHistoryOpen(true)} />
        ) : (
          <PoomsaeMode onOpenHistory={() => setHistoryOpen(true)} />
        )}
      </main>

      <HistoryModal open={historyOpen} initialTab={mode} onClose={() => setHistoryOpen(false)} />
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {/* 直向窄螢幕時友善提示轉為橫向（可點擊關閉不阻擋操作） */}
      {!dismissPortraitHint && (
        <div className="pointer-events-none fixed inset-x-4 bottom-4 z-[80] hidden portrait:flex justify-center">
          <button
            type="button"
            onClick={() => setDismissPortraitHint(true)}
            className="pointer-events-auto flex items-center gap-2.5 rounded-2xl bg-ink-800/95 px-4 py-2.5 text-sm font-bold text-volt shadow-xl ring-1 ring-volt/40"
          >
            <Smartphone size={18} className="rotate-90" />
            建議將平板轉為橫向（1024×768 以上）以獲得最佳雙手盲按體驗（點此關閉提示）
          </button>
        </div>
      )}
    </div>
  );
}
