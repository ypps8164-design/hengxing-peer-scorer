import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Download,
  Eye,
  FilterX,
  Footprints,
  History,
  Swords,
  Trash2,
} from 'lucide-react';
import type { Mode, PoomsaeRecord, ScoreRecord, SparringRecord } from '../types';
import { useStore } from '../store';
import { dateKey, dateTimeLabel, uniq } from '../lib/format';
import { fmt1 } from '../lib/poomsae';
import { MATCH_METHOD_LABEL, SIDE_LABEL } from '../lib/sparring';
import { downloadText, poomsaeCsv, sparringCsv } from '../lib/csv';
import { ConfirmDialog, Modal } from './Modal';
import { PoomsaeResultScreen, SparringResultScreen } from './ResultScreens';

interface Props {
  open: boolean;
  initialTab: Mode;
  onClose: () => void;
}

export function HistoryModal({ open, initialTab, onClose }: Props) {
  const { poomsaeRecords, sparringRecords, deleteRecord, clearRecords } = useStore();
  const [tab, setTab] = useState<Mode>(initialTab);
  const [dateFilter, setDateFilter] = useState<string>('');
  const [refFilter, setRefFilter] = useState<string>('');
  const [athFilter, setAthFilter] = useState<string>('');
  const [viewing, setViewing] = useState<ScoreRecord | null>(null);
  const [toDelete, setToDelete] = useState<ScoreRecord | null>(null);
  const [clearDateTarget, setClearDateTarget] = useState<string | null>(null);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  const today = dateKey();
  const activeSource: ScoreRecord[] = tab === 'poomsae' ? poomsaeRecords : sparringRecords;

  const availableDates = useMemo(() => {
    const dates = uniq([today, ...activeSource.map((r) => dateKey(r.createdAt))]);
    return dates.sort((a, b) => (a < b ? 1 : -1));
  }, [activeSource, today]);

  const availableReferees = useMemo(
    () => uniq(activeSource.map((r) => r.referee)).sort((a, b) => a.localeCompare(b, 'zh-Hant')),
    [activeSource],
  );

  const availableAthletes = useMemo(() => {
    const names =
      tab === 'poomsae'
        ? poomsaeRecords.map((r) => r.athlete)
        : sparringRecords.flatMap((r) => [r.blueName, r.redName]);
    return uniq(names).sort((a, b) => a.localeCompare(b, 'zh-Hant'));
  }, [tab, poomsaeRecords, sparringRecords]);

  const filteredPoomsae = useMemo(
    () =>
      poomsaeRecords.filter((r) => {
        if (dateFilter && dateKey(r.createdAt) !== dateFilter) return false;
        if (refFilter && !r.referee.toLowerCase().includes(refFilter.toLowerCase())) return false;
        if (athFilter && !r.athlete.toLowerCase().includes(athFilter.toLowerCase())) return false;
        return true;
      }),
    [poomsaeRecords, dateFilter, refFilter, athFilter],
  );

  const filteredSparring = useMemo(
    () =>
      sparringRecords.filter((r) => {
        if (dateFilter && dateKey(r.createdAt) !== dateFilter) return false;
        if (refFilter && !r.referee.toLowerCase().includes(refFilter.toLowerCase())) return false;
        if (
          athFilter &&
          !r.blueName.toLowerCase().includes(athFilter.toLowerCase()) &&
          !r.redName.toLowerCase().includes(athFilter.toLowerCase())
        ) {
          return false;
        }
        return true;
      }),
    [sparringRecords, dateFilter, refFilter, athFilter],
  );

  const activeList = tab === 'poomsae' ? filteredPoomsae : filteredSparring;
  const targetClearDate = dateFilter || today;
  const targetClearCount = useMemo(
    () => activeSource.filter((r) => dateKey(r.createdAt) === targetClearDate).length,
    [activeSource, targetClearDate],
  );

  const handleExportCsv = () => {
    const stamp = dateFilter || today;
    if (tab === 'poomsae') {
      downloadText(`品勢互評成績_${stamp}.csv`, poomsaeCsv(filteredPoomsae));
    } else {
      downloadText(`對打互評成績_${stamp}.csv`, sparringCsv(filteredSparring));
    }
  };

  const hasFilters = !!(dateFilter || refFilter || athFilter);

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="本機歷史成績紀錄"
        icon={<History size={22} />}
        size="full"
        z="z-50"
        footer={
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                id="hist-clear-day"
                disabled={targetClearCount === 0}
                onClick={() => setClearDateTarget(targetClearDate)}
                className="tactile flex h-12 items-center gap-2 rounded-xl bg-hong/85 px-4 text-base font-bold text-white disabled:opacity-40"
              >
                <Trash2 size={18} />
                清空 {targetClearDate === today ? '當日' : targetClearDate} 紀錄（{targetClearCount} 筆）
              </button>
              <span className="text-sm text-slate-400">
                目前顯示 {activeList.length} 筆（本機共 {activeSource.length} 筆）
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                id="hist-export-csv"
                disabled={activeList.length === 0}
                onClick={handleExportCsv}
                className="tactile flex h-12 items-center gap-2 rounded-xl bg-volt px-5 text-lg font-extrabold text-ink disabled:opacity-40"
              >
                <Download size={20} />
                匯出 CSV（Excel 繁中相容）
              </button>
            </div>
          </div>
        }
      >
        <div className="flex h-full flex-col px-5 py-4">
          {/* 分頁切換與篩選列 */}
          <div className="flex shrink-0 flex-wrap items-center gap-2.5 pb-3 border-b border-white/5">
            <div className="seg" role="tablist" aria-label="歷史紀錄分頁">
              <button
                id="hist-tab-poomsae"
                role="tab"
                aria-pressed={tab === 'poomsae'}
                onClick={() => setTab('poomsae')}
                className="flex items-center gap-1.5 !px-4 !py-2 !text-base"
              >
                <Footprints size={17} /> 品勢紀錄（{poomsaeRecords.length}）
              </button>
              <button
                id="hist-tab-sparring"
                role="tab"
                aria-pressed={tab === 'sparring'}
                onClick={() => setTab('sparring')}
                className="flex items-center gap-1.5 !px-4 !py-2 !text-base"
              >
                <Swords size={17} /> 對打紀錄（{sparringRecords.length}）
              </button>
            </div>

            <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
              {/* 日期篩選 */}
              <label className="flex h-11 items-center gap-1.5 rounded-xl bg-ink-900 px-3 text-sm font-semibold text-slate-300 ring-1 ring-white/10">
                <Calendar size={15} className="text-volt" />
                <select
                  id="hist-filter-date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="bg-transparent text-base font-bold text-white focus:outline-none"
                >
                  <option value="" className="bg-ink-800">全部日期</option>
                  {availableDates.map((d) => (
                    <option key={d} value={d} className="bg-ink-800">
                      {d === today ? `${d}（今日）` : d}
                    </option>
                  ))}
                </select>
              </label>

              {/* 評分者篩選 */}
              <input
                id="hist-filter-referee"
                list="hist-referee-options"
                value={refFilter}
                onChange={(e) => setRefFilter(e.target.value)}
                placeholder="篩選評分者..."
                className="h-11 w-40 rounded-xl bg-ink-900 px-3 text-base font-semibold text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none"
              />
              <datalist id="hist-referee-options">
                {availableReferees.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>

              {/* 被評分者篩選 */}
              <input
                id="hist-filter-athlete"
                list="hist-athlete-options"
                value={athFilter}
                onChange={(e) => setAthFilter(e.target.value)}
                placeholder="篩選被評分者..."
                className="h-11 w-44 rounded-xl bg-ink-900 px-3 text-base font-semibold text-white placeholder:text-slate-500 ring-1 ring-white/10 focus:outline-none"
              />
              <datalist id="hist-athlete-options">
                {availableAthletes.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>

              {hasFilters && (
                <button
                  id="hist-filter-reset"
                  onClick={() => {
                    setDateFilter('');
                    setRefFilter('');
                    setAthFilter('');
                  }}
                  className="icon-btn !h-11 bg-ink-700 px-3 text-sm text-volt"
                >
                  <FilterX size={17} /> 清除篩選
                </button>
              )}
            </div>
          </div>

          {/* 列表內容 */}
          <div className="scroll-y mt-3 min-h-0 flex-1 space-y-2.5 pr-1">
            {activeList.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-2xl bg-ink-900/50 text-slate-400">
                <p className="text-xl font-bold">目前沒有符合條件的{tab === 'poomsae' ? '品勢' : '對打'}紀錄</p>
                <p className="mt-1 text-sm text-slate-500">完成評分後會自動保存在這台平板上，重新整理也不會遺失。</p>
              </div>
            ) : tab === 'poomsae' ? (
              filteredPoomsae.map((rec) => (
                <PoomsaeRow
                  key={rec.id}
                  rec={rec}
                  onView={() => setViewing(rec)}
                  onDelete={() => setToDelete(rec)}
                />
              ))
            ) : (
              filteredSparring.map((rec) => (
                <SparringRow
                  key={rec.id}
                  rec={rec}
                  onView={() => setViewing(rec)}
                  onDelete={() => setToDelete(rec)}
                />
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* 單筆刪除二次確認 */}
      <ConfirmDialog
        open={!!toDelete}
        title="刪除此筆評分紀錄？"
        message={
          toDelete ? (
            toDelete.type === 'poomsae' ? (
              <>
                確定要刪除「<strong>{toDelete.referee} → {toDelete.athlete}</strong>（{toDelete.form}・{fmt1(toDelete.totalT)} 分）」嗎？刪除後無法復原。
              </>
            ) : (
              <>
                確定要刪除「<strong>{toDelete.referee}</strong> 評分：青方 <strong>{toDelete.blueName}</strong> vs 紅方 <strong>{toDelete.redName}</strong>」嗎？刪除後無法復原。
              </>
            )
          ) : null
        }
        confirmLabel="確定刪除"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) deleteRecord(toDelete);
          setToDelete(null);
        }}
      />

      {/* 清空當日紀錄二次確認 */}
      <ConfirmDialog
        open={!!clearDateTarget}
        title={`清空 ${clearDateTarget === today ? '當日' : clearDateTarget} ${tab === 'poomsae' ? '品勢' : '對打'}紀錄？`}
        message={
          <>
            將永久刪除 <strong>{clearDateTarget}</strong> 的全部{' '}
            <strong>{targetClearCount} 筆{tab === 'poomsae' ? '品勢' : '對打'}紀錄</strong>。建議清空前先點擊「匯出 CSV」備份。
          </>
        }
        confirmLabel="確定清空"
        danger
        onCancel={() => setClearDateTarget(null)}
        onConfirm={() => {
          if (clearDateTarget) clearRecords(tab, clearDateTarget);
          setClearDateTarget(null);
        }}
      />

      {/* 點擊單筆紀錄重開全螢幕成績介面 */}
      {viewing &&
        (viewing.type === 'poomsae' ? (
          <PoomsaeResultScreen
            record={viewing}
            z="z-[65]"
            actions={
              <button
                id="hist-view-back"
                onClick={() => setViewing(null)}
                className="tactile flex h-16 flex-1 items-center justify-center gap-2 rounded-2xl bg-volt text-2xl font-extrabold text-ink"
              >
                <ArrowLeft size={26} /> 返回歷史紀錄
              </button>
            }
          />
        ) : (
          <SparringResultScreen
            record={viewing}
            z="z-[65]"
            actions={
              <button
                id="hist-view-back"
                onClick={() => setViewing(null)}
                className="tactile flex h-16 flex-1 items-center justify-center gap-2 rounded-2xl bg-volt text-2xl font-extrabold text-ink"
              >
                <ArrowLeft size={26} /> 返回歷史紀錄
              </button>
            }
          />
        ))}
    </>
  );
}

function PoomsaeRow({
  rec,
  onView,
  onDelete,
}: {
  rec: PoomsaeRecord;
  onView: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-ink-900/80 px-4 py-3 ring-1 ring-white/10 transition hover:bg-ink-800">
      <button
        type="button"
        onClick={onView}
        className="flex min-w-0 flex-1 items-center justify-between gap-4 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="num text-sm font-semibold text-slate-400">{dateTimeLabel(rec.createdAt)}</span>
            <span className="rounded-md bg-chung/30 px-2.5 py-0.5 text-sm font-extrabold text-sky-200">
              {rec.form}
            </span>
            {rec.overtime && (
              <span className="rounded-md bg-hong/30 px-2 py-0.5 text-xs font-extrabold text-rose-200">
                超時 -0.3
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xl font-extrabold text-white">
            <span className="text-volt">{rec.referee}</span>
            <ArrowRight size={18} className="text-slate-500" />
            <span>{rec.athlete}</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-slate-400">
            <span>
              正確性 <strong className="text-sky-300">{fmt1(rec.accuracyT)}</strong>（小 {rec.minor}／大 {rec.major}）
            </span>
            <span>
              表現性 <strong className="text-slate-200">{fmt1(rec.presentationT)}</strong>（{fmt1(rec.speedT)} / {fmt1(rec.rhythmT)} / {fmt1(rec.energyT)}）
            </span>
            {rec.highlight && <span className="text-emerald-300">👍 {rec.highlight}</span>}
            {rec.suggestion && <span className="text-amber-300">💡 {rec.suggestion}</span>}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="text-right">
            <div className="text-xs font-bold text-slate-400">總分</div>
            <div className="num text-4xl font-extrabold leading-none text-volt">{fmt1(rec.totalT)}</div>
          </div>
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink-700 text-slate-200">
            <Eye size={19} />
          </span>
        </div>
      </button>

      <button
        type="button"
        onClick={onDelete}
        aria-label="刪除此筆品勢紀錄"
        className="icon-btn !h-11 !min-w-11 text-slate-400 hover:!bg-hong/25 hover:text-rose-300"
      >
        <Trash2 size={19} />
      </button>
    </div>
  );
}

function SparringRow({
  rec,
  onView,
  onDelete,
}: {
  rec: SparringRecord;
  onView: () => void;
  onDelete: () => void;
}) {
  const winName = rec.winner === 'blue' ? rec.blueName : rec.redName;
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-ink-900/80 px-4 py-3 ring-1 ring-white/10 transition hover:bg-ink-800">
      <button
        type="button"
        onClick={onView}
        className="flex min-w-0 flex-1 items-center justify-between gap-4 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="num text-sm font-semibold text-slate-400">{dateTimeLabel(rec.createdAt)}</span>
            <span
              className={`rounded-md px-2.5 py-0.5 text-sm font-extrabold text-white ${
                rec.winner === 'blue' ? 'bg-chung' : 'bg-hong'
              }`}
            >
              {SIDE_LABEL[rec.winner]} {winName} 勝
            </span>
            <span className="rounded-md bg-volt/15 px-2 py-0.5 text-xs font-extrabold text-volt">
              {MATCH_METHOD_LABEL[rec.method]}
            </span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-xl font-extrabold text-white">
            <span className="text-volt">{rec.referee}</span>
            <ArrowRight size={18} className="text-slate-500" />
            <span className="text-sky-300">青 {rec.blueName}</span>
            <span className="text-sm text-slate-500">vs</span>
            <span className="text-rose-300">紅 {rec.redName}</span>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-slate-400">
            {rec.rounds.map((rd) => (
              <span key={rd.round} className="num rounded bg-ink-800 px-2 py-0.5 text-slate-300">
                R{rd.round}: <strong className="text-sky-300">{rd.blue.score}</strong>-
                <strong className="text-rose-300">{rd.red.score}</strong>（扣 {rd.blue.gamjeom}/{rd.red.gamjeom}）
              </span>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <div className="text-right">
            <div className="text-xs font-bold text-slate-400">回合比</div>
            <div className="num text-4xl font-extrabold leading-none text-white">
              <span className="text-sky-300">{rec.roundsWon.blue}</span>
              <span className="mx-1 text-slate-500">:</span>
              <span className="text-rose-300">{rec.roundsWon.red}</span>
            </div>
          </div>
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink-700 text-slate-200">
            <Eye size={19} />
          </span>
        </div>
      </button>

      <button
        type="button"
        onClick={onDelete}
        aria-label="刪除此筆對打紀錄"
        className="icon-btn !h-11 !min-w-11 text-slate-400 hover:!bg-hong/25 hover:text-rose-300"
      >
        <Trash2 size={19} />
      </button>
    </div>
  );
}
