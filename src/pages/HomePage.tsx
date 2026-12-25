import React from 'react';
import { ArrowLeft, Flame } from 'lucide-react';

interface HomePageProps {
  onGoToHabits: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({ onGoToHabits }) => {
  return (
    <section
      className="relative flex min-h-[calc(100dvh-5rem)] w-full flex-col items-center justify-center px-6 py-24 lg:min-h-dvh"
      aria-label="My Day"
    >
      {/* Extremely subtle ambient crimson depth behind the focal title */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute top-1/2 left-1/2 h-[420px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-700/[0.06] blur-[120px]" />
      </div>

      <div className="relative flex flex-col items-center text-center">
        <h1
          dir="ltr"
          className="animate-fade-rise font-display text-[clamp(3.25rem,11vw,8.5rem)] font-light leading-none tracking-[0.22em] text-[#f5f5f4] select-none sm:tracking-[0.28em]"
        >
          My <span className="font-medium text-red-600">Day</span>
        </h1>
        <div
          aria-hidden="true"
          className="animate-line-expand mt-8 h-px w-24 origin-center bg-gradient-to-r from-transparent via-red-600 to-transparent"
        />

        <button
          type="button"
          onClick={onGoToHabits}
          className="animate-fade-rise group mt-10 inline-flex min-h-[46px] items-center gap-2.5 rounded-full border border-[#27272e] bg-[#111114]/90 px-6 py-2.5 text-sm font-medium text-zinc-100 transition-all duration-200 hover:border-red-600/70 hover:bg-red-600/12 hover:text-white focus:outline-none focus:ring-2 focus:ring-red-600/40"
        >
          <Flame className="h-4 w-4 text-red-500 transition-transform duration-200 group-hover:scale-110" />
          <span>الذهاب إلى العادات اليومية</span>
          <ArrowLeft className="h-4 w-4 text-zinc-400 transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:text-white" />
        </button>
      </div>
    </section>
  );
};
