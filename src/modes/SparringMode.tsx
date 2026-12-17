import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Flag,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Undo2,
  TriangleAlert,
  Trophy,
  ChevronRight,
  Gavel,
  History as HistoryIcon,
  Repeat,
} from 'lucide-react';
import type { Side, SideTally, SparringAction, SparringRecord, Technique } from '../types';
import { useClock, useLocalStorage, useWakeLock } from '../hooks';
import { useStore } from '../store';
import { sfx } from '../lib/audio';
import { clockLabel, uid } from '../lib/format';
import {
  GAMJEOM_LIMIT,
  ROUND_METHOD_LABEL,
  ROUND_PRESETS,
  SIDE_LABEL,
  TECH_POINTS,
  TECHNIQUES,
  applyAction,
  countWins,
  finishEarly,
  finishMatch,
  isLocked,
  markTimeUp,
  clearTimeUp,
  matchWinnerAfterPending,
  newDraft,
  refereePick,
  suggestWinner,
  tallyRound,
  undoAction,
  advanceRound,
  type SparringDraft,
} from '../lib/sparring';
import { NameField } from '../components/NameField';
import { NameCheckDialog } from '../components/NameCheckDialog';
import { ConfirmDialog, Modal } from '../components/Modal';
import { SparringResultScreen } from '../components/ResultScreens';

interface Flash {
  key: number;
  text: string;
  tone: 'score' | 'foul';
}

const SIDE_STYLE: Record<Side, { panel: string; btn: string; text: string; lamp: string; short: string }> = {
  blue: {
    panel: 'bg-gradient-to-b from-[#1f55e6] via-chung to-chung-deep',
    btn: 'bg-[#2a5ff0]',
    text: 'text-sky-200',
    lamp: 'bg-sky-300 shadow-[0_0_12px_rgba(125,211,252,0.9)]',
    short: '青',
  },
  red: {
    panel: 'bg-gradient-to-b from-[#ea3434] via-hong to-hong-deep',
    btn: 'bg-[#ec3d3d]',
    text: 'text-rose-200',
    lamp: 'bg-rose-300 shadow-[0_0_12px_rgba(253,164,175,0.9)]',
    short: '紅',
  },
};

const techLabel = (t: Technique) => TECHNIQUES.find((x) => x.id === t)!.label;

function describe(a: SparringAction | undefined) {
  if (!a) return '';
  return a.kind === 'score'
    ? `${SIDE_STYLE[a.side].short} +${TECH_POINTS[a.tech]} ${techLabel(a.tech)}`
    : `${SIDE_STYLE[a.side].short} 犯規扣分`;
}

interface Props {
  onOpenHistory: () => void;
}

export function SparringMode({ onOpenHistory }: Props) {
  const { settings, updateSettings, addRecord } = useStore();
  const gapRule = settings.gapRule;
  const [draft, setDraft] = useLocalStorage<SparringDraft>(
    'tkd.draft.sparring',
    () => newDraft(settings.defaultRoundSec),
    true,
  );
  const clock = useClock();
  useWakeLock('sparring', clock.running);

  const [flash, setFlash] = useState<Record<Side, Flash | null>>({ blue: null, red: null });
  const [result, setResult] = useState<SparringRecord | null>(null);
  const [nameCheck, setNameCheck] = useState<{ early: Side | null } | null>(null);
  const [endOpen, setEndOpen] = useState(false);
  const [abandonOpen, setAbandonOpen] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  const tally = useMemo(() => tallyRound(draft.actions), [draft.actions]);
  const wins = useMemo(() => countWins(draft.rounds), [draft.rounds]);
  const locked = isLocked(draft);
  const matchWinner = matchWinnerAfterPending(draft);

  const durationMs = draft.roundSec * 1000;
  const remaining = Math.max(0, durationMs - clock.elapsed);
  const secLeft = Math.ceil(remaining / 1000);

  const { running, pause: pauseClock } = clock;

  /* ---- 計時：最後 10 秒提示音、時間到 ---- */
  const lastSec = useRef(secLeft);
  useEffect(() => {
    if (!running) {
      lastSec.current = secLeft;
      return;
    }
    if (secLeft !== lastSec.current) {
      lastSec.current = secLeft;
      if (secLeft >= 1 && secLeft <= 10) sfx.tick(secLeft);
    }
    if (secLeft <= 0) {
      pauseClock();
      sfx.buzzer();
      setDraft((d) => markTimeUp(d, gapRule));
    }
  }, [secLeft, running, pauseClock, gapRule, setDraft]);

  // 回合判定出爐即暫停計時
  useEffect(() => {
    if (locked && running) pauseClock();
  }, [locked, running, pauseClock]);

  const pushFlash = (side: Side, text: string, tone: Flash['tone']) =>
    setFlash((f) => ({ ...f, [side]: { key: Date.now() + Math.random(), text, tone } }));

  const act = (a: SparringAction) => {
    if (locked) return;
    const next = applyAction(draft, a, gapRule);
    setDraft(next);
    if (a.kind === 'score') {
      pushFlash(a.side, `+${TECH_POINTS[a.tech]}`, 'score');
    } else {
      pushFlash(a.side, '扣分', 'foul');
      pushFlash(a.side === 'blue' ? 'red' : 'blue', '+1', 'score');
    }
    if (next.pending || next.needsReferee) {
      clock.pause();
      sfx.decision();
    } else if (a.kind === 'score') sfx.score(TECH_POINTS[a.tech]);
    else sfx.penalty();
  };

  const undo = () => {
    if (draft.actions.length === 0) return;
    setDraft(undoAction(draft, gapRule));
    sfx.undo();
  };

  const resetClock = () => {
    clock.reset();
    setDraft((d) => clearTimeUp(d, gapRule));
  };

  const setDuration = (sec: number) => {
    if (clock.running) return;
    setDraft((d) => clearTimeUp({ ...d, roundSec: sec }, gapRule));
    updateSettings({ defaultRoundSec: sec });
    clock.reset();
  };

  const nextRound = () => {
    setDraft(advanceRound(draft));
    clock.reset();
    sfx.tap();
  };

  /* ---- 存檔與成績 ---- */
  const missingNames = !draft.referee.trim() || !draft.blueName.trim() || !draft.redName.trim();

  const save = useCallback(
    (early: Side | null, d: SparringDraft) => {
      const base = early ? finishEarly(d, early) : finishMatch(d);
      const rec: SparringRecord = {
        id: uid(),
        type: 'sparring',
        createdAt: Date.now(),
        referee: d.referee.trim() || '未填',
        blueName: d.blueName.trim() || '未填',
        redName: d.redName.trim() || '未填',
        roundSeconds: d.roundSec,
        ...base,
      };
      addRecord(rec);
      setResult(rec);
      setNameCheck(null);
      setCountdown(null);
      clock.reset();
      sfx.fanfare();
    },
    [addRecord, clock],
  );

  const finalize = useCallback(
    (early: Side | null) => {
      setCountdown(null);
      if (missingNames) setNameCheck({ early });
      else save(early, draft);
    },
    [missingNames, save, draft],
  );

  // 比賽分出勝負：3 秒後自動存檔亮分（期間可復原誤按）
  useEffect(() => {
    if (!matchWinner || nameCheck || result) {
      setCountdown(null);
      return;
    }
    setCountdown(3);
    let n = 3;
    const id = window.setInterval(() => {
      n -= 1;
      if (n <= 0) {
        window.clearInterval(id);
        setCountdown(0);
      } else setCountdown(n);
    }, 1000);
    return () => window.clearInterval(id);
  }, [matchWinner, nameCheck, result]);

  useEffect(() => {
    if (countdown === 0) finalize(null);
  }, [countdown, finalize]);

  const nextMatch = () => {
    setDraft((d) =>
      newDraft(d.roundSec, {
        keepReferee: d.keepReferee,
        swapped: d.swapped,
        referee: d.keepReferee ? d.referee : '',
      }),
    );
    clock.reset();
    setResult(null);
  };

  const rematchSwap = () => {
    setDraft((d) =>
      newDraft(d.roundSec, {
        keepReferee: d.keepReferee,
        swapped: d.swapped,
        referee: d.keepReferee ? d.referee : '',
        blueName: d.redName,
        redName: d.blueName,
      }),
    );
    clock.reset();
    setResult(null);
  };

  const left: Side = draft.swapped ? 'red' : 'blue';
  const right: Side = draft.swapped ? 'blue' : 'red';
  const nameOf = (s: Side) => (s === 'blue' ? draft.blueName : draft.redName);
  const setName = (s: Side, v: string) =>
    setDraft((d) => (s === 'blue' ? { ...d, blueName: v } : { ...d, redName: v }));

  const lastAction = draft.actions[draft.actions.length - 1];
  const lowTime = remaining <= 10_000 && remaining > 0;
  const timeIsUp = remaining <= 0 || draft.timeUp;

  return (
    <div className="flex h-full flex-col">
      {/* ---------- 人物欄位 ---------- */}
      <div className="relative z-20 flex shrink-0 items-center gap-2.5 px-3 py-2">
        <NameField
          id="sp-referee"
          label="評分者（裁判）"
          accent="volt"
          value={draft.referee}
          onChange={(v) => setDraft((d) => ({ ...d, referee: v }))}
          className="w-[14.5rem] shrink-0"
        />
        <button
          id="sp-keep-referee"
          role="switch"
          aria-checked={draft.keepReferee}
          onClick={() => setDraft((d) => ({ ...d, keepReferee: !d.keepReferee }))}
          className="flex h-[3.25rem] shrink-0 items-center gap-2 rounded-xl bg-ink-800 px-2.5 text-left ring-1 ring-white/5"
        >
          <span className={`relative h-6 w-10 rounded-full transition ${draft.keepReferee ? 'bg-volt' : 'bg-ink-600'}`}>
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${draft.keepReferee ? 'left-[1.15rem]' : 'left-0.5'}`}
            />
          </span>
          <span className="text-[0.8rem] font-semibold leading-tight text-slate-300">
            下一場
            <br />
            保留裁判
          </span>
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <NameField
            id={`sp-name-${left}`}
            label={`${SIDE_LABEL[left]}選手`}
            accent={left}
            value={nameOf(left)}
            onChange={(v) => setName(left, v)}
            className="flex-1"
          />
          <button
            id="sp-swap-sides"
            onClick={() => {
              setDraft((d) => ({ ...d, swapped: !d.swapped }));
              sfx.tap();
            }}
            className="tactile flex h-[3.25rem] shrink-0 flex-col items-center justify-center rounded-xl bg-ink-600 px-3 text-slate-100"
            aria-label="青紅左右換邊"
          >
            <ArrowLeftRight size={20} />
            <span className="text-[0.7rem] font-bold">換邊</span>
          </button>
          <NameField
            id={`sp-name-${right}`}
            label={`${SIDE_LABEL[right]}選手`}
            accent={right}
            value={nameOf(right)}
            onChange={(v) => setName(right, v)}
            align="right"
            className="flex-1"
          />
        </div>
      </div>

      {/* ---------- 計分主區 ---------- */}
      <div className="relative grid min-h-0 flex-1 grid-cols-[1fr_15rem_1fr] gap-3 px-3 pb-3">
        <SidePanel
          side={left}
          position="left"
          name={nameOf(left)}
          tally={tally[left]}
          wins={wins[left]}
          flash={flash[left]}
          disabled={locked}
          onAct={act}
        />

        {/* 中央：回合、計時、復原 */}
        <div className="panel flex min-h-0 flex-col items-stretch rounded-2xl p-3">
          <div className="flex justify-center gap-1.5">
            {[1, 2, 3].map((r) => {
              const done = draft.rounds.find((x) => x.round === r);
              const cur = r === draft.round;
              return (
                <span
                  key={r}
                  className={`num grid h-9 w-14 place-items-center rounded-lg text-xl font-bold ${
                    done
                      ? done.winner === 'blue'
                        ? 'bg-chung text-white'
                        : 'bg-hong text-white'
                      : cur
                        ? 'bg-white text-ink'
                        : 'bg-ink-900 text-slate-600'
                  }`}
                >
                  R{r}
                </span>
              );
            })}
          </div>

          <div className="mt-3 flex flex-col items-center">
            <div
              className={`num text-[5.6rem] font-extrabold leading-none tracking-tight ${
                timeIsUp ? 'text-hong-light' : lowTime ? 'text-orange-400' : 'text-volt'
              } ${timeIsUp && !locked ? 'animate-blink' : ''}`}
              aria-live="off"
            >
              {clockLabel(remaining, true)}
            </div>
            <div className="mt-1 h-5 text-sm font-bold tracking-widest text-slate-400">
              {timeIsUp ? '時間到' : clock.running ? '計時中' : clock.elapsed > 0 ? '暫停中' : `第 ${draft.round} 回合`}
            </div>
          </div>

          <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
            <button
              id="sp-start-pause"
              disabled={locked || remaining <= 0}
              onClick={() => {
                if (clock.running) clock.pause();
                else clock.start();
                sfx.tap();
              }}
              className={`tactile flex h-16 items-center justify-center gap-2 rounded-xl text-2xl font-extrabold ${
                clock.running ? 'bg-slate-200 text-ink' : 'bg-volt text-ink'
              }`}
            >
              {clock.running ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
              {clock.running ? '暫停' : clock.elapsed > 0 ? '繼續' : '開始'}
            </button>
            <button
              id="sp-reset-clock"
              onClick={resetClock}
              disabled={clock.running}
              className="tactile grid h-16 w-14 place-items-center rounded-xl bg-ink-600 text-slate-200"
              aria-label="重置計時"
            >
              <RotateCcw size={24} />
            </button>
          </div>

          <div className="seg mt-2 w-full" role="group" aria-label="每回合秒數">
            {ROUND_PRESETS.map((s) => (
              <button
                key={s}
                id={`sp-dur-${s}`}
                aria-pressed={draft.roundSec === s}
                disabled={clock.running}
                onClick={() => setDuration(s)}
                className="num flex-1 whitespace-nowrap !px-2 !text-base"
              >
                {s}秒
              </button>
            ))}
          </div>
          <div className="mt-1.5 text-center text-xs font-semibold text-slate-500">
            15分差提前結束：{gapRule ? '開' : '關'}・5 次扣分判負
          </div>

          <div className="flex-1" />

          <button
            id="sp-end-match"
            onClick={() => setEndOpen(true)}
            className="mb-2 flex h-11 items-center justify-center gap-2 rounded-xl text-base font-bold text-slate-300 ring-1 ring-white/10 active:bg-white/5"
          >
            <Flag size={18} /> 結束比賽
          </button>
          <button
            id="sp-undo"
            onClick={undo}
            disabled={draft.actions.length === 0}
            className="tactile flex h-[5.5rem] flex-col items-center justify-center rounded-2xl bg-slate-100 text-ink"
          >
            <span className="flex items-center gap-2 text-2xl font-extrabold">
              <Undo2 size={26} strokeWidth={2.75} /> 復原上一步
            </span>
            <span className="mt-0.5 h-5 truncate text-sm font-semibold text-slate-500">
              {lastAction ? describe(lastAction) : '尚無紀錄'}
            </span>
          </button>
        </div>

        <SidePanel
          side={right}
          position="right"
          name={nameOf(right)}
          tally={tally[right]}
          wins={wins[right]}
          flash={flash[right]}
          disabled={locked}
          onAct={act}
        />

        {/* 回合判定橫幅 */}
        {locked && (
          <div className="scrim absolute inset-0 z-10 mx-3 mb-3 flex items-center justify-center rounded-2xl">
            <div className="panel animate-rise w-[min(40rem,92%)] rounded-3xl p-6 text-center ring-1 ring-white/10">
              {draft.needsReferee ? (
                <>
                  <Gavel className="mx-auto text-volt" size={44} />
                  <h2 className="mt-2 text-3xl font-extrabold text-white">時間到・同分且技術分相同</h2>
                  <p className="mt-1 text-lg text-slate-400">請裁判判定第 {draft.round} 回合優勢勝方</p>
                  <div className="mt-5 grid grid-cols-2 gap-4">
                    {(['blue', 'red'] as Side[]).map((s) => (
                      <button
                        key={s}
                        id={`sp-ref-pick-${s}`}
                        onClick={() => {
                          setDraft(refereePick(draft, s));
                          sfx.decision();
                        }}
                        className={`tactile h-20 rounded-2xl text-2xl font-extrabold text-white ${s === 'blue' ? 'bg-chung' : 'bg-hong'}`}
                      >
                        {SIDE_LABEL[s]} {nameOf(s) && `・${nameOf(s)}`}
                      </button>
                    ))}
                  </div>
                </>
              ) : draft.pending ? (
                <>
                  {matchWinner ? (
                    <Trophy className="mx-auto text-volt" size={48} />
                  ) : (
                    <span className="num inline-block rounded-lg bg-white/10 px-3 py-1 text-lg font-bold text-slate-300">
                      R{draft.round} 結束
                    </span>
                  )}
                  <h2 className="mt-2 text-4xl font-extrabold text-white">
                    {matchWinner ? '比賽結束！' : ''}
                    <span className={draft.pending.winner === 'blue' ? 'text-sky-300' : 'text-rose-300'}>
                      {SIDE_LABEL[draft.pending.winner]}
                      {nameOf(draft.pending.winner) && ` ${nameOf(draft.pending.winner)}`}
                    </span>
                    {matchWinner ? ' 勝出' : ' 勝本回合'}
                  </h2>
                  <p className="mt-2 text-xl font-semibold text-slate-300">
                    <span className="num text-3xl font-extrabold text-sky-300">{tally.blue.score}</span>
                    <span className="mx-3 text-slate-500">:</span>
                    <span className="num text-3xl font-extrabold text-rose-300">{tally.red.score}</span>
                    <span className="ml-4 rounded-md bg-volt/15 px-2 py-0.5 text-lg text-volt">
                      {ROUND_METHOD_LABEL[draft.pending.method]}
                    </span>
                  </p>
                  {draft.pending.note && <p className="mt-1 text-base text-slate-400">{draft.pending.note}</p>}
                  <div className="mt-6 grid grid-cols-[auto_1fr] gap-3">
                    <button
                      id="sp-banner-undo"
                      onClick={undo}
                      disabled={draft.actions.length === 0}
                      className="tactile flex h-16 items-center gap-2 rounded-2xl bg-ink-600 px-5 text-lg font-bold text-slate-100"
                    >
                      <Undo2 size={22} /> 復原（誤按）
                    </button>
                    {matchWinner ? (
                      <button
                        id="sp-finish-now"
                        onClick={() => finalize(null)}
                        className="tactile flex h-16 items-center justify-center gap-2 rounded-2xl bg-volt text-2xl font-extrabold text-ink"
                      >
                        立即亮分{countdown ? `（${countdown}）` : ''}
                        <ChevronRight size={26} />
                      </button>
                    ) : (
                      <button
                        id="sp-next-round"
                        onClick={nextRound}
                        className="tactile flex h-16 items-center justify-center gap-2 rounded-2xl bg-volt text-2xl font-extrabold text-ink"
                      >
                        進入第 {draft.round + 1} 回合 <ChevronRight size={26} />
                      </button>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* ---------- 手動結束比賽 ---------- */}
      <Modal open={endOpen} onClose={() => setEndOpen(false)} title="結束比賽" icon={<Flag size={22} />} size="md">
        <EndMatchBody
          draft={draft}
          wins={wins}
          tally={tally}
          onPick={(s) => {
            setEndOpen(false);
            clock.pause();
            finalize(s);
          }}
          onAbandon={() => {
            setEndOpen(false);
            setAbandonOpen(true);
          }}
        />
      </Modal>

      <ConfirmDialog
        open={abandonOpen}
        title="放棄本場？"
        message="目前的回合與分數將全部清除，且不會存入歷史紀錄。"
        confirmLabel="放棄並重來"
        danger
        onCancel={() => setAbandonOpen(false)}
        onConfirm={() => {
          setAbandonOpen(false);
          setDraft((d) => newDraft(d.roundSec, { referee: d.referee, blueName: d.blueName, redName: d.redName, keepReferee: d.keepReferee, swapped: d.swapped }));
          clock.reset();
        }}
      />

      <NameCheckDialog
        open={!!nameCheck}
        fields={[
          { key: 'referee', label: '評分者（裁判）', value: draft.referee, accent: 'volt' },
          { key: 'blue', label: '青方選手', value: draft.blueName, accent: 'blue' },
          { key: 'red', label: '紅方選手', value: draft.redName, accent: 'red' },
        ]}
        onChange={(k, v) =>
          setDraft((d) => (k === 'referee' ? { ...d, referee: v } : k === 'blue' ? { ...d, blueName: v } : { ...d, redName: v }))
        }
        onCancel={() => setNameCheck(null)}
        onSkip={() => nameCheck && save(nameCheck.early, draft)}
        onSubmit={() => nameCheck && save(nameCheck.early, draft)}
      />

      {result && (
        <SparringResultScreen
          record={result}
          actions={
            <>
              <button id="sp-result-history" onClick={onOpenHistory} className="tactile flex h-16 items-center gap-2 rounded-2xl bg-ink-600 px-6 text-xl font-bold text-white">
                <HistoryIcon size={22} /> 查看歷史紀錄
              </button>
              <button id="sp-result-rematch" onClick={rematchSwap} className="tactile flex h-16 items-center gap-2 rounded-2xl bg-ink-600 px-6 text-xl font-bold text-white">
                <Repeat size={22} /> 同組再戰（青紅互換）
              </button>
              <button id="sp-result-next" onClick={nextMatch} className="tactile flex h-16 flex-1 items-center justify-center gap-2 rounded-2xl bg-volt px-8 text-2xl font-extrabold text-ink">
                下一場 <ChevronRight size={26} />
              </button>
            </>
          }
        />
      )}
    </div>
  );
}

/* ============ 單側操作區 ============ */

interface SidePanelProps {
  side: Side;
  position: 'left' | 'right';
  name: string;
  tally: SideTally;
  wins: number;
  flash: Flash | null;
  disabled: boolean;
  onAct: (a: SparringAction) => void;
}

// 外側（靠近大拇指）放基本技術，內側放轉身技術；上排頭部、中排軀幹、下排正拳＋犯規
const LAYOUT: (Technique | 'foul')[][] = [
  ['head', 'spinHead'],
  ['trunk', 'spinTrunk'],
  ['punch', 'foul'],
];

function SidePanel({ side, position, name, tally, wins, flash, disabled, onAct }: SidePanelProps) {
  const st = SIDE_STYLE[side];
  const gj = tally.gamjeom;
  const gjLevel = gj >= GAMJEOM_LIMIT ? 'max' : gj >= GAMJEOM_LIMIT - 1 ? 'warn' : 'ok';
  const mirrored = position === 'right';

  return (
    <section className={`relative flex min-h-0 flex-col overflow-hidden rounded-2xl ${st.panel} shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_18px_40px_-20px_rgba(0,0,0,0.9)]`}>
      {flash && (
        <div
          key={`f-${flash.key}`}
          className={`animate-flash pointer-events-none absolute inset-0 z-10 ${flash.tone === 'foul' ? 'bg-volt' : 'bg-white'}`}
        />
      )}

      {/* 名稱與勝回合燈 */}
      <header className={`flex h-12 shrink-0 items-center gap-3 bg-black/20 px-4 ${mirrored ? 'flex-row-reverse' : ''}`}>
        <span className="text-sm font-extrabold tracking-[0.2em] text-white/70">{side === 'blue' ? 'CHUNG 青' : 'HONG 紅'}</span>
        <span className={`min-w-0 flex-1 truncate text-2xl font-extrabold text-white ${mirrored ? 'text-right' : ''}`}>
          {name || <span className="text-white/40">{SIDE_LABEL[side]}選手</span>}
        </span>
        <span className="flex gap-1.5" aria-label={`已勝 ${wins} 回合`}>
          {[0, 1].map((i) => (
            <span key={i} className={`h-4 w-4 rounded-full ring-2 ring-white/50 ${i < wins ? st.lamp : 'bg-black/30'}`} />
          ))}
        </span>
      </header>

      {/* 分數與扣分 */}
      <div className={`relative flex min-h-0 flex-1 items-center px-4 ${mirrored ? 'flex-row-reverse' : ''}`}>
        <div className="relative flex flex-1 justify-center">
          <span key={`s-${tally.score}`} className="num animate-bump text-[9.5rem] font-extrabold leading-none text-white drop-shadow-[0_6px_0_rgba(0,0,0,0.25)]">
            {tally.score}
          </span>
          {flash && (
            <span
              key={`p-${flash.key}`}
              className={`animate-pop num pointer-events-none absolute left-1/2 top-0 rounded-xl px-3 py-0.5 text-4xl font-extrabold ${
                flash.tone === 'foul' ? 'bg-volt text-ink' : 'bg-white text-ink'
              }`}
            >
              {flash.text}
            </span>
          )}
        </div>
        <div
          className={`flex w-[5.5rem] flex-col items-center rounded-xl py-2 transition ${
            gjLevel === 'max' ? 'bg-volt text-ink' : gjLevel === 'warn' ? 'bg-orange-500/90 text-white' : 'bg-black/25 text-white'
          }`}
        >
          <span className="text-xs font-bold tracking-wider opacity-80">扣分</span>
          <span className="num text-5xl font-extrabold leading-none">{gj}</span>
          <span className="mt-1.5 flex gap-1">
            {Array.from({ length: GAMJEOM_LIMIT }).map((_, i) => (
              <span key={i} className={`h-2 w-2 rounded-full ${i < gj ? (gjLevel === 'ok' ? 'bg-volt' : 'bg-current') : 'bg-white/25'}`} />
            ))}
          </span>
        </div>
      </div>

      {/* 大面積觸控按鈕 */}
      <div className="grid shrink-0 basis-[56%] grid-rows-3 gap-2 p-2.5">
        {LAYOUT.map((row, ri) => (
          <div key={ri} className={`grid grid-cols-2 gap-2 ${mirrored ? '[direction:rtl]' : ''}`}>
            {row.map((k) =>
              k === 'foul' ? (
                <button
                  key={k}
                  id={`${side}-foul`}
                  disabled={disabled}
                  onClick={() => onAct({ kind: 'foul', side })}
                  className="tactile flex flex-col items-center justify-center rounded-xl bg-volt text-ink [direction:ltr]"
                >
                  <span className="flex items-center gap-1.5 text-2xl font-extrabold">
                    <TriangleAlert size={24} strokeWidth={2.75} /> 犯規扣分
                  </span>
                  <span className="text-xs font-bold opacity-70">對手 +1 分</span>
                </button>
              ) : (
                <TechButton key={k} side={side} tech={k} disabled={disabled} onAct={onAct} />
              ),
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function TechButton({ side, tech, disabled, onAct }: { side: Side; tech: Technique; disabled: boolean; onAct: (a: SparringAction) => void }) {
  const t = TECHNIQUES.find((x) => x.id === tech)!;
  const spin = tech === 'spinHead' || tech === 'spinTrunk';
  return (
    <button
      id={`${side}-${tech}`}
      disabled={disabled}
      onClick={() => onAct({ kind: 'score', side, tech })}
      className={`tactile flex items-center justify-center gap-2.5 rounded-xl text-white [direction:ltr] ${
        spin ? 'bg-black/30 ring-1 ring-white/15' : SIDE_STYLE[side].btn
      }`}
    >
      <span className="num text-5xl font-extrabold leading-none">+{t.points}</span>
      <span className="flex flex-col items-start leading-tight">
        {spin && <RotateCw size={16} className="opacity-80" />}
        <span className="text-lg font-bold">{t.label}</span>
      </span>
    </button>
  );
}

/* ============ 結束比賽對話框 ============ */

function EndMatchBody({
  draft,
  wins,
  tally,
  onPick,
  onAbandon,
}: {
  draft: SparringDraft;
  wins: { blue: number; red: number };
  tally: { blue: SideTally; red: SideTally };
  onPick: (s: Side) => void;
  onAbandon: () => void;
}) {
  const suggested = draft.pending?.winner ?? suggestWinner(draft);
  return (
    <div className="space-y-5 px-5 py-5">
      <div className="grid grid-cols-2 gap-3 text-center">
        {(['blue', 'red'] as Side[]).map((s) => (
          <div key={s} className={`rounded-xl p-3 ${s === 'blue' ? 'bg-chung/25' : 'bg-hong/25'}`}>
            <div className="text-sm font-bold text-slate-300">{SIDE_LABEL[s]}・{(s === 'blue' ? draft.blueName : draft.redName) || '未填'}</div>
            <div className="num mt-1 text-3xl font-extrabold text-white">
              勝 {wins[s]} 回合
            </div>
            <div className="text-sm text-slate-300">本回合 {tally[s].score} 分・扣分 {tally[s].gamjeom}</div>
          </div>
        ))}
      </div>
      <p className="text-base text-slate-400">請選擇最終勝方（將以「裁判判定」存檔）：</p>
      <div className="grid grid-cols-2 gap-3">
        {(['blue', 'red'] as Side[]).map((s) => (
          <button
            key={s}
            id={`sp-end-pick-${s}`}
            onClick={() => onPick(s)}
            className={`tactile relative h-20 rounded-2xl text-2xl font-extrabold text-white ${s === 'blue' ? 'bg-chung' : 'bg-hong'}`}
          >
            {SIDE_LABEL[s]}勝
            {suggested === s && (
              <span className="absolute right-2 top-2 rounded-md bg-volt px-1.5 py-0.5 text-xs font-bold text-ink">建議</span>
            )}
          </button>
        ))}
      </div>
      <button id="sp-abandon" onClick={onAbandon} className="w-full py-2 text-center text-base font-semibold text-slate-400 underline-offset-4 hover:underline">
        放棄本場（不存檔，重新開始）
      </button>
    </div>
  );
}
