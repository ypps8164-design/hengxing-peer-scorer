import { History, Maximize, Minimize, Settings2, Sun, Swords, Volume2, VolumeX, Footprints } from 'lucide-react';
import type { Mode } from '../types';
import { useFullscreen, useWakeLockActive } from '../hooks';
import { useStore } from '../store';
import { sfx } from '../lib/audio';

interface Props {
  mode: Mode;
  onMode: (m: Mode) => void;
  onHistory: () => void;
  onSettings: () => void;
}

export function TopBar({ mode, onMode, onHistory, onSettings }: Props) {
  const { settings, updateSettings } = useStore();
  const fs = useFullscreen();
  const awake = useWakeLockActive();

  return (
    <header className="relative z-30 flex h-12 shrink-0 items-center gap-3 border-b border-white/5 bg-ink-900/70 px-3">
      <div className="flex items-center gap-2 pr-1">
        <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-lg">
          <img src="/icon.svg" alt="" className="h-8 w-8" />
        </span>
        <h1 className="text-lg font-bold tracking-wide text-white">課堂互評計分</h1>
      </div>

      <div className="seg" role="group" aria-label="模式切換">
        <button id="mode-sparring" aria-pressed={mode === 'sparring'} onClick={() => onMode('sparring')} className="flex items-center gap-1.5 !text-base">
          <Swords size={17} /> 對打
        </button>
        <button id="mode-poomsae" aria-pressed={mode === 'poomsae'} onClick={() => onMode('poomsae')} className="flex items-center gap-1.5 !text-base">
          <Footprints size={17} /> 品勢
        </button>
      </div>

      <div className="flex-1" />

      {awake && (
        <span className="flex items-center gap-1 rounded-full bg-volt/10 px-2.5 py-1 text-xs font-bold text-volt" title="計時中，螢幕保持常亮">
          <Sun size={14} /> 防休眠
        </span>
      )}

      <button id="open-history" className="icon-btn" onClick={onHistory}>
        <History size={19} /> 歷史成績
      </button>
      <button id="open-settings" className="icon-btn" onClick={onSettings}>
        <Settings2 size={19} /> 名單設定
      </button>
      <button
        id="toggle-sound"
        className={`icon-btn ${settings.sound ? '' : 'text-slate-500'}`}
        aria-label={settings.sound ? '關閉音效' : '開啟音效'}
        aria-pressed={settings.sound}
        onClick={() => {
          updateSettings({ sound: !settings.sound });
          if (!settings.sound) setTimeout(() => sfx.tap(), 0);
        }}
      >
        {settings.sound ? <Volume2 size={20} /> : <VolumeX size={20} />}
      </button>
      {fs.supported && (
        <button id="toggle-fullscreen" className="icon-btn" aria-label={fs.isFs ? '離開全螢幕' : '全螢幕'} onClick={fs.toggle}>
          {fs.isFs ? <Minimize size={20} /> : <Maximize size={20} />}
        </button>
      )}
    </header>
  );
}
