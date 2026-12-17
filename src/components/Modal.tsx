import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'full';
  z?: string;
}

const SIZE = {
  sm: 'w-[min(30rem,92vw)] max-h-[86vh]',
  md: 'w-[min(44rem,94vw)] max-h-[90vh]',
  lg: 'w-[min(60rem,96vw)] h-[min(44rem,92vh)]',
  full: 'w-[calc(100vw-2rem)] h-[calc(100vh-2rem)]',
};

export function Modal({ open, onClose, title, icon, children, footer, size = 'md', z = 'z-50' }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className={`fixed inset-0 ${z} flex items-center justify-center scrim`} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={`panel animate-rise flex flex-col overflow-hidden rounded-2xl ${SIZE[size]}`}>
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-white/5 px-5">
          {icon && <span className="text-volt">{icon}</span>}
          <h2 className="flex-1 text-xl font-bold tracking-wide text-white">{title}</h2>
          <button id="modal-close" className="icon-btn" onClick={onClose} aria-label="關閉">
            <X size={22} />
          </button>
        </header>
        <div className="scroll-y min-h-0 flex-1">{children}</div>
        {footer && <footer className="shrink-0 border-t border-white/5 px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}

interface ConfirmProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ open, title, message, confirmLabel = '確定', danger, onConfirm, onCancel }: ConfirmProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title} size="sm" z="z-[70]">
      <div className="px-5 py-5 text-lg leading-relaxed text-slate-300">{message}</div>
      <div className="flex justify-end gap-3 px-5 pb-5">
        <button id="confirm-cancel" className="tactile h-12 rounded-xl bg-ink-600 px-6 text-lg font-bold text-slate-200" onClick={onCancel}>
          取消
        </button>
        <button
          id="confirm-ok"
          className={`tactile h-12 rounded-xl px-6 text-lg font-bold ${danger ? 'bg-hong text-white' : 'bg-volt text-ink'}`}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
