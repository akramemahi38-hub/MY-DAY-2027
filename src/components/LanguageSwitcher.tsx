import React from 'react';
import { Globe } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

interface LanguageSwitcherProps {
  compact?: boolean;
  className?: string;
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({
  compact = false,
  className = '',
}) => {
  const { lang, setLang, toggleLang, t } = useLanguage();

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleLang}
        aria-label={t.nav.language}
        className={`inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#18181f]/80 px-2.5 text-xs font-medium text-zinc-200 backdrop-blur-md transition-colors hover:border-red-600/60 hover:text-white whitespace-nowrap shrink-0 ${className}`}
      >
        <Globe className="h-3.5 w-3.5 text-red-500" />
        <span>{lang === 'ar' ? 'EN' : 'العربية'}</span>
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={t.nav.language}
      className={`flex items-center rounded-lg border border-white/[0.1] bg-[#121217]/85 p-1 backdrop-blur-md ${className}`}
    >
      <button
        type="button"
        onClick={() => setLang('ar')}
        aria-pressed={lang === 'ar'}
        className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
          lang === 'ar'
            ? 'bg-red-600 text-white'
            : 'text-zinc-400 hover:text-zinc-100'
        }`}
      >
        العربية
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
          lang === 'en'
            ? 'bg-red-600 text-white'
            : 'text-zinc-400 hover:text-zinc-100'
        }`}
      >
        English
      </button>
    </div>
  );
};
