import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import type { AppSettings, PoomsaeRecord, ScoreRecord, SparringRecord } from './types';
import { useLocalStorage } from './hooks';
import { dateKey, uniq } from './lib/format';
import { setSoundEnabled } from './lib/audio';

const K = {
  settings: 'tkd.settings',
  roster: 'tkd.roster',
  session: 'tkd.session',
  sparring: 'tkd.records.sparring',
  poomsae: 'tkd.records.poomsae',
};

const DEFAULT_SETTINGS: AppSettings = { gapRule: true, defaultRoundSec: 90, sound: true };

interface Session {
  date: string;
  names: string[];
}

interface Store {
  settings: AppSettings;
  updateSettings: (p: Partial<AppSettings>) => void;
  roster: string[];
  setRoster: (names: string[]) => void;
  quickNames: string[];
  addQuickName: (name: string) => void;
  removeQuickName: (name: string) => void;
  clearQuickNames: () => void;
  sparringRecords: SparringRecord[];
  poomsaeRecords: PoomsaeRecord[];
  addRecord: (r: ScoreRecord) => void;
  deleteRecord: (r: ScoreRecord) => void;
  clearRecords: (type: ScoreRecord['type'], date: string) => number;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useLocalStorage<AppSettings>(K.settings, DEFAULT_SETTINGS, true);
  const [roster, setRosterRaw] = useLocalStorage<string[]>(K.roster, []);
  const [session, setSession] = useLocalStorage<Session>(K.session, () => ({ date: dateKey(), names: [] }));
  const [sparringRecords, setSparring] = useLocalStorage<SparringRecord[]>(K.sparring, []);
  const [poomsaeRecords, setPoomsae] = useLocalStorage<PoomsaeRecord[]>(K.poomsae, []);

  useEffect(() => setSoundEnabled(settings.sound), [settings.sound]);

  const today = dateKey();
  const quickNames = session.date === today ? session.names : [];

  const updateSettings = useCallback(
    (p: Partial<AppSettings>) => setSettings((s) => ({ ...s, ...p })),
    [setSettings],
  );
  const setRoster = useCallback((n: string[]) => setRosterRaw(uniq(n)), [setRosterRaw]);

  const addQuickName = useCallback(
    (name: string) => {
      const n = name.trim();
      if (!n) return;
      setSession((s) => {
        const d = dateKey();
        const names = s.date === d ? s.names : [];
        return names.includes(n) ? (s.date === d ? s : { date: d, names }) : { date: d, names: [...names, n] };
      });
    },
    [setSession],
  );
  const removeQuickName = useCallback(
    (name: string) => setSession((s) => ({ ...s, names: s.names.filter((x) => x !== name) })),
    [setSession],
  );
  const clearQuickNames = useCallback(() => setSession({ date: dateKey(), names: [] }), [setSession]);

  const addRecord = useCallback(
    (r: ScoreRecord) => {
      if (r.type === 'sparring') setSparring((l) => [r, ...l]);
      else setPoomsae((l) => [r, ...l]);
    },
    [setSparring, setPoomsae],
  );
  const deleteRecord = useCallback(
    (r: ScoreRecord) => {
      if (r.type === 'sparring') setSparring((l) => l.filter((x) => x.id !== r.id));
      else setPoomsae((l) => l.filter((x) => x.id !== r.id));
    },
    [setSparring, setPoomsae],
  );
  const clearRecords = useCallback(
    (type: ScoreRecord['type'], date: string) => {
      const list: ScoreRecord[] = type === 'sparring' ? sparringRecords : poomsaeRecords;
      const n = list.filter((x) => dateKey(x.createdAt) === date).length;
      if (type === 'sparring') setSparring((l) => l.filter((x) => dateKey(x.createdAt) !== date));
      else setPoomsae((l) => l.filter((x) => dateKey(x.createdAt) !== date));
      return n;
    },
    [sparringRecords, poomsaeRecords, setSparring, setPoomsae],
  );

  const value = useMemo<Store>(
    () => ({
      settings,
      updateSettings,
      roster,
      setRoster,
      quickNames,
      addQuickName,
      removeQuickName,
      clearQuickNames,
      sparringRecords,
      poomsaeRecords,
      addRecord,
      deleteRecord,
      clearRecords,
    }),
    [
      settings, updateSettings, roster, setRoster, quickNames, addQuickName, removeQuickName,
      clearQuickNames, sparringRecords, poomsaeRecords, addRecord, deleteRecord, clearRecords,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
