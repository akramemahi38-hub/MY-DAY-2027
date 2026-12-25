import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel,
  onConfirm,
  onCancel,
}) => {
  const { t } = useLanguage();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-xl border border-white/[0.12] bg-[#18181f]/94 p-5 backdrop-blur-xl shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
            <div>
              <h3 id="confirm-dialog-title" className="text-base font-semibold text-[#f5f5f4]">
                {title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.common.close}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800/80 hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[40px] rounded-lg border border-white/[0.12] px-4 py-2 text-sm font-medium text-zinc-200 transition-colors hover:bg-zinc-800/80 hover:text-white whitespace-nowrap shrink-0"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-[40px] rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 whitespace-nowrap shrink-0"
          >
            {confirmLabel ?? t.common.delete}
          </button>
        </div>
      </div>
    </div>
  );
};
