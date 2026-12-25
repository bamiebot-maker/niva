import React, { useId } from 'react';

interface NivaLogoProps {
  size?: 'sm' | 'md' | 'lg';
  light?: boolean;
}

export const NivaLogo: React.FC<NivaLogoProps> = ({ size = 'md', light = false }) => {
  const gradId = useId();
  const iconCls = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const textCls = size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-3xl' : 'text-2xl';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg className={`${iconCls} shrink-0`} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id={gradId} x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop stopColor="#F97316" />
            <stop offset="1" stopColor="#0D9488" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="32" height="32" rx="10" fill={`url(#${gradId})`} />
        <path
          d="M11 24V12L25 24V12"
          stroke="white"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className={`font-syne ${textCls} font-bold tracking-tight ${
          light ? 'text-white' : 'text-[#111018]'
        }`}
      >
        Niva
      </span>
    </span>
  );
};
