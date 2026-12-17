import type {
  MatchMethod,
  RoundDecision,
  RoundMethod,
  RoundResult,
  Side,
  SideTally,
  SparringAction,
  Technique,
} from '../types';

export const GAP_POINTS = 15;
export const GAMJEOM_LIMIT = 5;
export const ROUNDS_TO_WIN = 2;
export const MAX_ROUNDS = 3;
export const ROUND_PRESETS = [60, 90, 120] as const;

export const TECHNIQUES: { id: Technique; points: number; label: string }[] = [
  { id: 'punch', points: 1, label: '正拳' },
  { id: 'trunk', points: 2, label: '軀幹' },
  { id: 'head', points: 3, label: '頭部' },
  { id: 'spinTrunk', points: 4, label: '轉身軀幹' },
  { id: 'spinHead', points: 6, label: '轉身頭部' },
];

export const TECH_POINTS: Record<Technique, number> = {
  punch: 1,
  trunk: 2,
  head: 3,
  spinTrunk: 4,
  spinHead: 6,
};

export const ROUND_METHOD_LABEL: Record<RoundMethod, string> = {
  points: '分數勝',
  gap: '15分差勝',
  penalty: '犯規勝',
  tiebreak: '同分判定',
  referee: '裁判判定',
};

export const MATCH_METHOD_LABEL: Record<MatchMethod, string> = {
  rounds: '回合勝',
  gap: '15分差勝',
  penalty: '犯規勝',
  referee: '裁判判定',
};

export const other = (s: Side): Side => (s === 'blue' ? 'red' : 'blue');
export const SIDE_LABEL: Record<Side, string> = { blue: '青方', red: '紅方' };

export const emptyTally = (): SideTally => ({
  score: 0,
  gamjeom: 0,
  punch: 0,
  trunk: 0,
  head: 0,
  spinTrunk: 0,
  spinHead: 0,
  foulPoints: 0,
});

export function tallyRound(actions: SparringAction[]): { blue: SideTally; red: SideTally } {
  const t = { blue: emptyTally(), red: emptyTally() };
  for (const a of actions) {
    if (a.kind === 'score') {
      t[a.side][a.tech] += 1;
      t[a.side].score += TECH_POINTS[a.tech];
    } else {
      t[a.side].gamjeom += 1;
      const opp = t[other(a.side)];
      opp.foulPoints += 1;
      opp.score += 1;
    }
  }
  return t;
}

/** 計分中即時判定：5 次扣分 → 犯規勝；分差 ≥ 15 → 分差勝 */
export function liveDecision(
  actions: SparringAction[],
  gapRule: boolean,
): RoundDecision | null {
  const { blue, red } = tallyRound(actions);
  if (blue.gamjeom >= GAMJEOM_LIMIT) return { winner: 'red', method: 'penalty' };
  if (red.gamjeom >= GAMJEOM_LIMIT) return { winner: 'blue', method: 'penalty' };
  if (gapRule && Math.abs(blue.score - red.score) >= GAP_POINTS) {
    return { winner: blue.score > red.score ? 'blue' : 'red', method: 'gap' };
  }
  return null;
}

const spinPts = (t: SideTally) => t.spinTrunk * 4 + t.spinHead * 6;

/**
 * 時間到的判定。同分時依序比較：
 * 1) 轉身技術得分 2) 頭部得分 3) 軀幹得分 4) 正拳得分 5) 扣分較少
 * 全部相同回傳 null（需裁判判定優勢）。
 */
export function timeUpDecision(actions: SparringAction[]): RoundDecision | null {
  const { blue, red } = tallyRound(actions);
  if (blue.score !== red.score) {
    return { winner: blue.score > red.score ? 'blue' : 'red', method: 'points' };
  }
  const steps: [string, (t: SideTally) => number][] = [
    ['轉身技術得分較多', spinPts],
    ['頭部得分較多', (t) => t.head * 3],
    ['軀幹得分較多', (t) => t.trunk * 2],
    ['正拳得分較多', (t) => t.punch],
    ['扣分較少', (t) => -t.gamjeom],
  ];
  for (const [note, fn] of steps) {
    const b = fn(blue);
    const r = fn(red);
    if (b !== r) return { winner: b > r ? 'blue' : 'red', method: 'tiebreak', note };
  }
  return null;
}

/* ---------------- 比賽狀態（純函式，方便測試與復原） ---------------- */

export interface SparringDraft {
  referee: string;
  blueName: string;
  redName: string;
  keepReferee: boolean;
  swapped: boolean;
  roundSec: number;
  round: number;
  actions: SparringAction[];
  rounds: RoundResult[];
  timeUp: boolean;
  pending: RoundDecision | null;
  needsReferee: boolean; // 時間到全同分，等待裁判判定
}

export const newDraft = (roundSec: number, keep?: Partial<SparringDraft>): SparringDraft => ({
  referee: '',
  blueName: '',
  redName: '',
  keepReferee: true,
  swapped: false,
  round: 1,
  actions: [],
  rounds: [],
  timeUp: false,
  pending: null,
  needsReferee: false,
  ...keep,
  roundSec,
});

export const isLocked = (d: SparringDraft) => !!d.pending || d.needsReferee;

function evaluate(d: SparringDraft, gapRule: boolean): SparringDraft {
  const live = liveDecision(d.actions, gapRule);
  if (live) return { ...d, pending: live, needsReferee: false };
  if (d.timeUp) {
    const tu = timeUpDecision(d.actions);
    return { ...d, pending: tu, needsReferee: !tu };
  }
  return { ...d, pending: null, needsReferee: false };
}

export function applyAction(d: SparringDraft, a: SparringAction, gapRule: boolean): SparringDraft {
  if (isLocked(d)) return d;
  return evaluate({ ...d, actions: [...d.actions, a] }, gapRule);
}

export function undoAction(d: SparringDraft, gapRule: boolean): SparringDraft {
  if (d.actions.length === 0) return d;
  return evaluate({ ...d, actions: d.actions.slice(0, -1) }, gapRule);
}

export function markTimeUp(d: SparringDraft, gapRule: boolean): SparringDraft {
  if (d.pending) return d;
  return evaluate({ ...d, timeUp: true }, gapRule);
}

/** 時間未到但想讓裁判重新計時（例如誤觸時間到後重置計時器） */
export function clearTimeUp(d: SparringDraft, gapRule: boolean): SparringDraft {
  if (!d.timeUp) return d;
  return evaluate({ ...d, timeUp: false }, gapRule);
}

export function refereePick(d: SparringDraft, winner: Side): SparringDraft {
  return { ...d, pending: { winner, method: 'referee', note: '同分，裁判判定優勢' }, needsReferee: false };
}

export function currentRoundResult(d: SparringDraft): RoundResult {
  const t = tallyRound(d.actions);
  return {
    round: d.round,
    blue: t.blue,
    red: t.red,
    winner: d.pending?.winner ?? null,
    method: d.pending?.method ?? null,
    note: d.pending?.note,
  };
}

export function countWins(rounds: RoundResult[]) {
  return {
    blue: rounds.filter((r) => r.winner === 'blue').length,
    red: rounds.filter((r) => r.winner === 'red').length,
  };
}

/** 若確認目前回合結果後比賽即分出勝負，回傳勝方 */
export function matchWinnerAfterPending(d: SparringDraft): Side | null {
  if (!d.pending) return null;
  const w = countWins([...d.rounds, currentRoundResult(d)]);
  if (w.blue >= ROUNDS_TO_WIN) return 'blue';
  if (w.red >= ROUNDS_TO_WIN) return 'red';
  return null;
}

export function advanceRound(d: SparringDraft): SparringDraft {
  if (!d.pending) return d;
  return {
    ...d,
    rounds: [...d.rounds, currentRoundResult(d)],
    round: Math.min(d.round + 1, MAX_ROUNDS),
    actions: [],
    timeUp: false,
    pending: null,
    needsReferee: false,
  };
}

const methodFromRound = (m: RoundMethod | null): MatchMethod =>
  m === 'gap' ? 'gap' : m === 'penalty' ? 'penalty' : m === 'referee' ? 'referee' : 'rounds';

/** 自然結束（某方先贏 2 回合）時組成比賽結果 */
export function finishMatch(d: SparringDraft) {
  const decided = currentRoundResult(d);
  const rounds = [...d.rounds, decided];
  const roundsWon = countWins(rounds);
  const winner: Side = roundsWon.blue > roundsWon.red ? 'blue' : 'red';
  return {
    winner,
    method: methodFromRound(decided.method),
    roundsWon,
    rounds,
    endedEarly: false,
  };
}

/** 手動提前結束：已完成回合＋（若有進行中的分數）未完成回合 */
export function finishEarly(d: SparringDraft, winner: Side) {
  const rounds = [...d.rounds];
  const cur = currentRoundResult(d);
  if (d.pending) rounds.push(cur);
  else if (d.actions.length > 0) rounds.push({ ...cur, winner: null, method: null, note: '未完成' });
  return {
    winner,
    method: 'referee' as MatchMethod,
    roundsWon: countWins(rounds),
    rounds,
    endedEarly: true,
  };
}

/** 手動結束時的建議勝方：回合數 → 目前回合分數 */
export function suggestWinner(d: SparringDraft): Side | null {
  const w = countWins(d.rounds);
  if (w.blue !== w.red) return w.blue > w.red ? 'blue' : 'red';
  const t = tallyRound(d.actions);
  if (t.blue.score !== t.red.score) return t.blue.score > t.red.score ? 'blue' : 'red';
  return null;
}
