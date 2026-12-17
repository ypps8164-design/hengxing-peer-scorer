import { describe, expect, it } from 'vitest';
import {
  advanceRound,
  applyAction,
  finishMatch,
  liveDecision,
  matchWinnerAfterPending,
  newDraft,
  tallyRound,
  timeUpDecision,
  undoAction,
} from './sparring';
import { computePoomsae, fmt1 } from './poomsae';
import { poomsaeCsv, sparringCsv } from './csv';
import { parseNames } from './format';

describe('2026 WT 對打計分規則', () => {
  it('正確計算 +1/+2/+3/+4/+6 與犯規扣分（對手自動 +1）', () => {
    let d = newDraft(90);
    d = applyAction(d, { kind: 'score', side: 'blue', tech: 'punch' }, true); // 1
    d = applyAction(d, { kind: 'score', side: 'blue', tech: 'trunk' }, true); // +2 = 3
    d = applyAction(d, { kind: 'score', side: 'blue', tech: 'head' }, true); // +3 = 6
    d = applyAction(d, { kind: 'score', side: 'red', tech: 'spinTrunk' }, true); // 4
    d = applyAction(d, { kind: 'score', side: 'red', tech: 'spinHead' }, true); // +6 = 10
    d = applyAction(d, { kind: 'foul', side: 'blue' }, true); // 青扣分+1, 紅+1 = 11

    const t = tallyRound(d.actions);
    expect(t.blue.score).toBe(6);
    expect(t.blue.gamjeom).toBe(1);
    expect(t.red.score).toBe(11);
    expect(t.red.foulPoints).toBe(1);
  });

  it('單回合分差達 15 分時自動判定分差勝，且關閉規則時不觸發；Undo 可解除鎖定', () => {
    let d = newDraft(90);
    d = applyAction(d, { kind: 'score', side: 'blue', tech: 'spinHead' }, true); // 6
    d = applyAction(d, { kind: 'score', side: 'blue', tech: 'spinHead' }, true); // 12
    expect(d.pending).toBeNull();
    d = applyAction(d, { kind: 'score', side: 'blue', tech: 'head' }, true); // 15
    expect(d.pending).toEqual({ winner: 'blue', method: 'gap' });

    // 若關閉 15 分差規則則不自動結束
    expect(liveDecision(d.actions, false)).toBeNull();

    // 誤按復原後應解除回合結束鎖定
    const undone = undoAction(d, true);
    expect(undone.pending).toBeNull();
    expect(tallyRound(undone.actions).blue.score).toBe(12);
  });

  it('單回合累計 5 次扣分（Gam-jeom）自動判對手該回合犯規勝', () => {
    let d = newDraft(90);
    for (let i = 0; i < 5; i++) {
      d = applyAction(d, { kind: 'foul', side: 'red' }, false);
    }
    expect(d.pending).toEqual({ winner: 'blue', method: 'penalty' });
    expect(tallyRound(d.actions).blue.score).toBe(5);
  });

  it('時間到同分時依序比較轉身技術、高價值技術、扣分較少；三戰兩勝自動結算', () => {
    // 同為 6 分：青 1 次轉身頭部 (6)，紅 2 次一般頭部 (3+3) -> 青以轉身技術勝
    const tie = timeUpDecision([
      { kind: 'score', side: 'blue', tech: 'spinHead' },
      { kind: 'score', side: 'red', tech: 'head' },
      { kind: 'score', side: 'red', tech: 'head' },
    ]);
    expect(tie?.winner).toBe('blue');
    expect(tie?.method).toBe('tiebreak');

    // 三戰兩勝流程
    let d = newDraft(90);
    for (let i = 0; i < 3; i++) d = applyAction(d, { kind: 'score', side: 'blue', tech: 'spinHead' }, true); // R1 18:0 gap
    expect(matchWinnerAfterPending(d)).toBeNull();
    d = advanceRound(d);
    expect(d.round).toBe(2);
    expect(tallyRound(d.actions).blue.score).toBe(0);

    for (let i = 0; i < 3; i++) d = applyAction(d, { kind: 'score', side: 'blue', tech: 'spinHead' }, true); // R2 18:0 gap
    expect(matchWinnerAfterPending(d)).toBe('blue');
    const fin = finishMatch(d);
    expect(fin.winner).toBe('blue');
    expect(fin.roundsWon).toEqual({ blue: 2, red: 0 });
  });
});

describe('WT 公認品勢 10.0 分制與 CSV 匯出', () => {
  it('正確計算正確性倒扣（保底 0.0）、表現性加總與超時 -0.3（無浮點誤差）', () => {
    const res = computePoomsae({
      mistakes: ['minor', 'minor', 'major'], // -0.1*2 -0.3 = -0.5 => 3.5
      speedT: 16,
      rhythmT: 15,
      energyT: 18, // 4.9
      overtime: false,
    });
    expect(fmt1(res.accuracyT)).toBe('3.5');
    expect(fmt1(res.presentationT)).toBe('4.9');
    expect(fmt1(res.totalT)).toBe('8.4');

    const ov = computePoomsae({
      mistakes: Array(20).fill('major'), // 超過 4.0 應保底 0.0
      speedT: 15,
      rhythmT: 15,
      energyT: 15,
      overtime: true,
    });
    expect(ov.accuracyT).toBe(0);
    expect(fmt1(ov.totalT)).toBe('4.2'); // 0.0 + 4.5 - 0.3
  });

  it('CSV 匯出開頭必含 UTF-8 BOM \\uFEFF，且名單解析支援換行與中英逗號', () => {
    const pCsv = poomsaeCsv([
      {
        id: '1',
        type: 'poomsae',
        createdAt: Date.now(),
        referee: '王教練',
        athlete: '陳小明',
        form: '太極三章',
        minor: 2,
        major: 1,
        accuracyT: 35,
        speedT: 16,
        rhythmT: 15,
        energyT: 18,
        presentationT: 49,
        overtime: false,
        totalT: 84,
        elapsedSec: 68,
        highlight: '定格俐落',
        suggestion: '馬步再低',
      },
    ]);
    expect(pCsv.startsWith('\uFEFF')).toBe(true);
    expect(pCsv).toContain('太極三章');
    expect(pCsv).toContain('8.4');

    const sCsv = sparringCsv([]);
    expect(sCsv.startsWith('\uFEFF')).toBe(true);

    expect(parseNames('王小明, 李小華，張三\n李四、王五')).toEqual([
      '王小明',
      '李小華',
      '張三',
      '李四',
      '王五',
    ]);
  });
});
