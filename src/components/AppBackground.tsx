import React from 'react';

interface AppBackgroundProps {
  /** 'hero' keeps the dial crisp and vivid (Home / Auth); 'content' softens it for dense reading views */
  intensity?: 'hero' | 'content';
  /** Offsets the background center on desktop so it aligns with the main viewport next to the sidebar */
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
      className={`pointer-events-none fixed inset-0 z-0 select-none overflow-hidden bg-[#141418] transition-opacity duration-500 ${
        offsetForSidebar ? 'lg:ms-64' : ''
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
              ? 'scale-[1.02] brightness-[1.12] opacity-[0.76] sm:opacity-[0.82]'
              : 'scale-[1.04] brightness-[1.1] opacity-[0.46] blur-[1.5px] sm:opacity-[0.52]'
          }`}
        />
      </picture>

      {/* Subtle dark charcoal vignette + vertical scrim preserving crimson glow and text contrast */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          isHero
            ? 'bg-[radial-gradient(ellipse_at_center,rgba(20,20,24,0.12)_0%,rgba(20,20,24,0.44)_62%,rgba(20,20,24,0.78)_100%)]'
            : 'bg-[radial-gradient(ellipse_at_center,rgba(20,20,24,0.34)_0%,rgba(20,20,24,0.62)_60%,rgba(20,20,24,0.82)_100%)]'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#141418]/48 via-transparent to-[#141418]/62" />
    </div>
  );
};
