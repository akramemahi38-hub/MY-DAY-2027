import React from 'react';

interface AppBackgroundProps {
  /** 'hero' keeps the dial crisp and vivid (Home / Auth); 'content' softens it for dense reading views */
  intensity?: 'hero' | 'content';
  /** Offsets the background center on desktop so it aligns with the main viewport next to the RTL sidebar */
  offsetForSidebar?: boolean;
}

export const AppBackground: React.FC<AppBackgroundProps> = ({
  intensity = 'content',
  offsetForSidebar = false,
}) => {
  const isHero = intensity === 'hero';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 select-none overflow-hidden bg-[#080809] transition-opacity duration-500 ${
        offsetForSidebar ? 'lg:mr-64' : ''
      }`}
    >
      <picture className="block h-full w-full">
        <source media="(min-width: 768px)" srcSet="./assets/aistudio/bg-desktop.webp" type="image/webp" />
        <source media="(min-width: 768px)" srcSet="./assets/aistudio/image_e2bee24d.png" type="image/png" />
        <source srcSet="./assets/aistudio/bg-mobile.webp" type="image/webp" />
        <img
          src="./assets/aistudio/image_4e427d12.png"
          alt=""
          decoding="async"
          fetchPriority="high"
          className={`h-full w-full object-cover object-center transition-[opacity,transform,filter] duration-500 ${
            isHero
              ? 'scale-[1.02] opacity-[0.62] sm:opacity-[0.68]'
              : 'scale-[1.04] opacity-[0.34] blur-[1.5px] sm:opacity-[0.38]'
          }`}
        />
      </picture>

      {/* Subtle dark vignette + vertical scrim preserving crimson glow while guaranteeing text contrast */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          isHero
            ? 'bg-[radial-gradient(ellipse_at_center,rgba(8,8,9,0.22)_0%,rgba(8,8,9,0.62)_62%,rgba(8,8,9,0.92)_100%)]'
            : 'bg-[radial-gradient(ellipse_at_center,rgba(8,8,9,0.52)_0%,rgba(8,8,9,0.8)_60%,rgba(8,8,9,0.95)_100%)]'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#080809]/65 via-transparent to-[#080809]/80" />
    </div>
  );
};
