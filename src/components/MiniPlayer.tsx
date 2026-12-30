import React from 'react';
import { Pause, Play, SkipForward } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Artwork } from './Artwork';

export const MiniPlayer: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    togglePlay,
    playNext,
    setPlayerOpen,
  } = useApp();

  if (!currentTrack) return null;

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      className="fixed inset-x-0 z-40 px-3.5 pointer-events-none animate-slide-up"
      style={{
        bottom: 'max(14px, var(--safe-bottom))',
      }}
    >
      <div
        role="region"
        aria-label="Mini player"
        className="pointer-events-auto relative mx-auto max-w-md h-[50px] rounded-full shadow-[var(--shadow-float)] border border-[var(--border-strong)] glass flex items-center"
      >
        {/* Inner clip for subtle bottom hairline progress */}
        <div className="pointer-events-none absolute inset-0 rounded-full overflow-hidden">
          <div className="absolute bottom-0 inset-x-6 h-[2px] bg-[var(--bg-subtle)]">
            <div
              className="h-full transition-[width] duration-200 ease-linear"
              style={{ width: `${progress}%`, background: 'var(--accent)' }}
            />
          </div>
        </div>

        {/* Circular rotating vinyl/artwork disc on start edge */}
        <div
          onClick={() => setPlayerOpen(true)}
          className="relative z-10 -ms-0.5 w-[50px] h-[50px] rounded-full p-[4px] shrink-0 cursor-pointer shadow-lg ring-1 ring-white/15 flex items-center justify-center"
          style={{
            background:
              'repeating-radial-gradient(circle, #18181b 0px, #18181b 2px, #27272e 3px, #111115 4px)',
          }}
        >
          <div
            className={`w-full h-full rounded-full overflow-hidden animate-vinyl ${
              isPlaying ? '' : 'vinyl-paused'
            }`}
          >
            <Artwork
              src={currentTrack.artwork}
              alt={currentTrack.title}
              colors={currentTrack.dominantColors}
              shape="circle"
              size="full"
            />
          </div>
        </div>

        {/* Track Title & Artist */}
        <div
          onClick={() => setPlayerOpen(true)}
          className="relative z-10 min-w-0 flex-1 ps-2.5 pe-1 cursor-pointer"
        >
          <p className="text-[12.5px] font-semibold truncate text-[var(--text)] leading-tight">
            {currentTrack.title}
          </p>
          <p className="text-[10.5px] truncate text-[var(--text-secondary)] leading-tight mt-0.5">
            {currentTrack.artist}
          </p>
        </div>

        {/* Compact Controls */}
        <div
          className="relative z-10 flex items-center gap-0.5 pe-2 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => togglePlay()}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-8 h-8 rounded-full flex items-center justify-center border border-[var(--border-strong)] text-[var(--text)] hover:bg-[var(--bg-hover)] transition-transform active:scale-92 cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ms-0.5" />
            )}
          </button>
          <button
            onClick={() => playNext()}
            aria-label="Next track"
            className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5 fill-current" />
          </button>
        </div>
      </div>
    </div>
  );
};
