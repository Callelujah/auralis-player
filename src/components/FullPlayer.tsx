import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  Heart,
  ListMusic,
  ListPlus,
  Pause,
  Play,
  Quote,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Artwork } from './Artwork';
import { formatDuration } from '../services/formatSupport';
import { PLAYER_STYLES } from '../services/defaults';
import { audioEngine } from '../services/audioEngine';
import { registerBackHandler } from '../services/nativeMedia';

type PlayerPanel = 'art' | 'lyrics' | 'queue';

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export const FullPlayer: React.FC = () => {
  const {
    playerOpen,
    setPlayerOpen,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    shuffle,
    repeat,
    playbackRate,
    engineType,
    queueIds,
    tracks,
    settings,
    sleepTimerEndsAt,
    sleepEndOfTrack,
    setSleepTimer,
    togglePlay,
    playNext,
    playPrev,
    seekTo,
    toggleShuffle,
    cycleRepeat,
    setPlaybackSpeed,
    toggleFavoriteTrack,
    playTrack,
    removeFromQueue,
    clearQueue,
    setEqModalOpen,
    setAddToPlaylistTrack,
    setEditingTrack,
    updateAppearance,
    tr,
  } = useApp();

  const [panel, setPanel] = useState<PlayerPanel>('art');
  const [stylePickerOpen, setStylePickerOpen] = useState(false);
  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Android Back Button: close inner popover/panel before minimizing FullPlayer
  useEffect(() => {
    if (!playerOpen) return;
    if (!stylePickerOpen && !sleepMenuOpen && !speedMenuOpen && panel === 'art') return;
    return registerBackHandler(() => {
      if (stylePickerOpen) {
        setStylePickerOpen(false);
        return true;
      }
      if (sleepMenuOpen) {
        setSleepMenuOpen(false);
        return true;
      }
      if (speedMenuOpen) {
        setSpeedMenuOpen(false);
        return true;
      }
      if (panel !== 'art') {
        setPanel('art');
        return true;
      }
      return false;
    });
  }, [playerOpen, stylePickerOpen, sleepMenuOpen, speedMenuOpen, panel]);

  // Subtle live visualizer for gradient & xiaomi styles when Web Audio FX is connected
  useEffect(() => {
    if (!playerOpen || !isPlaying || !settings.audio.showVisualizer || settings.appearance.animationIntensity === 'off') {
      return;
    }
    let raf = 0;
    const data = new Uint8Array(64) as Uint8Array<ArrayBuffer>;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);
          const hasData = audioEngine.getAnalyserData(data);
          if (hasData) {
            const bars = 28;
            const gap = 3;
            const bw = (w - gap * (bars - 1)) / bars;
            ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#FF6A3D';
            for (let i = 0; i < bars; i++) {
              const v = data[i % data.length] / 255;
              const bh = Math.max(3, v * h);
              ctx.globalAlpha = 0.25 + v * 0.6;
              ctx.beginPath();
              ctx.roundRect(i * (bw + gap), h - bh, bw, bh, 3);
              ctx.fill();
            }
            ctx.globalAlpha = 1;
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [playerOpen, isPlaying, settings.audio.showVisualizer, settings.appearance.animationIntensity]);

  if (!playerOpen || !currentTrack) return null;

  const style = settings.appearance.playerStyle;
  const colors = currentTrack.dominantColors || ['#FF3A98', '#8B5CF6', '#22D3EE'];
  const remaining = Math.max(0, (duration || currentTrack.duration) - currentTime);
  const totalDur = Math.max(1, duration || currentTrack.duration || 1);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const queueTracks = queueIds
    .map((id) => tracks.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const sleepRemainingMin = sleepTimerEndsAt ? Math.max(1, Math.ceil((sleepTimerEndsAt - Date.now()) / 60000)) : null;

  const isAmoled = style === 'amoled';
  const isNeonVinyl = style === 'neon-vinyl';
  const isBlush = style === 'blush-minimal';
  const isLightMinimal =
    isBlush || (style === 'minimalist' && !document.documentElement.classList.contains('dark'));
  const fgClass = isLightMinimal ? 'text-[#1E1824]' : 'text-white';
  const mutedClass = isLightMinimal ? 'text-[#7A6B78]' : 'text-white/65';
  const subtleBg = isLightMinimal
    ? isBlush
      ? 'bg-rose-500/8 hover:bg-rose-500/14'
      : 'bg-slate-900/6 hover:bg-slate-900/12'
    : 'bg-white/10 hover:bg-white/16';

  const bgStyle: React.CSSProperties = isAmoled
    ? { background: '#000000' }
    : isBlush
      ? {
          background:
            'radial-gradient(circle at 50% 24%, #FCEBF1 0%, #FDF7F9 52%, #FAF2F6 100%)',
        }
      : isNeonVinyl
        ? {
            background:
              'radial-gradient(circle at 22% 30%, rgba(255,58,152,0.22), transparent 50%), radial-gradient(circle at 78% 28%, rgba(34,211,238,0.22), transparent 52%), radial-gradient(circle at 50% 82%, rgba(139,92,246,0.18), transparent 55%), linear-gradient(180deg, #0E1019 0%, #07080D 100%)',
          }
        : style === 'minimalist'
          ? { background: 'var(--bg)' }
          : style === 'gradient'
            ? {
                background: `radial-gradient(circle at 18% 12%, ${colors[0]}cc, transparent 58%), radial-gradient(circle at 86% 24%, ${colors[1]}aa, transparent 55%), radial-gradient(circle at 50% 95%, ${colors[2]}cc, transparent 60%), #09090D`,
              }
            : style === 'vinyl'
              ? {
                  background: `radial-gradient(circle at 50% 25%, ${colors[0]}55, transparent 60%), linear-gradient(180deg, #17151C 0%, #0B0A0F 100%)`,
                }
              : {
                  background: `radial-gradient(circle at 50% 18%, ${colors[0]}66, transparent 55%), radial-gradient(circle at 15% 85%, ${colors[1]}44, transparent 50%), #0B0B10`,
                };

  const firstLyricLine = currentTrack.lyrics
    ? currentTrack.lyrics
        .split('\n')
        .map((l) => l.replace(/\[\d{1,2}:\d{2}(\.\d+)?\]/g, '').trim())
        .find(Boolean)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden animate-sheet-up"
      style={bgStyle}
    >
      {/* Large artwork edge-to-edge backdrop */}
      {style === 'large-art' && panel === 'art' && (
        <div className="absolute inset-0 pointer-events-none">
          {currentTrack.artwork ? (
            <img
              src={currentTrack.artwork}
              alt=""
              className="w-full h-[68%] object-cover object-center transition-transform duration-700"
              style={{ transform: isPlaying ? 'scale(1.03)' : 'scale(1)' }}
            />
          ) : (
            <div
              className="w-full h-[68%]"
              style={{
                background: `linear-gradient(135deg, ${colors[0]} 0%, ${colors[1]} 55%, ${colors[2]} 100%)`,
              }}
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.08) 28%, rgba(8,8,12,0.88) 58%, #08080C 78%)',
            }}
          />
        </div>
      )}

      {/* Ambient blurred cover for Xiaomi signature style */}
      {style === 'xiaomi' && currentTrack.artwork && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <img
            src={currentTrack.artwork}
            alt=""
            className="w-full h-full object-cover scale-125 opacity-32 blur-3xl animate-float-glow"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/35 to-black/82" />
        </div>
      )}

      {/* Top Bar */}
      <div
        className={`relative z-10 px-4 pb-2 flex items-center justify-between ${fgClass}`}
        style={{ paddingTop: 'max(14px, var(--safe-top))' }}
      >
        <button
          onClick={() => setPlayerOpen(false)}
          aria-label="Minimize player"
          className={`w-9 h-9 rounded-full flex items-center justify-center ${subtleBg} transition-colors cursor-pointer`}
        >
          <ChevronDown className="w-4 h-4" />
        </button>

        {/* Center tab switcher */}
        <div className={`flex items-center p-0.5 rounded-full ${subtleBg}`}>
          {(['art', 'lyrics', 'queue'] as PlayerPanel[]).map((p) => (
            <button
              key={p}
              onClick={() => setPanel(p)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold capitalize transition-all cursor-pointer ${
                panel === p
                  ? isBlush
                    ? 'bg-white text-[#E11D48] shadow-sm'
                    : 'bg-white text-slate-900 shadow-sm'
                  : mutedClass
              }`}
            >
              {p === 'art' ? 'Player' : tr(p)}
            </button>
          ))}
        </div>

        <button
          onClick={() => setStylePickerOpen((v) => !v)}
          aria-label="Switch player style"
          className={`px-2.5 h-8 rounded-full text-[11px] font-semibold ${subtleBg} cursor-pointer`}
        >
          Style
        </button>
      </div>

      {/* Quick Style Picker Popover with Preview Thumbnails */}
      {stylePickerOpen && (
        <div className="relative z-30 mx-4 mb-2 p-2.5 rounded-2xl bg-black/88 border border-white/15 backdrop-blur-xl animate-fade-in">
          <div className="grid grid-cols-4 gap-1.5">
            {PLAYER_STYLES.map((ps) => {
              const active = style === ps.id;
              return (
                <button
                  key={ps.id}
                  onClick={() => {
                    updateAppearance({ playerStyle: ps.id });
                    setStylePickerOpen(false);
                  }}
                  className={`rounded-xl overflow-hidden text-center border transition-all cursor-pointer ${
                    active
                      ? 'border-accent ring-1 ring-[var(--accent)]'
                      : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="h-16 w-full bg-[#11131C] overflow-hidden flex items-center justify-center">
                    {ps.previewImg ? (
                      <img src={ps.previewImg} alt={ps.name} className="w-full h-full object-cover" />
                    ) : (
                      <span
                        className="w-7 h-7 rounded-full"
                        style={{
                          background:
                            ps.id === 'amoled'
                              ? '#000'
                              : ps.id === 'minimalist'
                                ? '#f1f5f9'
                                : 'linear-gradient(135deg, var(--accent), #6366f1)',
                          border: ps.id === 'amoled' ? '2px solid var(--accent)' : undefined,
                        }}
                      />
                    )}
                  </div>
                  <p className="text-[9.5px] font-semibold text-white py-1 px-1 truncate">{ps.name}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-between px-6 max-w-md mx-auto w-full pb-6">
        {panel === 'art' && (
          <div
            className={`flex-1 flex flex-col items-center justify-center min-h-0 ${
              style === 'large-art' ? 'justify-end pb-4' : ''
            }`}
          >
            {style === 'large-art' ? (
              <div className="h-24" />
            ) : isNeonVinyl ? (
              <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center my-3">
                {/* Ambient neon glow halo */}
                <div
                  className="absolute inset-4 rounded-full blur-2xl opacity-55 pointer-events-none"
                  style={{
                    background:
                      'conic-gradient(from 120deg, rgba(255,58,152,0.75), rgba(34,211,238,0.75), rgba(139,92,246,0.75), rgba(255,58,152,0.75))',
                  }}
                />
                {/* Metallic Tonearm */}
                <div
                  className="absolute -top-2 right-4 z-20 origin-top transition-transform duration-700 pointer-events-none"
                  style={{ transform: isPlaying ? 'rotate(18deg)' : 'rotate(-14deg)' }}
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-zinc-200 to-zinc-600 border-2 border-zinc-800 shadow-lg flex items-center justify-center">
                    <div className="w-2.5 h-2.5 rounded-full bg-zinc-400" />
                  </div>
                  <div className="w-1.5 h-28 bg-gradient-to-b from-zinc-100 via-zinc-300 to-zinc-500 mx-auto -mt-1 rounded-full shadow-md" />
                  <div className="w-3.5 h-6 bg-gradient-to-b from-zinc-200 to-zinc-500 mx-auto -mt-1 rounded-sm border border-zinc-700 shadow" />
                </div>
                {/* Grooved Neon Vinyl Disc */}
                <div
                  className={`relative w-56 h-56 sm:w-64 sm:h-64 rounded-full shadow-[0_24px_60px_rgba(0,0,0,0.78)] flex items-center justify-center ring-1 ring-white/15 animate-vinyl ${
                    isPlaying ? '' : 'vinyl-paused'
                  }`}
                  style={{
                    background:
                      'repeating-radial-gradient(circle, #14151a 0px, #14151a 2px, #242630 3px, #0b0c10 4.5px)',
                  }}
                >
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden ring-2 ring-cyan-300/40 shadow-[0_0_24px_rgba(255,58,152,0.45)]">
                    <Artwork
                      src={currentTrack.artwork}
                      alt={currentTrack.title}
                      colors={colors}
                      shape="circle"
                      size="full"
                    />
                  </div>
                  <div className="w-3.5 h-3.5 rounded-full bg-[#090B12] border border-white/40 absolute" />
                </div>
              </div>
            ) : isBlush ? (
              <div className="relative flex flex-col items-center justify-center my-4">
                <div
                  className="w-56 h-56 sm:w-64 sm:h-64 rounded-full p-5 flex items-center justify-center transition-transform duration-500"
                  style={{
                    background: 'radial-gradient(circle, #FFFFFF 0%, #FCEBF1 70%, #F9DDE7 100%)',
                    boxShadow: '0 20px 55px rgba(225, 29, 72, 0.14)',
                    transform: isPlaying ? 'scale(1)' : 'scale(0.94)',
                  }}
                >
                  <Artwork
                    src={currentTrack.artwork}
                    alt={currentTrack.title}
                    colors={colors}
                    shape="circle"
                    size="full"
                    className="shadow-[0_14px_34px_rgba(225,29,72,0.18)] ring-2 ring-white"
                  />
                </div>
              </div>
            ) : style === 'vinyl' ? (
              <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center my-4">
                {/* Tonearm */}
                <div
                  className="absolute -top-3 right-5 z-20 origin-top transition-transform duration-700 pointer-events-none"
                  style={{ transform: isPlaying ? 'rotate(16deg)' : 'rotate(-16deg)' }}
                >
                  <div className="w-6 h-6 rounded-full bg-zinc-300 border-4 border-zinc-700 shadow-lg" />
                  <div className="w-1.5 h-28 bg-gradient-to-b from-zinc-300 to-zinc-500 mx-auto -mt-1 rounded-full shadow-md" />
                  <div className="w-3.5 h-5 bg-zinc-200 mx-auto -mt-1 rounded-sm border border-zinc-600" />
                </div>
                {/* Grooved Disc */}
                <div
                  className={`w-60 h-60 sm:w-64 sm:h-64 rounded-full shadow-[0_24px_60px_rgba(0,0,0,0.65)] flex items-center justify-center animate-vinyl ${
                    isPlaying ? '' : 'vinyl-paused'
                  }`}
                  style={{
                    background:
                      'repeating-radial-gradient(circle, #18181b 0px, #18181b 2px, #232329 3px, #121216 4px)',
                  }}
                >
                  <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden ring-4 ring-black/70 shadow-inner">
                    <Artwork
                      src={currentTrack.artwork}
                      alt={currentTrack.title}
                      colors={colors}
                      shape="circle"
                      size="full"
                    />
                  </div>
                  <div className="w-4 h-4 rounded-full bg-zinc-900 border-2 border-white/40 absolute" />
                </div>
              </div>
            ) : (
              <div
                className={`relative transition-transform duration-500 ease-out my-4 ${
                  style === 'minimalist'
                    ? 'w-56 h-56 sm:w-64 sm:h-64'
                    : style === 'amoled'
                      ? 'w-60 h-60 sm:w-68 sm:h-68'
                      : 'w-64 h-64 sm:w-76 sm:h-76'
                }`}
                style={{
                  transform: isPlaying ? 'scale(1)' : 'scale(0.92)',
                }}
              >
                {style === 'amoled' && (
                  <svg className="absolute -inset-3 w-[calc(100%+24px)] h-[calc(100%+24px)] -rotate-90">
                    <circle
                      cx="50%"
                      cy="50%"
                      r="48%"
                      fill="none"
                      stroke="rgba(255,255,255,0.1)"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx="50%"
                      cy="50%"
                      r="48%"
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      pathLength="100"
                      strokeDasharray={`${progressPct} 100`}
                    />
                  </svg>
                )}
                <Artwork
                  src={currentTrack.artwork}
                  alt={currentTrack.title}
                  colors={colors}
                  shape={
                    style === 'amoled'
                      ? 'circle'
                      : style === 'minimalist'
                        ? 'square'
                        : settings.appearance.artworkShape
                  }
                  size="full"
                  className={
                    style === 'amoled'
                      ? ''
                      : 'shadow-[0_24px_64px_rgba(0,0,0,0.45)] ring-1 ring-white/15'
                  }
                />
              </div>
            )}

            {/* Live subtle visualizer */}
            {(style === 'xiaomi' || style === 'gradient') &&
              settings.audio.showVisualizer &&
              engineType !== 'native-html5' && (
                <canvas
                  ref={canvasRef}
                  width={260}
                  height={28}
                  className="mt-1 opacity-90"
                />
              )}
          </div>
        )}

        {panel === 'lyrics' && (
          <div className={`flex-1 overflow-y-auto py-6 text-center space-y-4 ${fgClass}`}>
            {currentTrack.lyrics ? (
              currentTrack.lyrics.split('\n').map((line, i) => (
                <p
                  key={i}
                  className={`text-base leading-relaxed font-medium ${
                    line.trim() ? 'opacity-90' : 'h-2'
                  }`}
                >
                  {line}
                </p>
              ))
            ) : (
              <div className="py-16 space-y-3">
                <p className={`text-sm ${mutedClass}`}>{tr('noLyrics')}</p>
                <button
                  onClick={() => setEditingTrack(currentTrack)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-white cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  <Edit3 className="w-3.5 h-3.5 inline me-1.5" /> Add Lyrics
                </button>
              </div>
            )}
          </div>
        )}

        {panel === 'queue' && (
          <div className={`flex-1 overflow-y-auto py-3 space-y-1.5 ${fgClass}`}>
            <div className="flex items-center justify-between mb-2">
              <span className={`text-xs font-semibold uppercase tracking-wider ${mutedClass}`}>
                Up Next ({queueTracks.length})
              </span>
              <button
                onClick={clearQueue}
                className="text-xs font-semibold text-accent cursor-pointer"
              >
                {tr('clearQueue')}
              </button>
            </div>
            {queueTracks.map((qt) => {
              const active = qt.id === currentTrack.id;
              return (
                <div
                  key={qt.id}
                  className={`flex items-center gap-3 p-2 rounded-2xl ${
                    active ? 'bg-white/15' : 'hover:bg-white/8'
                  }`}
                >
                  <div
                    onClick={() => playTrack(qt)}
                    className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer"
                  >
                    <Artwork
                      src={qt.artwork}
                      alt={qt.title}
                      colors={qt.dominantColors}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <p
                        className="text-xs font-semibold truncate"
                        style={active ? { color: 'var(--accent)' } : undefined}
                      >
                        {qt.title}
                      </p>
                      <p className={`text-[11px] truncate ${mutedClass}`}>{qt.artist}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => removeFromQueue(qt.id)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center ${mutedClass} hover:text-rose-400 cursor-pointer`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Controls Deck */}
        <div className={`space-y-3.5 shrink-0 ${fgClass}`}>
          {/* Track Title Row */}
          <div className={`flex items-center justify-between gap-2.5 ${isBlush ? 'flex-col text-center' : ''}`}>
            <div className={`min-w-0 flex-1 ${isBlush ? 'w-full' : ''}`}>
              <h2
                className={`text-[19px] sm:text-[21px] font-bold truncate leading-tight ${
                  isBlush ? 'tracking-tight uppercase text-[#1E1824]' : ''
                }`}
              >
                {currentTrack.title}
              </h2>
              <p className={`text-[12.5px] truncate mt-0.5 ${mutedClass}`}>
                {isNeonVinyl ? (
                  <>
                    <span className="text-cyan-300 font-medium">{currentTrack.artist}</span>
                    <span className="mx-1.5 opacity-40">•</span>
                    <span className="text-pink-300/90">{currentTrack.album}</span>
                  </>
                ) : (
                  <>
                    {currentTrack.artist}
                    {!isBlush && (
                      <>
                        <span className="mx-1.5 opacity-40">•</span>
                        {currentTrack.album}
                      </>
                    )}
                  </>
                )}
              </p>
              {!isBlush && (
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/12 tracking-wider">
                    {currentTrack.extension}
                  </span>
                  <span className={`text-[9.5px] font-medium ${mutedClass}`}>
                    {engineType === 'native-html5'
                      ? 'Native Audio'
                      : engineType === 'webaudio-fx'
                        ? 'Web Audio FX'
                        : engineType === 'webaudio-decode'
                          ? 'Web Audio Decode'
                          : 'Unsupported'}
                  </span>
                </div>
              )}
            </div>
            {!isBlush && (
              <button
                onClick={() => toggleFavoriteTrack(currentTrack.id)}
                aria-label="Favorite"
                className={`w-9 h-9 rounded-full flex items-center justify-center ${subtleBg} transition-transform active:scale-90 shrink-0 cursor-pointer`}
              >
                <Heart
                  className="w-4 h-4"
                  style={{
                    color: currentTrack.favorite ? '#F43F5E' : undefined,
                    fill: currentTrack.favorite ? '#F43F5E' : 'none',
                  }}
                />
              </button>
            )}
          </div>

          {/* Seek Bar (Waveform style for Neon Vinyl & Blush Minimal) */}
          {isNeonVinyl || isBlush ? (
            <div className="space-y-1.5">
              {isBlush && (
                <div className={`flex justify-between text-[10.5px] font-semibold tabular-nums ${mutedClass}`}>
                  <span>{formatDuration(currentTime)}</span>
                  <span>{formatDuration(totalDur)}</span>
                </div>
              )}
              <WaveformSeekBar
                progressPct={progressPct}
                variant={isNeonVinyl ? 'neon' : 'blush'}
                onSeekFraction={(frac) => seekTo(frac * totalDur)}
              />
              {isNeonVinyl && (
                <div className={`flex justify-between text-[10.5px] font-medium tabular-nums ${mutedClass}`}>
                  <span>{formatDuration(currentTime)}</span>
                  <span>{formatDuration(totalDur)}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-1">
              <input
                type="range"
                min={0}
                max={totalDur}
                step={0.1}
                value={Math.min(currentTime, totalDur)}
                onChange={(e) => seekTo(Number(e.target.value))}
                aria-label="Seek"
                className="aura-slider w-full"
                style={{
                  background: `linear-gradient(to right, var(--accent) ${progressPct}%, rgba(160,160,180,0.28) ${progressPct}%)`,
                }}
              />
              <div className={`flex justify-between text-[10.5px] font-medium tabular-nums ${mutedClass}`}>
                <span>{formatDuration(currentTime)}</span>
                <span>-{formatDuration(remaining)}</span>
              </div>
            </div>
          )}

          {/* Main Transport Controls (Balanced Smaller Core Icons) */}
          <div className="flex items-center justify-between pt-0.5">
            {isBlush ? (
              <button
                onClick={() => setPanel(panel === 'lyrics' ? 'art' : 'lyrics')}
                aria-label="Lyrics"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#7A6B78] hover:text-[#E11D48] cursor-pointer"
              >
                <Quote className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={toggleShuffle}
                aria-label="Shuffle"
                className="w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer"
                style={{ color: shuffle ? (isNeonVinyl ? '#22D3EE' : 'var(--accent)') : undefined }}
              >
                <Shuffle className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={() => playPrev()}
              aria-label="Previous"
              className={`w-10 h-10 rounded-full flex items-center justify-center active:scale-90 transition-transform cursor-pointer ${
                isBlush
                  ? 'bg-white text-[#1E1824] shadow-[0_6px_18px_rgba(30,24,36,0.08)]'
                  : subtleBg
              }`}
            >
              <SkipBack className="w-[18px] h-[18px] fill-current" />
            </button>

            {isNeonVinyl ? (
              <button
                onClick={() => togglePlay()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-[62px] h-[62px] rounded-full p-[2.5px] active:scale-92 transition-transform cursor-pointer shadow-[0_0_26px_rgba(34,211,238,0.45),0_0_20px_rgba(255,58,152,0.35)]"
                style={{
                  background: 'linear-gradient(135deg, #22D3EE 0%, #A855F7 50%, #FF3A98 100%)',
                }}
              >
                <span className="w-full h-full rounded-full bg-[#121520] flex items-center justify-center text-white">
                  {isPlaying ? (
                    <Pause className="w-5 h-5 fill-current" />
                  ) : (
                    <Play className="w-5 h-5 fill-current ms-0.5" />
                  )}
                </span>
              </button>
            ) : isBlush ? (
              <button
                onClick={() => togglePlay()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-[62px] h-[62px] rounded-full bg-white text-[#E11D48] flex items-center justify-center shadow-[0_14px_34px_rgba(225,29,72,0.18)] active:scale-92 transition-transform cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="w-6 h-6 fill-current" />
                ) : (
                  <Play className="w-6 h-6 fill-current ms-0.5" />
                )}
              </button>
            ) : (
              <button
                onClick={() => togglePlay()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-14 h-14 rounded-full flex items-center justify-center text-white shadow-[0_10px_28px_rgba(0,0,0,0.35)] active:scale-92 transition-transform cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                {isPlaying ? (
                  <Pause className="w-6 h-6 fill-current" />
                ) : (
                  <Play className="w-6 h-6 fill-current ms-0.5" />
                )}
              </button>
            )}

            <button
              onClick={() => playNext()}
              aria-label="Next"
              className={`w-10 h-10 rounded-full flex items-center justify-center active:scale-90 transition-transform cursor-pointer ${
                isBlush
                  ? 'bg-white text-[#1E1824] shadow-[0_6px_18px_rgba(30,24,36,0.08)]'
                  : subtleBg
              }`}
            >
              <SkipForward className="w-[18px] h-[18px] fill-current" />
            </button>

            {isBlush ? (
              <button
                onClick={() => toggleFavoriteTrack(currentTrack.id)}
                aria-label="Favorite"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#7A6B78] cursor-pointer"
              >
                <Heart
                  className="w-4 h-4"
                  style={{
                    color: currentTrack.favorite ? '#E11D48' : undefined,
                    fill: currentTrack.favorite ? '#E11D48' : 'none',
                  }}
                />
              </button>
            ) : (
              <button
                onClick={cycleRepeat}
                aria-label="Repeat"
                className="w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer"
                style={{ color: repeat !== 'off' ? (isNeonVinyl ? '#FF3A98' : 'var(--accent)') : undefined }}
              >
                {repeat === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
              </button>
            )}
          </div>

          {/* Utility Row (or Neon Vinyl / Blush bottom pill) */}
          {isBlush ? (
            <button
              onClick={() => setPanel(panel === 'queue' ? 'art' : 'queue')}
              className="w-full py-1.5 flex flex-col items-center gap-0.5 text-[#7A6B78] hover:text-[#E11D48] transition-colors cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span className="text-[11px] font-semibold">Up Next ({queueTracks.length})</span>
            </button>
          ) : (
            <div
              className={`relative ${
                isNeonVinyl
                  ? 'rounded-2xl bg-white/[0.06] border border-white/10 px-2 py-2 space-y-1.5'
                  : 'pt-0.5'
              }`}
            >
              {isNeonVinyl && firstLyricLine && panel === 'art' && (
                <button
                  onClick={() => setPanel('lyrics')}
                  className="w-full px-2 text-start text-[11px] text-white/75 truncate cursor-pointer"
                >
                  {firstLyricLine}
                </button>
              )}
              <div className="flex items-center justify-around">
                <button
                  onClick={() => setEqModalOpen(true)}
                  className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span className="text-[9.5px] font-medium">EQ</span>
                </button>

                <button
                  onClick={() => setSpeedMenuOpen((v) => !v)}
                  className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}
                >
                  <span className="text-[11px] font-bold tabular-nums leading-none">{playbackRate}x</span>
                  <span className="text-[9.5px] font-medium">Speed</span>
                </button>

                <button
                  onClick={() => setSleepMenuOpen((v) => !v)}
                  className="flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl cursor-pointer"
                  style={{ color: sleepTimerEndsAt || sleepEndOfTrack ? 'var(--accent)' : undefined }}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span className="text-[9.5px] font-medium">
                    {sleepEndOfTrack ? 'End' : sleepRemainingMin ? `${sleepRemainingMin}m` : 'Sleep'}
                  </span>
                </button>

                <button
                  onClick={() => setAddToPlaylistTrack(currentTrack)}
                  className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}
                >
                  <ListPlus className="w-3.5 h-3.5" />
                  <span className="text-[9.5px] font-medium">Save</span>
                </button>

                <button
                  onClick={() => setPanel(panel === 'queue' ? 'art' : 'queue')}
                  className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}
                >
                  <ListMusic className="w-3.5 h-3.5" />
                  <span className="text-[9.5px] font-medium">Queue</span>
                </button>
              </div>

              {speedMenuOpen && (
                <div className="absolute bottom-14 left-1/4 -translate-x-1/2 p-1.5 rounded-2xl bg-zinc-900/95 border border-white/15 backdrop-blur-xl flex gap-1 shadow-xl z-20">
                  {SPEEDS.map((sp) => (
                    <button
                      key={sp}
                      onClick={() => {
                        setPlaybackSpeed(sp);
                        setSpeedMenuOpen(false);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                        playbackRate === sp ? 'text-white' : 'text-white/75 hover:bg-white/10'
                      }`}
                      style={playbackRate === sp ? { background: 'var(--accent)' } : undefined}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              )}

              {sleepMenuOpen && (
                <div className="absolute bottom-14 left-1/2 -translate-x-1/2 p-2 rounded-2xl bg-zinc-900/95 border border-white/15 backdrop-blur-xl flex flex-wrap justify-center gap-1 w-64 shadow-xl z-20">
                  {[5, 10, 15, 30, 45, 60].map((m) => (
                    <button
                      key={m}
                      onClick={() => {
                        setSleepTimer(m);
                        setSleepMenuOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                    >
                      {m}m
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setSleepTimer(null, true);
                      setSleepMenuOpen(false);
                    }}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                  >
                    End of track
                  </button>
                  {(sleepTimerEndsAt || sleepEndOfTrack) && (
                    <button
                      onClick={() => {
                        setSleepTimer(null, false);
                        setSleepMenuOpen(false);
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/20 text-rose-400 cursor-pointer"
                    >
                      Turn off
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const WAVE_BARS = [
  24, 38, 52, 34, 68, 86, 48, 92, 62, 76, 44, 96, 72, 58, 88, 42, 66, 90, 50, 74,
  36, 80, 56, 94, 46, 64, 30, 72, 54, 84, 40, 62, 28, 48, 70, 44, 32, 56, 38, 22,
];

const WaveformSeekBar: React.FC<{
  progressPct: number;
  variant: 'neon' | 'blush';
  onSeekFraction: (fraction: number) => void;
}> = ({ progressPct, variant, onSeekFraction }) => {
  const barRef = useRef<HTMLDivElement>(null);

  const handlePointer = (clientX: number) => {
    const el = barRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    onSeekFraction(frac);
  };

  return (
    <div
      ref={barRef}
      role="slider"
      aria-label="Waveform seek"
      aria-valuenow={Math.round(progressPct)}
      aria-valuemin={0}
      aria-valuemax={100}
      tabIndex={0}
      onClick={(e) => handlePointer(e.clientX)}
      onPointerMove={(e) => {
        if (e.buttons === 1) handlePointer(e.clientX);
      }}
      className="relative h-9 flex items-center gap-[3px] cursor-pointer select-none touch-none"
    >
      {WAVE_BARS.map((h, i) => {
        const barPct = (i / WAVE_BARS.length) * 100;
        const active = barPct <= progressPct;
        const neonColor = `hsl(${190 + (i / WAVE_BARS.length) * 140}, 92%, 68%)`;
        return (
          <span
            key={i}
            className="flex-1 rounded-full transition-colors duration-100"
            style={{
              height: variant === 'neon' ? `${h * 0.78}%` : `${Math.max(12, h * 0.34)}%`,
              background: active
                ? variant === 'neon'
                  ? neonColor
                  : '#E11D48'
                : variant === 'neon'
                  ? 'rgba(255,255,255,0.2)'
                  : 'rgba(225,29,72,0.18)',
            }}
          />
        );
      })}
      <span
        className="w-3 h-3 rounded-full absolute top-1/2 -translate-y-1/2 -translate-x-1/2 pointer-events-none shadow-md"
        style={{
          left: `${progressPct}%`,
          background: variant === 'neon' ? '#FFFFFF' : '#E11D48',
          boxShadow:
            variant === 'neon'
              ? '0 0 10px rgba(255,58,152,0.85), 0 0 14px rgba(34,211,238,0.6)'
              : '0 0 0 3px #FFFFFF, 0 2px 8px rgba(225,29,72,0.45)',
        }}
      />
    </div>
  );
};
