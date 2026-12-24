import {X} from 'lucide-react';
import {useEffect, type ReactNode} from 'react';
import {useLanguage} from '../../lib/i18n.tsx';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-lg',
}: ModalProps) {
  const {t} = useLanguage();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#1D1626]/48 p-0 backdrop-blur-[3px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`animate-fade-rise relative flex max-h-[90vh] w-full ${maxWidthClass} flex-col rounded-t-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-float)] sm:rounded-3xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-6 py-4">
          <div>
            <h3 className="text-[18px] leading-snug font-semibold tracking-tight text-[var(--text-primary)]">{title}</h3>
            {subtitle && <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-soft)] hover:text-[var(--text-primary)]"
            aria-label={t('Close dialog', 'إغلاق النافذة')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export interface ToastItem {
  id: number;
  message: string;
  tone?: 'success' | 'error' | 'info';
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="pointer-events-none fixed end-4 bottom-24 z-50 flex flex-col gap-2 sm:bottom-6 sm:end-6"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const bg =
          t.tone === 'error'
            ? 'bg-[#B35D72] text-white'
            : t.tone === 'success'
              ? 'bg-[#5B7D55] text-white'
              : 'bg-[var(--text-primary)] text-[var(--bg-surface)]';
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onDismiss(t.id)}
            className={`animate-fade-rise pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-2.5 text-start text-[14px] leading-snug font-medium shadow-lg ${bg}`}
          >
            <span>{t.message}</span>
          </button>
        );
      })}
    </div>
  );
}
