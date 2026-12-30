import React from 'react';
import type { ArtworkShape } from '../types/media';

interface ArtworkProps {
  src?: string;
  alt: string;
  colors?: [string, string, string];
  shape?: ArtworkShape;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full';
  className?: string;
  showVinylHint?: boolean;
  monogram?: boolean;
  cornerNote?: boolean;
}

const SIZE_MAP = {
  xs: 'w-9 h-9',
  sm: 'w-11 h-11',
  md: 'w-14 h-14',
  lg: 'w-28 h-28',
  xl: 'w-40 h-40',
  full: 'w-full h-full',
};

export function getShapeRadiusClass(shape: ArtworkShape = 'rounded'): string {
  switch (shape) {
    case 'square':
      return 'rounded-none';
    case 'circle':
      return 'rounded-full';
    case 'elevated':
      return 'rounded-3xl shadow-2xl';
    case 'rounded':
    default:
      return 'rounded-xl';
  }
}

/**
 * Displays ONLY authentic embedded/album artwork when `src` is present.
 * Otherwise displays the unified Aura default neon-note artwork so files
 * without embedded covers never show random or mismatched images.
 */
export const Artwork: React.FC<ArtworkProps> = ({
  src,
  alt,
  shape = 'rounded',
  size = 'sm',
  className = '',
}) => {
  const radius = getShapeRadiusClass(shape);
  const sizeClass = SIZE_MAP[size];

  if (src) {
    return (
      <div
        className={`relative overflow-hidden shrink-0 ${sizeClass} ${radius} bg-[#090B12] ${className}`}
      >
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden shrink-0 flex items-center justify-center ${sizeClass} ${radius} bg-[#090B12] ring-1 ring-white/10 ${className}`}
    >
      <img
        src="/icons/icon.svg"
        alt={alt}
        loading="lazy"
        decoding="async"
        className="w-full h-full object-cover opacity-95"
      />
    </div>
  );
};
