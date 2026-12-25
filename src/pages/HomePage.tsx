import React from 'react';
import { ArrowLeft, Flame } from 'lucide-react';

interface HomePageProps {
  onGoToHabits: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onGoToHabits }) => {
  return (
    <section
      className="relative flex min-h-[calc(100dvh-3.5rem)] w-full flex-col items-center justify-center px-5 py-16 sm:px-8 sm:py-24 lg:min-h-dvh"
      aria-label="My Day"
    >
      <div className="relative flex w-full max-w-3xl flex-col items-center text-center">
        <h1
          dir="ltr"
          className="animate-fade-rise font-display text-[clamp(2.75rem,12vw,8.5rem)] font-light leading-[1.02] tracking-[0.2em] text-[#f5f5f4] drop-shadow-[0_10px_36px_rgba(0,0,0,0.85)] select-none sm:tracking-[0.28em]"
        >
          My <span className="font-medium text-red-600">Day</span>
        </h1>
        <div
          aria-hidden="true"
          className="animate-line-expand mt-7 h-px w-20 origin-center bg-gradient-to-r from-transparent via-red-600 to-transparent sm:mt-8 sm:w-28"
        />

        <button
          type="button"
          onClick={onGoToHabits}
          className="animate-fade-rise group mt-9 inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full border border-white/[0.14] bg-[#0e0e12]/78 px-6 py-3 text-sm font-medium text-zinc-100 backdrop-blur-md shadow-[0_12px_36px_rgba(0,0,0,0.5)] transition-all duration-200 hover:border-red-600/80 hover:bg-red-600/18 hover:text-white focus:outline-none focus:ring-2 focus:ring-red-600/40 sm:mt-10 sm:px-7"
        >
          <Flame className="h-4 w-4 shrink-0 text-red-500 transition-transform duration-200 group-hover:scale-110" />
          <span className="whitespace-nowrap">الذهاب إلى العادات اليومية</span>
          <ArrowLeft className="h-4 w-4 shrink-0 text-zinc-300 transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:text-white" />
        </button>
      </div>
    </section>
  );
};
