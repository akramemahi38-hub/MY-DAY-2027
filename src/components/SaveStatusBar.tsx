import React from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import type { SaveStatus } from '../types/database';
import { useLanguage } from '../lib/i18n';

interface SaveStatusBarProps {
  status: SaveStatus;
  message: string | null;
  onDismiss: () => void;
}

export const SaveStatusBar: React.FC<SaveStatusBarProps> = ({ status, message, onDismiss }) => {
  const { t } = useLanguage();
  if (status === 'idle' || !message) return null;

  const isError = status === 'error';
  const isSaved = status === 'saved';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`fixed inset-x-4 bottom-4 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-sm backdrop-blur-xl shadow-2xl transition-opacity sm:start-auto sm:end-5 sm:bottom-5 sm:max-w-md ${
        isError
          ? 'border-red-900/70 bg-[#241316]/94 text-red-200'
          : isSaved
          ? 'border-white/[0.14] bg-[#1a1a22]/94 text-zinc-100'
          : 'border-white/[0.1] bg-[#18181f]/94 text-zinc-200'
      }`}
    >
      {status === 'saving' && <Loader2 className="h-4 w-4 shrink-0 animate-spin text-red-500" />}
      {isSaved && <CheckCircle2 className="h-4 w-4 shrink-0 text-red-500" />}
      {isError && <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />}
      <span className="leading-snug">{message}</span>
      {status !== 'saving' && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t.common.dismissMessage}
          className="ms-1 rounded p-1 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};
