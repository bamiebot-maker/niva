import React from 'react';

export const NivaLogo: React.FC<{ size?: 'sm' | 'md' | 'lg'; light?: boolean }> = ({
  size = 'md',
  light = false,
}) => {
  const box = size === 'sm' ? 'h-8 w-8 rounded-lg text-sm' : size === 'lg' ? 'h-11 w-11 rounded-xl text-lg' : 'h-9 w-9 rounded-xl text-base';
  const text = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`inline-flex ${box} items-center justify-center bg-[#EDFC47] text-[#0A0A0A] font-extrabold tracking-tighter shadow-sm`}
      >
        N
      </span>
      <span
        className={`font-syne ${text} font-extrabold tracking-[-0.04em] ${
          light ? 'text-white' : 'text-[#0A0A0A]'
        }`}
      >
        niva<span className="inline-block ml-0.5 h-1.5 w-1.5 rounded-full bg-[#EDFC47] align-baseline" />
      </span>
    </span>
  );
};
