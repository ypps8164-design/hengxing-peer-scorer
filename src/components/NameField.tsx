import { useCallback, useMemo, useRef, useState } from 'react';
import { Users, X, Clock3, BookUser } from 'lucide-react';
import { useOutside } from '../hooks';
import { useStore } from '../store';

export type Accent = 'blue' | 'red' | 'volt' | 'slate';

const ACCENT: Record<Accent, { ring: string; label: string; dot: string }> = {
  blue: { ring: 'bg-chung/25 ring-chung/60', label: 'text-sky-300', dot: 'bg-chung' },
  red: { ring: 'bg-hong/20 ring-hong/60', label: 'text-rose-300', dot: 'bg-hong' },
  volt: { ring: 'bg-volt/10 ring-volt/50', label: 'text-volt', dot: 'bg-volt' },
  slate: { ring: 'bg-ink-700 ring-white/10', label: 'text-slate-400', dot: 'bg-slate-400' },
};

interface Props {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  accent?: Accent;
  align?: 'left' | 'right' | 'center';
  className?: string;
  invalid?: boolean;
}

/**
 * 名字欄位：可自由打字，或點右側名單鍵／欄位後從「今日快選」「班級名單」一鍵帶入。
 * 名單鍵不會叫出虛擬鍵盤，適合平板現場快速操作。
 */
export function NameField({ id, label, value, onChange, placeholder = '點選或輸入姓名', accent = 'slate', align = 'left', className = '', invalid }: Props) {
  const { roster, quickNames, addQuickName } = useStore();
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    setTyping(false);
  }, []);
  const ref = useOutside<HTMLDivElement>(open, close);
  const a = ACCENT[accent];

  const filter = typing ? value.trim() : '';
  const quick = useMemo(() => quickNames.filter((n) => !roster.includes(n) && (!filter || n.includes(filter))), [quickNames, roster, filter]);
  const list = useMemo(() => roster.filter((n) => !filter || n.includes(filter)), [roster, filter]);

  const pick = (n: string) => {
    onChange(n);
    inputRef.current?.blur();
    close();
  };

  const commitTyped = () => {
    const n = value.trim();
    if (n !== value) onChange(n);
    if (n && !roster.includes(n)) addQuickName(n);
  };

  const pos = align === 'right' ? 'right-0' : align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0';

  return (
    <div ref={ref} className={`relative min-w-0 ${className}`}>
      <div
        className={`flex h-[3.25rem] items-center gap-1 rounded-xl pl-3 pr-1 ring-2 transition ${a.ring} ${
          invalid && !value.trim() ? '!ring-volt animate-pulse' : ''
        }`}
      >
        <label htmlFor={id} className="flex min-w-0 flex-1 flex-col leading-none" onPointerDown={() => setOpen(true)}>
          <span className={`flex items-center gap-1.5 text-[0.8rem] font-bold tracking-wider ${a.label}`}>
            <span className={`inline-block h-2 w-2 rounded-full ${a.dot}`} />
            {label}
          </span>
          <input
            id={id}
            ref={inputRef}
            value={value}
            autoComplete="off"
            enterKeyHint="done"
            placeholder={placeholder}
            onFocus={() => {
              setOpen(true);
              setTyping(true);
            }}
            onChange={(e) => onChange(e.target.value)}
            onBlur={commitTyped}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitTyped();
                inputRef.current?.blur();
                close();
              }
            }}
            className="mt-1 w-full min-w-0 truncate bg-transparent text-xl font-bold text-white placeholder:text-base placeholder:font-medium placeholder:text-slate-500 focus:outline-none"
          />
        </label>
        {value && (
          <button
            id={`${id}-clear`}
            className="icon-btn !h-10 !min-w-10 text-slate-400"
            aria-label={`清除${label}`}
            onClick={() => {
              onChange('');
              setOpen(true);
            }}
          >
            <X size={18} />
          </button>
        )}
        <button
          id={`${id}-pick`}
          className={`icon-btn !h-10 !min-w-11 ${open && !typing ? 'bg-white/10 text-white' : 'text-slate-300'}`}
          aria-label={`從名單選擇${label}`}
          onClick={() => {
            inputRef.current?.blur();
            setTyping(false);
            setOpen((o) => !(o && !typing));
          }}
        >
          <Users size={20} />
        </button>
      </div>

      {open && (
        <div className={`panel animate-rise absolute top-full z-40 mt-2 w-[min(32rem,92vw)] rounded-2xl p-3 ring-1 ring-white/10 ${pos}`}>
          {quick.length === 0 && list.length === 0 ? (
            <p className="px-2 py-4 text-center text-base text-slate-400">
              {filter ? (
                <>按「完成」即可使用「{filter}」，並自動加入今日快選</>
              ) : (
                <>尚無名單。可直接輸入姓名，或到右上角「名單」貼上全班名單。</>
              )}
            </p>
          ) : (
            <div className="scroll-y max-h-[46vh] space-y-3">
              {quick.length > 0 && (
                <Section icon={<Clock3 size={14} />} title="今日快選">
                  {quick.map((n) => (
                    <NameChip key={`q-${n}`} name={n} active={n === value} onPick={pick} />
                  ))}
                </Section>
              )}
              {list.length > 0 && (
                <Section icon={<BookUser size={14} />} title={`班級名單（${list.length}）`}>
                  {list.map((n) => (
                    <NameChip key={`r-${n}`} name={n} active={n === value} onPick={pick} />
                  ))}
                </Section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-1.5 px-1 text-sm font-bold tracking-wider text-slate-400">
        {icon}
        {title}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function NameChip({ name, active, onPick }: { name: string; active: boolean; onPick: (n: string) => void }) {
  return (
    <button
      type="button"
      className={`chip !px-4 !py-2 !text-lg ${active ? '!bg-volt !text-ink' : 'hover:bg-ink-600'}`}
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => onPick(name)}
    >
      {name}
    </button>
  );
}
