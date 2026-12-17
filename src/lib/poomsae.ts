import type { Mistake, PoomsaeRecord } from '../types';

export const ACCURACY_MAX_T = 40;
export const PRESENTATION_ITEM_MAX_T = 20;
export const PRESENTATION_DEFAULT_T = 15;
export const OVERTIME_LIMIT_SEC = 90;
export const OVERTIME_PENALTY_T = 3;

export const FORMS = [
  '太極一章',
  '太極二章',
  '太極三章',
  '太極四章',
  '太極五章',
  '太極六章',
  '太極七章',
  '太極八章',
  '高麗',
  '金剛',
  '太白',
];

export const HIGHLIGHT_TAGS = ['定格俐落', '氣勢十足', '節奏流暢', '重心很穩', '動作標準', '發聲宏亮'];
export const SUGGESTION_TAGS = ['馬步再低', '發聲更有力', '眼神專注', '收腿更完整', '出拳更紮實', '節奏再分明'];

export const PRESENTATION_ITEMS = [
  { key: 'speedT', label: '速度與力量' },
  { key: 'rhythmT', label: '韻律與節奏' },
  { key: 'energyT', label: '氣勢與精神表現' },
] as const;

export type PresentationKey = (typeof PRESENTATION_ITEMS)[number]['key'];

export const fmt1 = (t: number) => (t / 10).toFixed(1);

export function countMistakes(m: Mistake[]) {
  let minor = 0;
  let major = 0;
  for (const x of m) x === 'minor' ? minor++ : major++;
  return { minor, major };
}

export function accuracyT(m: Mistake[]) {
  const { minor, major } = countMistakes(m);
  return Math.max(0, ACCURACY_MAX_T - minor - major * 3);
}

export function computePoomsae(input: {
  mistakes: Mistake[];
  speedT: number;
  rhythmT: number;
  energyT: number;
  overtime: boolean;
}) {
  const { minor, major } = countMistakes(input.mistakes);
  const acc = accuracyT(input.mistakes);
  const pres = input.speedT + input.rhythmT + input.energyT;
  const total = Math.max(0, acc + pres - (input.overtime ? OVERTIME_PENALTY_T : 0));
  return { minor, major, accuracyT: acc, presentationT: pres, totalT: total };
}

export type PoomsaeScoreParts = Pick<
  PoomsaeRecord,
  'minor' | 'major' | 'accuracyT' | 'presentationT' | 'totalT'
>;
