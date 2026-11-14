/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ className = '', size = 'md', showSubtitle = true }) => {
  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-12 h-12'
  };

  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl'
  };

  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      {/* Abstract Constellation & Architectural Spark Symbol */}
      <div className={`relative ${iconSizes[size]} shrink-0 flex items-center justify-center`}>
        <div className="absolute inset-0 rounded-xl bg-gradient-to-tr from-[#8B5CF6]/30 via-[#D4AF37]/20 to-transparent blur-[2px]" />
        <svg
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full relative z-10 drop-shadow-[0_0_12px_rgba(212,175,55,0.35)]"
        >
          {/* Subtle Constellation Lines */}
          <path
            d="M8 38L24 10L40 38L24 28L8 38Z"
            stroke="url(#constellation-gold)"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="opacity-70"
          />
          <path
            d="M24 10V28M14 24H34"
            stroke="url(#constellation-violet)"
            strokeWidth="1"
            strokeDasharray="2 3"
            className="opacity-60"
          />

          {/* Central Architectural Forge Spark */}
          <path
            d="M24 4L26.5 19.5L42 22L26.5 24.5L24 40L21.5 24.5L6 22L21.5 19.5L24 4Z"
            fill="url(#spark-gradient)"
            className="transition-transform duration-500 hover:rotate-45"
          />
          <circle cx="24" cy="22" r="2.5" fill="#FFFDF8" />
          <circle cx="8" cy="38" r="1.5" fill="#D4AF37" />
          <circle cx="40" cy="38" r="1.5" fill="#D4AF37" />
          <circle cx="24" cy="10" r="1.5" fill="#A78BFA" />

          {/* Gradient Definitions */}
          <defs>
            <linearGradient id="constellation-gold" x1="8" y1="10" x2="40" y2="38" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F3E5AB" />
              <stop offset="0.5" stopColor="#D4AF37" />
              <stop offset="1" stopColor="#8B5CF6" />
            </linearGradient>
            <linearGradient id="constellation-violet" x1="14" y1="24" x2="34" y2="24" gradientUnits="userSpaceOnUse">
              <stop stopColor="#8B5CF6" />
              <stop offset="1" stopColor="#EC4899" />
            </linearGradient>
            <linearGradient id="spark-gradient" x1="6" y1="4" x2="42" y2="40" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FFF9EB" />
              <stop offset="0.3" stopColor="#F3E5AB" />
              <stop offset="0.7" stopColor="#D4AF37" />
              <stop offset="1" stopColor="#8B5CF6" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      {/* Brand Typographic Lockup */}
      <div className="flex flex-col">
        <div className="flex items-center gap-1.5 leading-none">
          <span className={`font-extrabold tracking-tight text-white font-display ${textSizes[size]}`}>
            NEXORA
          </span>
          <span className={`font-light tracking-wide text-transparent bg-clip-text bg-gradient-to-r from-[#F3E5AB] via-[#D4AF37] to-[#A78BFA] font-display ${textSizes[size]}`}>
            SiteForge™
          </span>
        </div>
        {showSubtitle && (
          <span className="text-[9px] uppercase tracking-widest text-[#8F99AC] mt-1 font-mono">
            Nexora Ecosystem
          </span>
        )}
      </div>
    </div>
  );
};
