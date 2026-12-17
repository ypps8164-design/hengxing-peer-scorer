import { useState } from 'react';
import { BookUser, Clock3, Plus, Settings2, Sliders, Trash2, UserPlus, Volume2, X } from 'lucide-react';
import { useStore } from '../store';
import { parseNames, uniq } from '../lib/format';
import { ROUND_PRESETS } from '../lib/sparring';
import { sfx } from '../lib/audio';
import { ConfirmDialog, Modal } from './Modal';

interface Props {
  open: boolean;
  onClose: () => void;
}

const SAMPLE_ROSTER = ['陳冠宇', '林品妤', '張哲瑋', '黃子軒', '吳宥廷', '劉語彤', '蔡承翰', '鄭宇恩'];

export function SettingsModal({ open, onClose }: Props) {
  const {
    settings,
    updateSettings,
    roster,
    setRoster,
    quickNames,
    removeQuickName,
    clearQuickNames,
  } = useStore();

  const [pasteText, setPasteText] = useState('');
  const [confirmClearRoster, setConfirmClearRoster] = useState(false);

  const parsedPreview = parseNames(pasteText);

  const appendNames = () => {
    if (parsedPreview.length === 0) return;
    setRoster(uniq([...roster, ...parsedPreview]));
    setPasteText('');
    sfx.tap();
  };

  const replaceNames = () => {
    if (parsedPreview.length === 0) return;
    setRoster(uniq(parsedPreview));
    setPasteText('');
    sfx.tap();
  };

  const removeFromRoster = (name: string) => {
    setRoster(roster.filter((n) => n !== name));
  };

  const promoteQuickToRoster = () => {
    if (quickNames.length === 0) return;
    setRoster(uniq([...roster, ...quickNames]));
    clearQuickNames();
    sfx.tap();
  };

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="班級名單與現場規則設定"
        icon={<Settings2 size={22} />}
        size="lg"
        z="z-50"
      >
        <div className="grid gap-5 p-5 lg:grid-cols-[1.25fr_1fr]">
          {/* 左欄：班級名單管理 */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
                <BookUser size={20} className="text-volt" />
                班級名單管理（已存 {roster.length} 人）
              </h3>
              <div className="flex items-center gap-2">
                {roster.length === 0 && (
                  <button
                    id="set-sample-roster"
                    onClick={() => {
                      setRoster(SAMPLE_ROSTER);
                      sfx.tap();
                    }}
                    className="rounded-lg bg-ink-700 px-3 py-1.5 text-xs font-bold text-sky-300 hover:bg-ink-600"
                  >
                    帶入範例名單
                  </button>
                )}
                {roster.length > 0 && (
                  <button
                    id="set-clear-roster"
                    onClick={() => setConfirmClearRoster(true)}
                    className="flex items-center gap-1 rounded-lg bg-hong/25 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-hong/40"
                  >
                    <Trash2 size={14} /> 清空名單
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-ink-900/80 p-3.5 ring-1 ring-white/10">
              <label htmlFor="roster-textarea" className="block text-sm font-bold text-slate-300">
                批次貼上學生姓名（支援換行、逗號、頓號或空白Tab分隔）
              </label>
              <textarea
                id="roster-textarea"
                rows={4}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'例如：\n王小明, 李小華, 張宇軒\n林品妤、陳冠宇'}
                className="mt-2 w-full resize-none rounded-xl bg-ink-800 p-3 text-base font-semibold text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none"
              />
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-400">
                  {parsedPreview.length > 0 ? `已辨識 ${parsedPreview.length} 位姓名` : '貼上後可新增至現有名單或整份覆蓋'}
                </span>
                <div className="flex gap-2">
                  <button
                    id="set-replace-roster"
                    disabled={parsedPreview.length === 0}
                    onClick={replaceNames}
                    className="tactile h-10 rounded-xl bg-ink-600 px-3.5 text-sm font-bold text-slate-200 disabled:opacity-40"
                  >
                    覆蓋名單
                  </button>
                  <button
                    id="set-append-roster"
                    disabled={parsedPreview.length === 0}
                    onClick={appendNames}
                    className="tactile flex h-10 items-center gap-1.5 rounded-xl bg-volt px-4 text-sm font-extrabold text-ink disabled:opacity-40"
                  >
                    <UserPlus size={16} /> 加入名單
                  </button>
                </div>
              </div>
            </div>

            {/* 目前名單標籤 */}
            <div className="rounded-2xl bg-ink-900/60 p-3.5 ring-1 ring-white/5">
              <div className="mb-2 text-xs font-bold tracking-wider text-slate-400">
                點擊姓名右側 × 可移除單筆（所有資料自動儲存於平板 localStorage）
              </div>
              {roster.length === 0 ? (
                <p className="py-4 text-center text-sm text-slate-500">尚未建立班級名單，請於上方貼上或直接在計分框輸入。</p>
              ) : (
                <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto pr-1">
                  {roster.map((name) => (
                    <span
                      key={name}
                      className="inline-flex items-center gap-1.5 rounded-full bg-ink-700 py-1.5 pl-3.5 pr-2 text-base font-bold text-white ring-1 ring-white/10"
                    >
                      {name}
                      <button
                        type="button"
                        onClick={() => removeFromRoster(name)}
                        aria-label={`移除 ${name}`}
                        className="grid h-6 w-6 place-items-center rounded-full text-slate-400 hover:bg-white/10 hover:text-white"
                      >
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* 當日現場新打的快選清單 */}
            {quickNames.length > 0 && (
              <div className="rounded-2xl bg-ink-900/60 p-3.5 ring-1 ring-volt/25">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider text-volt">
                    <Clock3 size={14} /> 今日現場新輸入快選（{quickNames.length} 人）
                  </span>
                  <div className="flex gap-2">
                    <button
                      id="set-promote-quick"
                      onClick={promoteQuickToRoster}
                      className="flex items-center gap-1 rounded-lg bg-volt/20 px-2.5 py-1 text-xs font-bold text-volt"
                    >
                      <Plus size={13} /> 全部收錄至班級名單
                    </button>
                    <button
                      id="set-clear-quick"
                      onClick={clearQuickNames}
                      className="rounded-lg bg-ink-700 px-2.5 py-1 text-xs font-bold text-slate-300"
                    >
                      清除快選
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickNames.map((n) => (
                    <span
                      key={n}
                      className="inline-flex items-center gap-1 rounded-full bg-ink-700 py-1 pl-3 pr-1.5 text-sm font-bold text-slate-200"
                    >
                      {n}
                      <button
                        type="button"
                        onClick={() => removeQuickName(n)}
                        className="grid h-5 w-5 place-items-center rounded-full text-slate-400 hover:text-white"
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 右欄：比賽規則與離線音效 */}
          <section className="space-y-4">
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-white">
              <Sliders size={20} className="text-volt" />
              對打規則與現場音效設定
            </h3>

            {/* 15 分差規則開關 */}
            <div className="rounded-2xl bg-ink-900/80 p-4 ring-1 ring-white/10">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-base font-extrabold text-white">單回合 15 分差自動勝出（Point Gap）</div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    依 2026 WT 新規，單局分差達 15 分即自動暫停並判定該回合勝方；課堂練習若想讓學生打滿時間可關閉。
                  </p>
                </div>
                <button
                  id="set-gap-rule"
                  role="switch"
                  aria-checked={settings.gapRule}
                  onClick={() => updateSettings({ gapRule: !settings.gapRule })}
                  className={`relative h-8 w-14 shrink-0 rounded-full transition ${
                    settings.gapRule ? 'bg-volt' : 'bg-ink-600'
                  }`}
                >
                  <span
                    className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${
                      settings.gapRule ? 'left-7' : 'left-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* 預設回合秒數 */}
            <div className="rounded-2xl bg-ink-900/80 p-4 ring-1 ring-white/10">
              <div className="text-base font-extrabold text-white">對打預設回合時間</div>
              <p className="mt-0.5 text-xs text-slate-400">新開場次時預設採用的倒數秒數（主畫面亦可隨時快速切換）</p>
              <div className="seg mt-3 w-full">
                {ROUND_PRESETS.map((sec) => (
                  <button
                    key={sec}
                    id={`set-round-${sec}`}
                    aria-pressed={settings.defaultRoundSec === sec}
                    onClick={() => updateSettings({ defaultRoundSec: sec })}
                    className="num flex-1 !py-2 !text-lg"
                  >
                    {sec} 秒
                  </button>
                ))}
              </div>
            </div>

            {/* 音效開關與試聽 */}
            <div className="rounded-2xl bg-ink-900/80 p-4 ring-1 ring-white/10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Volume2 size={20} className="text-volt" />
                  <div>
                    <div className="text-base font-extrabold text-white">離線合成音效（Web Audio API）</div>
                    <p className="text-xs text-slate-400">純程式碼即時合成，無網路環境亦100%正常發聲</p>
                  </div>
                </div>
                <button
                  id="set-sound-toggle"
                  role="switch"
                  aria-checked={settings.sound}
                  onClick={() => updateSettings({ sound: !settings.sound })}
                  className={`relative h-8 w-14 shrink-0 rounded-full transition ${
                    settings.sound ? 'bg-volt' : 'bg-ink-600'
                  }`}
                >
                  <span
                    className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${
                      settings.sound ? 'left-7' : 'left-1'
                    }`}
                  />
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  id="test-sfx-score"
                  disabled={!settings.sound}
                  onClick={() => sfx.score(3)}
                  className="tactile h-10 rounded-xl bg-ink-700 text-sm font-bold text-slate-200"
                >
                  試聽：得分短嗶聲
                </button>
                <button
                  id="test-sfx-penalty"
                  disabled={!settings.sound}
                  onClick={() => sfx.penalty()}
                  className="tactile h-10 rounded-xl bg-ink-700 text-sm font-bold text-slate-200"
                >
                  試聽：扣分低音
                </button>
                <button
                  id="test-sfx-tick"
                  disabled={!settings.sound}
                  onClick={() => sfx.tick(3)}
                  className="tactile h-10 rounded-xl bg-ink-700 text-sm font-bold text-slate-200"
                >
                  試聽：最後10秒倒數
                </button>
                <button
                  id="test-sfx-buzzer"
                  disabled={!settings.sound}
                  onClick={() => sfx.buzzer()}
                  className="tactile h-10 rounded-xl bg-ink-700 text-sm font-bold text-slate-200"
                >
                  試聽：時間到長鳴
                </button>
              </div>
            </div>
          </section>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmClearRoster}
        title="清空整份班級名單？"
        message={`確定要移除目前已儲存的 ${roster.length} 位班級名單嗎？（歷史評分紀錄不會受影響）`}
        confirmLabel="確定清空"
        danger
        onCancel={() => setConfirmClearRoster(false)}
        onConfirm={() => {
          setRoster([]);
          setConfirmClearRoster(false);
        }}
      />
    </>
  );
}
