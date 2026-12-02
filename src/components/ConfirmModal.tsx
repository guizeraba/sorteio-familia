import React, { useEffect, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'neutral';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
  variant = 'neutral',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const cancelBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const confirmClasses =
    variant === 'danger'
      ? 'bg-wine hover:bg-wine-dark text-ivory focus-visible:ring-wine/40'
      : 'bg-pine hover:bg-pine-dark text-ivory focus-visible:ring-pine/40';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-graphite/55 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      aria-describedby="confirm-modal-desc"
    >
      <div className="w-full max-w-md bg-white border border-ivory-border rounded-3xl shadow-xl p-6 space-y-5 animate-pop">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                variant === 'danger' ? 'bg-wine-soft text-wine' : 'bg-pine-soft text-pine'
              }`}
            >
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 id="confirm-modal-title" className="font-display text-lg font-bold text-graphite">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            aria-label="Fechar caixa de confirmação"
            className="p-1.5 rounded-lg text-graphite-muted hover:text-graphite hover:bg-ivory cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <p id="confirm-modal-desc" className="text-sm text-graphite-muted leading-relaxed">
          {description}
        </p>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl border border-ivory-border bg-white text-graphite font-semibold text-sm hover:bg-ivory transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/40"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`w-full sm:w-auto px-4 py-2.5 min-h-[44px] rounded-xl font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60 focus-visible:outline-none focus-visible:ring-4 ${confirmClasses}`}
          >
            {loading ? 'Processando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
