import type { PoomsaeRecord, SparringRecord } from '../types';
import { fmt1 } from './poomsae';
import { MATCH_METHOD_LABEL, SIDE_LABEL } from './sparring';
import { dateKey, timeLabel } from './format';

const BOM = '\uFEFF';

export function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: unknown[][]): string {
  return BOM + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

export function poomsaeCsv(records: PoomsaeRecord[]): string {
  const head = [
    '日期', '時間', '評分者', '被評分者', '品勢', '總分',
    '正確性', '小失誤次數', '大失誤次數',
    '速度與力量', '韻律與節奏', '氣勢與精神表現', '表現性小計',
    '演練秒數', '超時扣分', '亮點', '建議',
  ];
  const rows = records.map((r) => [
    dateKey(r.createdAt), timeLabel(r.createdAt), r.referee, r.athlete, r.form, fmt1(r.totalT),
    fmt1(r.accuracyT), r.minor, r.major,
    fmt1(r.speedT), fmt1(r.rhythmT), fmt1(r.energyT), fmt1(r.presentationT),
    r.elapsedSec, r.overtime ? '-0.3' : '', r.highlight ?? '', r.suggestion ?? '',
  ]);
  return toCsv([head, ...rows]);
}

export function sparringCsv(records: SparringRecord[]): string {
  const head = [
    '日期', '時間', '評分者', '青方', '紅方', '勝方', '勝方姓名', '勝出方式', '回合比數',
    'R1 青-紅', 'R1 扣分 青-紅', 'R2 青-紅', 'R2 扣分 青-紅', 'R3 青-紅', 'R3 扣分 青-紅',
    '每回合秒數', '提前結束',
  ];
  const rows = records.map((r) => {
    const per: string[] = [];
    for (let i = 0; i < 3; i++) {
      const rd = r.rounds[i];
      per.push(rd ? `${rd.blue.score}-${rd.red.score}` : '', rd ? `${rd.blue.gamjeom}-${rd.red.gamjeom}` : '');
    }
    return [
      dateKey(r.createdAt), timeLabel(r.createdAt), r.referee, r.blueName, r.redName,
      SIDE_LABEL[r.winner], r.winner === 'blue' ? r.blueName : r.redName,
      MATCH_METHOD_LABEL[r.method], `${r.roundsWon.blue}:${r.roundsWon.red}`,
      ...per, r.roundSeconds, r.endedEarly ? '是' : '',
    ];
  });
  return toCsv([head, ...rows]);
}

export function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
