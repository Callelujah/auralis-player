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
    settings,
  } = useApp();

  if (!currentTrack) return null;

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const isDocked = settings.appearance.navLayout === 'docked';

  return (
    <div
      className="fixed inset-x-0 z-40 px-3 pointer-events-none animate-slide-up"
      style={{
        bottom: isDocked
          ? 'calc(70px + var(--safe-bottom))'
          : settings.appearance.navLayout === 'compact'
            ? 'calc(74px + var(--safe-bottom))'
            : 'calc(82px + var(--safe-bottom))',
      }}
    >
      <div
        role="region"
        aria-label="Mini player"
        className="pointer-events-auto relative mx-auto max-w-md glass rounded-2xl shadow-[var(--shadow-float)] overflow-hidden"
      >
        <div
          onClick={() => setPlayerOpen(true)}
          className="flex items-center gap-3 px-2.5 py-2 cursor-pointer"
        >
          <Artwork
            src={currentTrack.artwork}
            alt={currentTrack.title}
            colors={currentTrack.dominantColors}
            shape={settings.appearance.artworkShape === 'circle' ? 'circle' : 'rounded'}
            size="xs"
            className="ring-1 ring-white/10"
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="text-[13.5px] font-semibold truncate text-[var(--text)]">
                {currentTrack.title}
              </p>
              {isPlaying && (
                <span className="inline-flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
                  {[0, 0.2, 0.4].map((d, i) => (
                    <span
                      key={i}
                      className="w-[2.5px] h-full rounded-full animate-eq-bar"
                      style={{ background: 'var(--accent)', animationDelay: `${d}s` }}
                    />
                  ))}
                </span>
              )}
            </div>
            <p className="text-[11.5px] truncate text-[var(--text-secondary)]">
              {currentTrack.artist}
              <span className="mx-1.5 opacity-40">•</span>
              <span className="uppercase text-[10px] font-medium tracking-wide opacity-80">
                {currentTrack.extension}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => togglePlay()}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-9 h-9 rounded-full flex items-center justify-center text-white shadow-md transition-transform active:scale-95 cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>
            <button
              onClick={() => playNext()}
              aria-label="Next track"
              className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Hairline progress bar */}
        <div className="h-[2.5px] w-full bg-[var(--bg-subtle)]">
          <div
            className="h-full transition-[width] duration-200 ease-linear"
            style={{ width: `${progress}%`, background: 'var(--accent)' }}
          />
        </div>
      </div>
    </div>
  );
};
