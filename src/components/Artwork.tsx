import React from 'react';
import { Disc3, Music2 } from 'lucide-react';
import type { ArtworkShape } from '../types/media';

interface ArtworkProps {
  src?: string;
  alt: string;
  colors?: [string, string, string];
  shape?: ArtworkShape;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full';
  className?: string;
  showVinylHint?: boolean;
}

const SIZE_MAP = {
  xs: 'w-10 h-10',
  sm: 'w-12 h-12',
  md: 'w-16 h-16',
  lg: 'w-32 h-32',
  xl: 'w-44 h-44',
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
      return 'rounded-2xl';
  }
}

export const Artwork: React.FC<ArtworkProps> = ({
  src,
  alt,
  colors = ['#FF6A3D', '#E11D48', '#4F46E5'],
  shape = 'rounded',
  size = 'sm',
  className = '',
  showVinylHint = false,
}) => {
  const radius = getShapeRadiusClass(shape);
  const sizeClass = SIZE_MAP[size];

  if (src) {
    return (
      <div
        className={`relative overflow-hidden shrink-0 ${sizeClass} ${radius} bg-[var(--bg-subtle)] ${className}`}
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
      className={`relative overflow-hidden shrink-0 flex items-center justify-center ${sizeClass} ${radius} ${className}`}
      style={{
        background: `linear-gradient(135deg, ${colors[0]} 0%, ${colors[1]} 55%, ${colors[2]} 100%)`,
      }}
    >
      <div
        className="absolute inset-0 opacity-25"
        style={{
          background:
            'radial-gradient(circle at 28% 22%, rgba(255,255,255,0.65), transparent 52%)',
        }}
      />
      {showVinylHint ? (
        <Disc3 className="w-[46%] h-[46%] text-white/90 relative z-10 drop-shadow-md" strokeWidth={1.6} />
      ) : (
        <Music2 className="w-[42%] h-[42%] text-white/90 relative z-10 drop-shadow-md" strokeWidth={1.8} />
      )}
    </div>
  );
};
