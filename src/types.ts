export type Mode = 'sparring' | 'poomsae';
export type Side = 'blue' | 'red';

/* ---------------- 對打 ---------------- */
export type Technique = 'punch' | 'trunk' | 'head' | 'spinTrunk' | 'spinHead';

export type SparringAction =
  | { kind: 'score'; side: Side; tech: Technique }
  | { kind: 'foul'; side: Side };

/** 回合勝出方式 */
export type RoundMethod = 'points' | 'gap' | 'penalty' | 'tiebreak' | 'referee';
/** 比賽勝出方式 */
export type MatchMethod = 'rounds' | 'gap' | 'penalty' | 'referee';

export interface SideTally {
  score: number;
  gamjeom: number; // 本方被判的扣分次數
  punch: number;
  trunk: number;
  head: number;
  spinTrunk: number;
  spinHead: number;
  foulPoints: number; // 對手犯規送給本方的分數
}

export interface RoundDecision {
  winner: Side;
  method: RoundMethod;
  note?: string;
}

export interface RoundResult {
  round: number;
  blue: SideTally;
  red: SideTally;
  winner: Side | null; // null = 提前結束時未完成的回合
  method: RoundMethod | null;
  note?: string;
}

export interface SparringRecord {
  id: string;
  type: 'sparring';
  createdAt: number;
  referee: string;
  blueName: string;
  redName: string;
  winner: Side;
  method: MatchMethod;
  roundsWon: { blue: number; red: number };
  rounds: RoundResult[];
  roundSeconds: number;
  endedEarly: boolean;
}

/* ---------------- 品勢 ---------------- */
export type Mistake = 'minor' | 'major';

export interface PoomsaeRecord {
  id: string;
  type: 'poomsae';
  createdAt: number;
  referee: string;
  athlete: string;
  form: string;
  minor: number;
  major: number;
  /** 以下分數皆以「0.1 分」為單位的整數，避免浮點誤差 */
  accuracyT: number;
  speedT: number;
  rhythmT: number;
  energyT: number;
  presentationT: number;
  overtime: boolean;
  totalT: number;
  elapsedSec: number;
  highlight: string | null;
  suggestion: string | null;
}

export type ScoreRecord = SparringRecord | PoomsaeRecord;

export interface AppSettings {
  gapRule: boolean;
  defaultRoundSec: number;
  sound: boolean;
}
