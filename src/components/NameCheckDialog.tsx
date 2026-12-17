import { UserCheck } from 'lucide-react';
import { Modal } from './Modal';
import { NameField, type Accent } from './NameField';

export interface NameCheckField {
  key: string;
  label: string;
  value: string;
  accent: Accent;
}

interface Props {
  open: boolean;
  fields: NameCheckField[];
  onChange: (key: string, v: string) => void;
  onSubmit: () => void;
  onSkip: () => void;
  onCancel: () => void;
}

/** 存檔前檢查人物欄位，未填者可快速補填 */
export function NameCheckDialog({ open, fields, onChange, onSubmit, onSkip, onCancel }: Props) {
  const missing = fields.filter((f) => !f.value.trim());
  return (
    <Modal open={open} onClose={onCancel} title="存檔前請補上姓名" icon={<UserCheck size={22} />} size="md" z="z-[60]">
      <div className="space-y-4 px-5 py-5">
        <p className="text-base text-slate-400">
          {missing.length > 0 ? `還有 ${missing.length} 個欄位未填，點右側名單鍵可一鍵帶入。` : '姓名都填好了，可以亮分囉！'}
        </p>
        <div className="space-y-3">
          {fields.map((f) => (
            <NameField key={f.key} id={`fill-${f.key}`} label={f.label} value={f.value} accent={f.accent} invalid onChange={(v) => onChange(f.key, v)} />
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 px-5 pb-5">
        <button id="fill-skip" className="h-12 px-2 text-base font-semibold text-slate-400 underline-offset-4 hover:underline" onClick={onSkip}>
          略過，以「未填」存檔
        </button>
        <div className="flex gap-3">
          <button id="fill-cancel" className="tactile h-12 rounded-xl bg-ink-600 px-5 text-lg font-bold" onClick={onCancel}>
            返回
          </button>
          <button
            id="fill-submit"
            disabled={missing.length > 0}
            className="tactile h-12 rounded-xl bg-volt px-6 text-lg font-bold text-ink"
            onClick={onSubmit}
          >
            存檔並亮分
          </button>
        </div>
      </div>
    </Modal>
  );
}
