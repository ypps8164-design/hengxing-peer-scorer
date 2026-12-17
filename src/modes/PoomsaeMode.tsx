import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  History as HistoryIcon,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Target,
  TriangleAlert,
  Undo2,
} from 'lucide-react';
import type { Mistake, PoomsaeRecord } from '../types';
import { useClock, useLocalStorage, useOutside, useWakeLock } from '../hooks';
import { useStore } from '../store';
import { sfx } from '../lib/audio';
import { elapsedLabel, uid } from '../lib/format';
import {
  FORMS,
  HIGHLIGHT_TAGS,
  OVERTIME_LIMIT_SEC,
  PRESENTATION_DEFAULT_T,
  PRESENTATION_ITEMS,
  PRESENTATION_ITEM_MAX_T,
  SUGGESTION_TAGS,
  computePoomsae,
  fmt1,
  type PresentationKey,
} from '../lib/poomsae';
import { NameField } from '../components/NameField';
import { NameCheckDialog } from '../components/NameCheckDialog';
import { ConfirmDialog } from '../components/Modal';
import { PoomsaeResultScreen } from '../components/ResultScreens';

interface PoomsaeDraft {
  referee: string;
  athlete: string;
  form: string;
  customForm: string;
  mistakes: Mistake[];
  speedT: number;
  rhythmT: number;
  energyT: number;
  manualOvertime: boolean | null; // null = 跟隨 90 秒計時器自動判定
  highlight: string | null;
  suggestion: string | null;
}

const newPoomsaeDraft = (keep?: Partial<PoomsaeDraft>): PoomsaeDraft => ({
  referee: '',
  athlete: '',
  form: FORMS[0],
  customForm: '',
  mistakes: [],
  speedT: PRESENTATION_DEFAULT_T,
  rhythmT: PRESENTATION_DEFAULT_T,
  energyT: PRESENTATION_DEFAULT_T,
  manualOvertime: null,
  highlight: null,
  suggestion: null,
  ...keep,
});

interface Props {
  onOpenHistory: () => void;
}

export function PoomsaeMode({ onOpenHistory }: Props) {
  const { addRecord } = useStore();
  const [draft, setDraft] = useLocalStorage<PoomsaeDraft>('tkd.draft.poomsae', () => newPoomsaeDraft(), true);
  const clock = useClock();
  useWakeLock('poomsae', clock.running);

  const [flash, setFlash] = useState<{ key: number; text: string; major: boolean } | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [nameCheckOpen, setNameCheckOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [result, setResult] = useState<PoomsaeRecord | null>(null);

  const closeForm = useCallback(() => setFormOpen(false), []);
  const formRef = useOutside<HTMLDivElement>(formOpen, closeForm);

  const elapsedSec = Math.floor(clock.elapsed / 1000);
  const timerOvertime = clock.elapsed > OVERTIME_LIMIT_SEC * 1000;
  const overtime = draft.manualOvertime ?? timerOvertime;

  /* ---- 80~89 秒最後 10 秒提示音，超過 90 秒鳴響提醒 ---- */
  const lastSecRef = useRef(elapsedSec);
  const alertedOvertimeRef = useRef(false);
  useEffect(() => {
    if (clock.elapsed === 0) alertedOvertimeRef.current = false;
    if (!clock.running) {
      lastSecRef.current = elapsedSec;
      return;
    }
    if (elapsedSec !== lastSecRef.current) {
      lastSecRef.current = elapsedSec;
      const left = OVERTIME_LIMIT_SEC - elapsedSec;
      if (left >= 1 && left <= 10) sfx.tick(left);
      if (elapsedSec >= OVERTIME_LIMIT_SEC && !alertedOvertimeRef.current) {
        alertedOvertimeRef.current = true;
        sfx.buzzer();
      }
    }
  }, [elapsedSec, clock.running, clock.elapsed]);

  const scores = useMemo(
    () =>
      computePoomsae({
        mistakes: draft.mistakes,
        speedT: draft.speedT,
        rhythmT: draft.rhythmT,
        energyT: draft.energyT,
        overtime,
      }),
    [draft.mistakes, draft.speedT, draft.rhythmT, draft.energyT, overtime],
  );

  const addMistake = (m: Mistake) => {
    setDraft((d) => ({ ...d, mistakes: [...d.mistakes, m] }));
    setFlash({ key: Date.now() + Math.random(), text: m === 'minor' ? '-0.1' : '-0.3', major: m === 'major' });
    if (m === 'minor') sfx.minor();
    else sfx.major();
  };

  const undoMistake = () => {
    if (draft.mistakes.length === 0) return;
    setDraft((d) => ({ ...d, mistakes: d.mistakes.slice(0, -1) }));
    sfx.undo();
  };

  const setSlider = (key: PresentationKey, val: number) => {
    const clamped = Math.max(0, Math.min(PRESENTATION_ITEM_MAX_T, Math.round(val)));
    setDraft((d) => ({ ...d, [key]: clamped }));
  };

  const swapRoles = () => {
    setDraft((d) => ({ ...d, referee: d.athlete, athlete: d.referee }));
    sfx.tap();
  };

  const activeFormName = draft.form === '自訂' ? draft.customForm.trim() || '自訂品勢' : draft.form;

  const commitSave = useCallback(
    (d: PoomsaeDraft) => {
      clock.pause();
      const sec = Math.floor(clock.read() / 1000);
      const ov = d.manualOvertime ?? clock.read() > OVERTIME_LIMIT_SEC * 1000;
      const calc = computePoomsae({
        mistakes: d.mistakes,
        speedT: d.speedT,
        rhythmT: d.rhythmT,
        energyT: d.energyT,
        overtime: ov,
      });
      const rec: PoomsaeRecord = {
        id: uid(),
        type: 'poomsae',
        createdAt: Date.now(),
        referee: d.referee.trim() || '未填',
        athlete: d.athlete.trim() || '未填',
        form: d.form === '自訂' ? d.customForm.trim() || '自訂品勢' : d.form,
        minor: calc.minor,
        major: calc.major,
        accuracyT: calc.accuracyT,
        speedT: d.speedT,
        rhythmT: d.rhythmT,
        energyT: d.energyT,
        presentationT: calc.presentationT,
        overtime: ov,
        totalT: calc.totalT,
        elapsedSec: sec,
        highlight: d.highlight,
        suggestion: d.suggestion,
      };
      addRecord(rec);
      setResult(rec);
      setNameCheckOpen(false);
      sfx.fanfare();
    },
    [addRecord, clock],
  );

  const handleFinish = () => {
    clock.pause();
    if (!draft.referee.trim() || !draft.athlete.trim()) {
      setNameCheckOpen(true);
    } else {
      commitSave(draft);
    }
  };

  const resetForNext = (swap: boolean) => {
    setDraft((d) =>
      newPoomsaeDraft({
        form: d.form,
        customForm: d.customForm,
        referee: swap ? d.athlete : d.referee,
        athlete: swap ? d.referee : '',
      }),
    );
    clock.reset();
    setResult(null);
  };

  const lastMistake = draft.mistakes[draft.mistakes.length - 1];
  const nearLimit = elapsedSec >= OVERTIME_LIMIT_SEC - 10 && !overtime;

  return (
    <div className="flex h-full flex-col">
      {/* ---------- 頂部人物、互換、品勢項目與 90 秒計時器 ---------- */}
      <div className="relative z-20 flex shrink-0 items-center gap-2.5 px-3 py-2">
        <NameField
          id="pm-referee"
          label="評分者（裁判）"
          accent="volt"
          value={draft.referee}
          onChange={(v) => setDraft((d) => ({ ...d, referee: v }))}
          className="w-[12.5rem] shrink-0 xl:w-[14.5rem]"
        />

        <button
          id="pm-swap-names"
          onClick={swapRoles}
          className="tactile flex h-[3.25rem] shrink-0 items-center gap-1.5 rounded-xl bg-ink-600 px-3 text-base font-extrabold text-white"
          title="一鍵對調評分者與選手姓名"
        >
          <ArrowLeftRight size={19} className="text-volt" />
          互換
        </button>

        <NameField
          id="pm-athlete"
          label="被評分者（選手）"
          accent="blue"
          value={draft.athlete}
          onChange={(v) => setDraft((d) => ({ ...d, athlete: v }))}
          className="w-[12.5rem] shrink-0 xl:w-[14.5rem]"
        />

        {/* 品勢項目快選器 */}
        <div ref={formRef} className="relative min-w-[9.5rem] flex-1">
          <button
            id="pm-form-picker"
            onClick={() => setFormOpen((o) => !o)}
            className="flex h-[3.25rem] w-full items-center justify-between gap-2 rounded-xl bg-ink-700 px-3.5 text-left ring-2 ring-white/10 transition hover:ring-white/25"
          >
            <div className="min-w-0">
              <div className="text-[0.75rem] font-bold tracking-wider text-sky-300">品勢項目</div>
              <div className="truncate text-xl font-extrabold text-white">{activeFormName}</div>
            </div>
            <ChevronDown size={20} className={`shrink-0 text-slate-300 transition ${formOpen ? 'rotate-180' : ''}`} />
          </button>

          {formOpen && (
            <div className="panel animate-rise absolute right-0 top-full z-40 mt-2 w-[min(34rem,92vw)] rounded-2xl p-3.5 ring-1 ring-white/15">
              <div className="mb-2 text-xs font-bold tracking-wider text-slate-400">選擇公認品勢或自訂項目</div>
              <div className="grid grid-cols-4 gap-2">
                {[...FORMS, '自訂'].map((f) => (
                  <button
                    key={f}
                    id={`pm-form-${f}`}
                    onClick={() => {
                      setDraft((d) => ({ ...d, form: f }));
                      sfx.tap();
                      if (f !== '自訂') setFormOpen(false);
                    }}
                    className={`tactile h-11 rounded-xl text-base font-extrabold ${
                      draft.form === f ? 'bg-volt text-ink' : 'bg-ink-700 text-slate-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              {draft.form === '自訂' && (
                <div className="mt-3 flex gap-2">
                  <input
                    id="pm-custom-form-input"
                    value={draft.customForm}
                    onChange={(e) => setDraft((d) => ({ ...d, customForm: e.target.value }))}
                    placeholder="輸入自訂品勢名稱（如：十進、自由品勢）"
                    className="h-11 flex-1 rounded-xl bg-ink-900 px-3.5 text-lg font-bold text-white ring-1 ring-white/15 focus:outline-none"
                  />
                  <button
                    id="pm-custom-form-ok"
                    onClick={() => setFormOpen(false)}
                    className="tactile h-11 rounded-xl bg-volt px-4 text-base font-extrabold text-ink"
                  >
                    完成
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 90 秒計時器 + 超時 -0.3 標籤 */}
        <div className="flex h-[3.25rem] shrink-0 items-center gap-2 rounded-xl bg-ink-900 px-3 ring-2 ring-white/10">
          <div className="flex flex-col items-end leading-none">
            <span className="text-[0.7rem] font-bold tracking-wider text-slate-400">90秒計時</span>
            <span
              className={`num text-2xl font-extrabold ${
                overtime ? 'text-hong-light' : nearLimit ? 'text-orange-400' : 'text-volt'
              }`}
            >
              {elapsedLabel(clock.elapsed)}
            </span>
          </div>

          <button
            id="pm-timer-toggle"
            onClick={() => {
              if (clock.running) clock.pause();
              else clock.start();
              sfx.tap();
            }}
            className={`tactile flex h-10 items-center gap-1 rounded-lg px-3 text-base font-extrabold ${
              clock.running ? 'bg-slate-200 text-ink' : 'bg-volt text-ink'
            }`}
          >
            {clock.running ? <Pause size={17} fill="currentColor" /> : <Play size={17} fill="currentColor" />}
            {clock.running ? '暫停' : clock.elapsed > 0 ? '繼續' : '計時'}
          </button>

          <button
            id="pm-timer-reset"
            disabled={clock.running}
            onClick={() => {
              clock.reset();
              setDraft((d) => ({ ...d, manualOvertime: null }));
            }}
            className="icon-btn !h-10 !min-w-9 text-slate-300 disabled:opacity-40"
            aria-label="重置品勢計時"
          >
            <RotateCcw size={17} />
          </button>

          <button
            id="pm-overtime-badge"
            onClick={() => {
              setDraft((d) => ({ ...d, manualOvertime: !overtime }));
              sfx.tap();
            }}
            aria-pressed={overtime}
            title="超過 90 秒自動扣 0.3 分（亦可點擊手動切換）"
            className={`flex h-10 items-center gap-1 rounded-lg px-2.5 text-sm font-extrabold transition ${
              overtime
                ? 'bg-hong text-white shadow-[0_0_14px_rgba(220,38,38,0.75)] ring-2 ring-volt'
                : 'bg-ink-700 text-slate-500'
            }`}
          >
            <TriangleAlert size={15} />
            超時 -0.3
          </button>
        </div>
      </div>

      {/* ---------- 左右雙欄主評分區 ---------- */}
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_1.18fr] gap-3 px-3 pb-3">
        {/* ===== 左半欄：正確性 4.0 分（演練中盲按） ===== */}
        <section className="panel relative flex min-h-0 flex-col overflow-hidden rounded-2xl p-3.5 ring-1 ring-white/10">
          {flash && (
            <div
              key={`f-${flash.key}`}
              className={`animate-flash pointer-events-none absolute inset-0 z-10 ${
                flash.major ? 'bg-hong/60' : 'bg-amber-400/50'
              }`}
            />
          )}

          <header className="flex shrink-0 items-center justify-between">
            <div className="flex items-center gap-2">
              <Target size={22} className="text-sky-300" />
              <div>
                <h2 className="text-xl font-extrabold text-white">正確性 Accuracy</h2>
                <p className="text-xs font-semibold text-slate-400">演練中看著選手盲按扣分（4.0 分倒扣至 0.0）</p>
              </div>
            </div>
            <div className="relative text-right">
              <span key={`acc-${scores.accuracyT}`} className="num animate-bump inline-block text-6xl font-extrabold leading-none text-sky-300">
                {fmt1(scores.accuracyT)}
              </span>
              <span className="num ml-1 text-2xl font-bold text-slate-400">/ 4.0</span>
              {flash && (
                <span
                  key={`pop-${flash.key}`}
                  className={`animate-pop num pointer-events-none absolute left-1/2 top-12 z-20 rounded-xl px-3 py-0.5 text-3xl font-extrabold ${
                    flash.major ? 'bg-hong text-white' : 'bg-volt text-ink'
                  }`}
                >
                  {flash.text}
                </span>
              )}
            </div>
          </header>

          {/* 兩顆佔滿寬度的超大盲按扣分鍵 */}
          <div className="mt-3 grid min-h-0 flex-1 grid-rows-2 gap-3">
            <button
              id="pm-minor-btn"
              onClick={() => addMistake('minor')}
              className="tactile flex w-full items-center justify-between rounded-2xl bg-gradient-to-r from-[#1e40af] to-chung px-6 text-left text-white"
            >
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="num text-6xl font-extrabold leading-none text-volt">-0.1</span>
                  <span className="text-3xl font-extrabold">小失誤</span>
                </div>
                <div className="mt-1.5 text-lg font-semibold text-sky-100/90">
                  步法／高度／重心微晃
                </div>
              </div>
              <div className="flex flex-col items-center rounded-2xl bg-black/30 px-5 py-3 ring-1 ring-white/20">
                <span className="text-xs font-bold tracking-wider text-sky-200">累計次數</span>
                <span className="num text-5xl font-extrabold leading-none text-white">{scores.minor}</span>
              </div>
            </button>

            <button
              id="pm-major-btn"
              onClick={() => addMistake('major')}
              className="tactile flex w-full items-center justify-between rounded-2xl bg-gradient-to-r from-[#991b1b] to-hong px-6 text-left text-white"
            >
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="num text-6xl font-extrabold leading-none text-volt">-0.3</span>
                  <span className="text-3xl font-extrabold">大失誤</span>
                </div>
                <div className="mt-1.5 text-lg font-semibold text-rose-100/90">
                  漏做／做錯／失衡／未發聲
                </div>
              </div>
              <div className="flex flex-col items-center rounded-2xl bg-black/30 px-5 py-3 ring-1 ring-white/20">
                <span className="text-xs font-bold tracking-wider text-rose-200">累計次數</span>
                <span className="num text-5xl font-extrabold leading-none text-white">{scores.major}</span>
              </div>
            </button>
          </div>

          {/* 復原與清空本場 */}
          <div className="mt-3 grid shrink-0 grid-cols-[1fr_auto] gap-2.5">
            <button
              id="pm-undo"
              disabled={draft.mistakes.length === 0}
              onClick={undoMistake}
              className="tactile flex h-16 items-center justify-center gap-2.5 rounded-2xl bg-slate-100 px-4 text-ink"
            >
              <Undo2 size={24} strokeWidth={2.75} />
              <span className="text-2xl font-extrabold">復原扣分</span>
              <span className="rounded-lg bg-ink/10 px-2.5 py-0.5 text-sm font-bold text-slate-700">
                {lastMistake ? (lastMistake === 'minor' ? '上一步：-0.1 小失誤' : '上一步：-0.3 大失誤') : '尚無扣分'}
              </span>
            </button>
            <button
              id="pm-reset-all"
              onClick={() => setResetOpen(true)}
              className="tactile flex h-16 items-center gap-1.5 rounded-2xl bg-ink-600 px-4 text-base font-bold text-slate-200"
            >
              <RotateCcw size={18} /> 重置
            </button>
          </div>
        </section>

        {/* ===== 右半欄：表現性 6.0 分 + 同儕回饋快選 + 完成亮分 ===== */}
        <section className="panel flex min-h-0 flex-col justify-between rounded-2xl p-3.5 ring-1 ring-white/10">
          {/* 表現性標題與即時總分 */}
          <header className="flex shrink-0 items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles size={22} className="text-volt" />
              <div>
                <h2 className="text-xl font-extrabold text-white">表現性 Presentation</h2>
                <p className="text-xs font-semibold text-slate-400">演練後拖曳滑桿調整（每項 0.0～2.0，預設 1.5）</p>
              </div>
            </div>
            <div className="flex items-baseline gap-4">
              <div className="text-right">
                <span className="text-xs font-bold text-slate-400">表現性</span>
                <div className="num text-3xl font-extrabold leading-none text-white">
                  {fmt1(scores.presentationT)} <span className="text-base text-slate-400">/ 6.0</span>
                </div>
              </div>
              <div className="rounded-xl bg-volt/15 px-3.5 py-1.5 text-right ring-1 ring-volt/40">
                <span className="block text-[0.7rem] font-extrabold tracking-wider text-volt">目前總分</span>
                <span className="num text-4xl font-extrabold leading-none text-volt">{fmt1(scores.totalT)}</span>
              </div>
            </div>
          </header>

          {/* 三條加粗觸控滑桿 */}
          <div className="my-2 flex flex-col gap-2">
            {PRESENTATION_ITEMS.map(({ key, label }) => {
              const val = draft[key];
              const pct = `${(val / PRESENTATION_ITEM_MAX_T) * 100}%`;
              return (
                <div key={key} className="rounded-xl bg-ink-900/75 px-3.5 py-2 ring-1 ring-white/5">
                  <div className="flex items-center justify-between">
                    <label htmlFor={`slider-${key}`} className="text-lg font-extrabold text-slate-100">
                      {label}
                    </label>
                    <span className="num text-3xl font-extrabold leading-none text-volt">
                      {fmt1(val)} <span className="text-sm font-bold text-slate-500">/ 2.0</span>
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2.5">
                    <button
                      id={`pm-${key}-minus`}
                      onClick={() => {
                        setSlider(key, val - 1);
                        sfx.tap();
                      }}
                      disabled={val <= 0}
                      className="tactile grid h-10 w-11 shrink-0 place-items-center rounded-xl bg-ink-600 text-white"
                      aria-label={`${label} -0.1`}
                    >
                      <Minus size={18} />
                    </button>
                    <input
                      id={`slider-${key}`}
                      type="range"
                      min={0}
                      max={PRESENTATION_ITEM_MAX_T}
                      step={1}
                      value={val}
                      style={{ ['--fill' as string]: pct }}
                      onChange={(e) => setSlider(key, Number(e.target.value))}
                      className="range flex-1"
                    />
                    <button
                      id={`pm-${key}-plus`}
                      onClick={() => {
                        setSlider(key, val + 1);
                        sfx.tap();
                      }}
                      disabled={val >= PRESENTATION_ITEM_MAX_T}
                      className="tactile grid h-10 w-11 shrink-0 place-items-center rounded-xl bg-ink-600 text-white"
                      aria-label={`${label} +0.1`}
                    >
                      <Plus size={18} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 同儕回饋快選：單選 1 亮點 + 1 建議 */}
          <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-ink-900/65 p-2.5 ring-1 ring-white/5">
            <div>
              <div className="mb-1.5 flex items-center justify-between px-1 text-xs font-extrabold tracking-wider text-emerald-300">
                <span>👍 亮點肯定（單選 1）</span>
                {draft.highlight && <span className="text-emerald-200">{draft.highlight}</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {HIGHLIGHT_TAGS.map((tag) => {
                  const active = draft.highlight === tag;
                  return (
                    <button
                      key={tag}
                      id={`pm-hl-${tag}`}
                      onClick={() => {
                        setDraft((d) => ({ ...d, highlight: active ? null : tag }));
                        sfx.tap();
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-sm font-bold transition ${
                        active
                          ? 'bg-emerald-400 text-ink shadow'
                          : 'bg-ink-700 text-slate-300 hover:bg-ink-600'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between px-1 text-xs font-extrabold tracking-wider text-amber-300">
                <span>💡 改進建議（單選 1）</span>
                {draft.suggestion && <span className="text-amber-200">{draft.suggestion}</span>}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTION_TAGS.map((tag) => {
                  const active = draft.suggestion === tag;
                  return (
                    <button
                      key={tag}
                      id={`pm-sg-${tag}`}
                      onClick={() => {
                        setDraft((d) => ({ ...d, suggestion: active ? null : tag }));
                        sfx.tap();
                      }}
                      className={`rounded-lg px-2.5 py-1.5 text-sm font-bold transition ${
                        active
                          ? 'bg-amber-400 text-ink shadow'
                          : 'bg-ink-700 text-slate-300 hover:bg-ink-600'
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 完成並亮分按鈕 */}
          <button
            id="pm-finish-btn"
            onClick={handleFinish}
            className="tactile mt-2.5 flex h-16 w-full shrink-0 items-center justify-center gap-3 rounded-2xl bg-volt text-2xl font-extrabold text-ink"
          >
            <CheckCircle2 size={28} strokeWidth={2.6} />
            完成並亮分（{fmt1(scores.totalT)} 分）
          </button>
        </section>
      </div>

      {/* 重置確認 */}
      <ConfirmDialog
        open={resetOpen}
        title="重置本場品勢評分？"
        message="目前的失誤扣分、表現性分數、回饋標籤與計時將歸零（保留姓名與品勢項目）。"
        confirmLabel="確定重置"
        danger
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          setResetOpen(false);
          setDraft((d) =>
            newPoomsaeDraft({
              referee: d.referee,
              athlete: d.athlete,
              form: d.form,
              customForm: d.customForm,
            }),
          );
          clock.reset();
        }}
      />

      {/* 存檔前姓名檢查 */}
      <NameCheckDialog
        open={nameCheckOpen}
        fields={[
          { key: 'referee', label: '評分者（裁判）', value: draft.referee, accent: 'volt' },
          { key: 'athlete', label: '被評分者（選手）', value: draft.athlete, accent: 'blue' },
        ]}
        onChange={(k, v) => setDraft((d) => (k === 'referee' ? { ...d, referee: v } : { ...d, athlete: v }))}
        onCancel={() => setNameCheckOpen(false)}
        onSkip={() => commitSave(draft)}
        onSubmit={() => commitSave(draft)}
      />

      {/* 全螢幕亮分成績介面 */}
      {result && (
        <PoomsaeResultScreen
          record={result}
          actions={
            <>
              <button
                id="pm-result-history"
                onClick={onOpenHistory}
                className="tactile flex h-16 items-center gap-2 rounded-2xl bg-ink-600 px-6 text-xl font-bold text-white"
              >
                <HistoryIcon size={22} /> 查看歷史紀錄
              </button>
              <button
                id="pm-result-swap-next"
                onClick={() => resetForNext(true)}
                className="tactile flex h-16 items-center gap-2 rounded-2xl bg-chung px-6 text-xl font-extrabold text-white"
              >
                <ArrowLeftRight size={22} /> 互換角色・換對方演練
              </button>
              <button
                id="pm-result-next"
                onClick={() => resetForNext(false)}
                className="tactile flex h-16 flex-1 items-center justify-center gap-2 rounded-2xl bg-volt px-8 text-2xl font-extrabold text-ink"
              >
                評下一位 <ChevronRight size={26} />
              </button>
            </>
          }
        />
      )}
    </div>
  );
}
