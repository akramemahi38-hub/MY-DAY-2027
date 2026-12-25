import React from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import type { SaveStatus } from '../types/database';

interface SaveStatusBarProps {
  status: SaveStatus;
  message: string | null;
  onDismiss: () => void;
}

export const SaveStatusBar: React.FC<SaveStatusBarProps> = ({ status, message, onDismiss }) => {
  if (status === 'idle' || !message) return null;

  const isError = status === 'error';
  const isSaved = status === 'saved';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`fixed right-4 bottom-4 left-4 z-50 flex items-center gap-3 rounded-xl border px-4 py-3 text-sm backdrop-blur-xl shadow-2xl transition-opacity sm:right-auto sm:bottom-5 sm:left-5 sm:max-w-md ${
        isError
          ? 'border-red-900/70 bg-[#1a0b0d]/92 text-red-200'
          : isSaved
          ? 'border-white/[0.12] bg-[#121217]/92 text-zinc-100'
          : 'border-white/[0.08] bg-[#0e0e12]/92 text-zinc-300'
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
          aria-label="إخفاء الرسالة"
          className="mr-1 rounded p-1 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
};
