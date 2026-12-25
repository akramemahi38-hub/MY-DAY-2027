import React from 'react';

export const HomePage: React.FC = () => {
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
      </div>
    </section>
  );
};
