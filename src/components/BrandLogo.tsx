import React from 'react';

export const MECHAMO_LOGO_PATH = '/assets/aistudio/1797893757434_de5d2c84.png';

interface BrandLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showWordmarkText?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  xs: 'w-[42px] h-[28px]',
  sm: 'w-[60px] h-[40px]',
  md: 'w-[78px] h-[52px]',
  lg: 'w-[120px] h-[80px]',
  xl: 'w-[168px] h-[112px]',
};

/**
 * Displays the official Mechamo winged emblem & wordmark logo cleanly cropped
 * to remove the dark outer padding and blend seamlessly on dark surfaces.
 */
export function BrandLogo({
  size = 'sm',
  className = '',
  showWordmarkText = false,
}: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2 shrink-0 ${className}`}>
      <span
        className={`relative block overflow-hidden shrink-0 ${SIZE_CLASSES[size]}`}
      >
        <img
          src={MECHAMO_LOGO_PATH}
          alt="Mechamo"
          draggable={false}
          className="w-full h-full object-cover object-[50%_46%] select-none mix-blend-lighten"
        />
      </span>
      {showWordmarkText && (
        <span className="font-display text-lg font-bold tracking-[0.08em] bg-gradient-to-r from-[#FFB347] via-[#F5A623] to-[#F59E0B] bg-clip-text text-transparent uppercase leading-none">
          MECHAMO
        </span>
      )}
    </span>
  );
}
