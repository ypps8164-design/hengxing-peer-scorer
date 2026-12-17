import type { ReactNode } from 'react';
import { Award, Clock, Gavel, Sparkles, Swords, Target, TriangleAlert, Trophy, UserCheck } from 'lucide-react';
import type { PoomsaeRecord, SparringRecord } from '../types';
import { MATCH_METHOD_LABEL, ROUND_METHOD_LABEL, SIDE_LABEL } from '../lib/sparring';
import { fmt1 } from '../lib/poomsae';
import { dateTimeLabel, elapsedLabel } from '../lib/format';

interface SparringResultProps {
  record: SparringRecord;
  actions: ReactNode;
  z?: string;
}

export function SparringResultScreen({ record, actions, z = 'z-[45]' }: SparringResultProps) {
  const isBlue = record.winner === 'blue';
  const winnerName = isBlue ? record.blueName : record.redName;
  const heroBg = isBlue
    ? 'bg-gradient-to-r from-[#14389e] via-chung to-[#2563eb]'
    : 'bg-gradient-to-r from-[#991b1b] via-hong to-[#ef4444]';

  const slots = [1, 2, 3].map((n) => record.rounds.find((r) => r.round === n) ?? null);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="對打成績介面"
      className={`fixed inset-0 ${z} flex h-screen w-screen flex-col overflow-hidden bg-ink px-6 py-4`}
    >
      {/* 頂部資訊列 */}
      <header className="flex shrink-0 items-center justify-between text-base font-bold text-slate-300">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-ink-700 px-3 py-1 text-sm font-extrabold tracking-wider text-volt">
            <Swords size={16} /> 對打成績單・2026 WT 三戰兩勝制
          </span>
          <span className="text-sm text-slate-400">{dateTimeLabel(record.createdAt)}</span>
        </div>
        <div className="flex items-center gap-2 rounded-xl bg-ink-800 px-4 py-1.5 ring-1 ring-white/10">
          <Gavel size={17} className="text-volt" />
          <span className="text-sm text-slate-400">評分裁判</span>
          <span className="text-xl font-extrabold text-white">{record.referee}</span>
        </div>
      </header>

      {/* 勝方巨幅橫幅 */}
      <section
        className={`mt-3 flex shrink-0 items-center justify-between rounded-3xl px-8 py-5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_20px_40px_-20px_rgba(0,0,0,0.85)] ${heroBg}`}
      >
        <div className="flex min-w-0 items-center gap-5">
          <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-black/25 ring-2 ring-volt">
            <Trophy size={46} className="text-volt" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-lg bg-black/30 px-3 py-0.5 text-base font-extrabold tracking-widest text-volt">
                WINNER・最終勝方
              </span>
              <span className="rounded-lg bg-volt px-3 py-0.5 text-base font-extrabold text-ink">
                {MATCH_METHOD_LABEL[record.method]}
              </span>
              {record.endedEarly && (
                <span className="rounded-lg bg-white/20 px-2.5 py-0.5 text-sm font-bold text-white">
                  提前結束
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-baseline gap-3 truncate">
              <span className="text-3xl font-extrabold opacity-90">{SIDE_LABEL[record.winner]}</span>
              <span className="truncate text-6xl font-extrabold tracking-tight drop-shadow">
                {winnerName}
              </span>
            </div>
          </div>
        </div>

        {/* 回合總比數 */}
        <div className="flex shrink-0 items-center gap-4 rounded-2xl bg-black/30 px-6 py-3 ring-1 ring-white/20">
          <div className="text-right">
            <div className="text-xs font-bold tracking-wider text-sky-300">青方 {record.blueName}</div>
            <div className="text-sm font-semibold text-white/75">勝回合</div>
          </div>
          <div className="num flex items-baseline gap-2 text-6xl font-extrabold leading-none">
            <span className="text-sky-300">{record.roundsWon.blue}</span>
            <span className="text-3xl text-white/40">:</span>
            <span className="text-rose-300">{record.roundsWon.red}</span>
          </div>
          <div className="text-left">
            <div className="text-xs font-bold tracking-wider text-rose-300">紅方 {record.redName}</div>
            <div className="text-sm font-semibold text-white/75">勝回合</div>
          </div>
        </div>
      </section>

      {/* 各回合比分明細表 */}
      <section className="panel mt-3 flex min-h-0 flex-1 flex-col justify-between overflow-hidden rounded-3xl p-5 ring-1 ring-white/10">
        <div className="grid h-full grid-cols-[11rem_1fr_1fr_1fr] items-stretch gap-3">
          {/* 左側列標題 */}
          <div className="flex flex-col justify-between py-2 pr-2">
            <div className="h-10 flex items-center text-sm font-bold tracking-wider text-slate-400">
              回合明細（{record.roundSeconds}秒/局）
            </div>
            <div className="flex flex-1 items-center gap-2.5 rounded-2xl bg-chung/20 px-4 ring-1 ring-chung/50 my-1">
              <span className="h-3.5 w-3.5 shrink-0 rounded-full bg-chung" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-sky-300">CHUNG 青方</div>
                <div className="truncate text-2xl font-extrabold text-white">{record.blueName}</div>
              </div>
            </div>
            <div className="flex flex-1 items-center gap-2.5 rounded-2xl bg-hong/20 px-4 ring-1 ring-hong/50 my-1">
              <span className="h-3.5 w-3.5 shrink-0 rounded-full bg-hong" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-rose-300">HONG 紅方</div>
                <div className="truncate text-2xl font-extrabold text-white">{record.redName}</div>
              </div>
            </div>
            <div className="h-9 flex items-center text-sm font-bold text-slate-400">該局判定</div>
          </div>

          {/* R1 / R2 / R3 */}
          {slots.map((rd, idx) => {
            const rNum = idx + 1;
            const bWin = rd?.winner === 'blue';
            const rWin = rd?.winner === 'red';
            return (
              <div
                key={rNum}
                className={`flex flex-col justify-between rounded-2xl p-3 ring-1 ${
                  rd ? 'bg-ink-900/75 ring-white/10' : 'bg-ink-900/30 ring-white/5 opacity-55'
                }`}
              >
                <div className="flex h-10 items-center justify-between px-2">
                  <span className="num text-2xl font-extrabold text-white">ROUND {rNum}</span>
                  {rd?.winner ? (
                    <span
                      className={`rounded-lg px-2.5 py-0.5 text-sm font-extrabold text-white ${
                        bWin ? 'bg-chung' : 'bg-hong'
                      }`}
                    >
                      {SIDE_LABEL[rd.winner]}勝
                    </span>
                  ) : (
                    <span className="text-sm font-semibold text-slate-500">{rd ? '未完成' : '未進行'}</span>
                  )}
                </div>

                {/* 青方該局分數與扣分 */}
                <div
                  className={`my-1 flex flex-1 items-center justify-between rounded-xl px-5 ${
                    bWin ? 'bg-chung/35 ring-2 ring-sky-400' : 'bg-ink-800/80'
                  }`}
                >
                  <span className="num text-6xl font-extrabold leading-none text-white">
                    {rd ? rd.blue.score : '—'}
                  </span>
                  <div className="text-right">
                    <div className="text-xs font-bold text-slate-400">扣分 Gam-jeom</div>
                    <div className={`num text-2xl font-extrabold ${rd && rd.blue.gamjeom >= 5 ? 'text-volt' : 'text-sky-200'}`}>
                      {rd ? `${rd.blue.gamjeom} 次` : '—'}
                    </div>
                  </div>
                </div>

                {/* 紅方該局分數與扣分 */}
                <div
                  className={`my-1 flex flex-1 items-center justify-between rounded-xl px-5 ${
                    rWin ? 'bg-hong/35 ring-2 ring-rose-400' : 'bg-ink-800/80'
                  }`}
                >
                  <span className="num text-6xl font-extrabold leading-none text-white">
                    {rd ? rd.red.score : '—'}
                  </span>
                  <div className="text-right">
                    <div className="text-xs font-bold text-slate-400">扣分 Gam-jeom</div>
                    <div className={`num text-2xl font-extrabold ${rd && rd.red.gamjeom >= 5 ? 'text-volt' : 'text-rose-200'}`}>
                      {rd ? `${rd.red.gamjeom} 次` : '—'}
                    </div>
                  </div>
                </div>

                <div className="flex h-9 items-center justify-between px-2 text-sm font-bold text-slate-300">
                  <span>{rd?.method ? ROUND_METHOD_LABEL[rd.method] : rd?.note || '—'}</span>
                  {rd?.note && rd.method && <span className="text-xs text-slate-400">{rd.note}</span>}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 底部操作列 */}
      <footer className="mt-3 flex shrink-0 items-center gap-3">{actions}</footer>
    </div>
  );
}

/* ==================== 品勢成績介面 ==================== */

interface PoomsaeResultProps {
  record: PoomsaeRecord;
  actions: ReactNode;
  z?: string;
}

export function PoomsaeResultScreen({ record, actions, z = 'z-[45]' }: PoomsaeResultProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="品勢成績介面"
      className={`fixed inset-0 ${z} flex h-screen w-screen flex-col overflow-hidden bg-ink px-6 py-4`}
    >
      {/* 頂部資訊列 */}
      <header className="flex shrink-0 items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-ink-700 px-3 py-1 text-sm font-extrabold tracking-wider text-volt">
            <Award size={16} /> 公認品勢成績單・WT 10.0 分制
          </span>
          <span className="text-sm font-semibold text-slate-400">{dateTimeLabel(record.createdAt)}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-xl bg-ink-800 px-3.5 py-1.5 text-sm font-bold text-slate-300 ring-1 ring-white/10">
            <Clock size={16} className={record.overtime ? 'text-hong-light' : 'text-slate-400'} />
            演練時間
            <span className="num text-lg font-extrabold text-white">
              {elapsedLabel(record.elapsedSec * 1000)}
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-ink-800 px-4 py-1.5 ring-1 ring-white/10">
            <UserCheck size={17} className="text-volt" />
            <span className="text-sm font-bold text-slate-400">評分裁判</span>
            <span className="text-xl font-extrabold text-white">{record.referee}</span>
          </div>
        </div>
      </header>

      {/* 主內容：左巨幅總分 + 右拆解與同儕回饋 */}
      <div className="mt-3 grid min-h-0 flex-1 grid-cols-[1.05fr_1.25fr] gap-4">
        {/* 左側：選手、品勢項目、超大總分 */}
        <section className="panel relative flex flex-col items-center justify-between overflow-hidden rounded-3xl p-6 text-center ring-2 ring-volt/40">
          <div className="w-full">
            <div className="inline-flex items-center gap-2 rounded-full bg-chung/30 px-5 py-1.5 text-xl font-extrabold text-sky-200 ring-1 ring-chung/60">
              {record.form}
            </div>
            <div className="mt-2 truncate text-5xl font-extrabold tracking-tight text-white">
              {record.athlete}
            </div>
          </div>

          <div className="my-auto flex flex-col items-center">
            <span className="text-base font-extrabold tracking-[0.28em] text-slate-400">TOTAL SCORE・最終總分</span>
            <div className="num mt-1 text-[10.5rem] font-extrabold leading-none text-volt drop-shadow-[0_8px_24px_rgba(250,204,21,0.25)]">
              {fmt1(record.totalT)}
            </div>
            <span className="num mt-1 text-2xl font-bold text-slate-400">滿分 10.0 分</span>
          </div>

          {record.overtime ? (
            <div className="flex w-full items-center justify-center gap-2 rounded-2xl bg-hong/25 px-4 py-2.5 text-lg font-extrabold text-rose-200 ring-1 ring-hong">
              <TriangleAlert size={22} className="text-volt" />
              演練超過 90 秒・已計入超時扣分 -0.3
            </div>
          ) : (
            <div className="w-full rounded-2xl bg-ink-900/70 px-4 py-2 text-base font-semibold text-slate-400">
              正確性 {fmt1(record.accuracyT)} ＋ 表現性 {fmt1(record.presentationT)}
            </div>
          )}
        </section>

        {/* 右側：正確性 / 表現性細分 + 同儕亮點與建議 */}
        <section className="flex min-h-0 flex-col gap-3.5">
          {/* 正確性 4.0 */}
          <div className="panel rounded-3xl p-5 ring-1 ring-white/10">
            <div className="flex items-baseline justify-between">
              <div className="flex items-center gap-2">
                <Target size={22} className="text-sky-300" />
                <h3 className="text-2xl font-extrabold text-white">正確性 Accuracy</h3>
              </div>
              <div className="num text-4xl font-extrabold text-sky-300">
                {fmt1(record.accuracyT)} <span className="text-xl font-bold text-slate-400">/ 4.0</span>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="flex items-center justify-between rounded-2xl bg-ink-900/80 px-4 py-3">
                <div>
                  <div className="text-base font-bold text-slate-200">小失誤（-0.1）</div>
                  <div className="text-xs text-slate-400">步法／高度／重心微晃</div>
                </div>
                <span className="num text-3xl font-extrabold text-amber-300">{record.minor} 次</span>
              </div>
              <div className="flex items-center justify-between rounded-2xl bg-ink-900/80 px-4 py-3">
                <div>
                  <div className="text-base font-bold text-slate-200">大失誤（-0.3）</div>
                  <div className="text-xs text-slate-400">漏做／做錯／失衡／未發聲</div>
                </div>
                <span className="num text-3xl font-extrabold text-rose-300">{record.major} 次</span>
              </div>
            </div>
          </div>

          {/* 表現性 6.0 */}
          <div className="panel flex-1 rounded-3xl p-5 ring-1 ring-white/10 flex flex-col justify-between">
            <div className="flex items-baseline justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={22} className="text-volt" />
                <h3 className="text-2xl font-extrabold text-white">表現性 Presentation</h3>
              </div>
              <div className="num text-4xl font-extrabold text-volt">
                {fmt1(record.presentationT)} <span className="text-xl font-bold text-slate-400">/ 6.0</span>
              </div>
            </div>

            <div className="my-2 grid grid-cols-3 gap-3">
              {[
                { label: '速度與力量', val: record.speedT },
                { label: '韻律與節奏', val: record.rhythmT },
                { label: '氣勢與精神表現', val: record.energyT },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl bg-ink-900/80 px-4 py-3 text-center">
                  <div className="text-sm font-bold text-slate-300">{item.label}</div>
                  <div className="num mt-1 text-4xl font-extrabold text-white">
                    {fmt1(item.val)}
                    <span className="text-base font-semibold text-slate-500"> / 2.0</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 同儕亮點與建議 */}
          <div className="panel grid grid-cols-2 gap-3 rounded-3xl p-4 ring-1 ring-white/10">
            <div className="rounded-2xl bg-emerald-500/15 px-4 py-3 ring-1 ring-emerald-400/40">
              <div className="text-xs font-extrabold tracking-wider text-emerald-300">👍 同儕亮點肯定</div>
              <div className="mt-1 text-2xl font-extrabold text-white">
                {record.highlight || <span className="text-lg font-semibold text-slate-400">未選取</span>}
              </div>
            </div>
            <div className="rounded-2xl bg-amber-500/15 px-4 py-3 ring-1 ring-amber-400/40">
              <div className="text-xs font-extrabold tracking-wider text-amber-300">💡 下次練習建議</div>
              <div className="mt-1 text-2xl font-extrabold text-white">
                {record.suggestion || <span className="text-lg font-semibold text-slate-400">未選取</span>}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 底部操作列 */}
      <footer className="mt-3 flex shrink-0 items-center gap-3">{actions}</footer>
    </div>
  );
}
