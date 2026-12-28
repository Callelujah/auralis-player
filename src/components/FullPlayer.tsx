import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Clock,
  Edit3,
  Heart,
  ListMusic,
  ListPlus,
  Pause,
  Play,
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
  const colors = currentTrack.dominantColors || ['#FF6A3D', '#E11D48', '#4F46E5'];
  const remaining = Math.max(0, (duration || currentTrack.duration) - currentTime);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const queueTracks = queueIds
    .map((id) => tracks.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const sleepRemainingMin = sleepTimerEndsAt ? Math.max(1, Math.ceil((sleepTimerEndsAt - Date.now()) / 60000)) : null;

  const isAmoled = style === 'amoled';
  const isLightMinimal = style === 'minimalist' && !document.documentElement.classList.contains('dark');
  const fgClass = isLightMinimal ? 'text-slate-900' : 'text-white';
  const mutedClass = isLightMinimal ? 'text-slate-500' : 'text-white/65';
  const subtleBg = isLightMinimal ? 'bg-slate-900/6 hover:bg-slate-900/12' : 'bg-white/10 hover:bg-white/16';

  const bgStyle: React.CSSProperties = isAmoled
    ? { background: '#000000' }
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
          className={`w-10 h-10 rounded-full flex items-center justify-center ${subtleBg} transition-colors cursor-pointer`}
        >
          <ChevronDown className="w-5 h-5" />
        </button>

        {/* Center tab switcher */}
        <div className={`flex items-center p-1 rounded-full ${subtleBg}`}>
          {(['art', 'lyrics', 'queue'] as PlayerPanel[]).map((p) => (
            <button
              key={p}
              onClick={() => setPanel(p)}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold capitalize transition-all cursor-pointer ${
                panel === p
                  ? 'bg-white text-slate-900 shadow-sm'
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
          className={`px-3 h-9 rounded-full text-[11px] font-semibold ${subtleBg} cursor-pointer`}
        >
          Style
        </button>
      </div>

      {/* Quick Style Picker Popover */}
      {stylePickerOpen && (
        <div className="relative z-30 mx-4 mb-2 p-2.5 rounded-2xl bg-black/80 border border-white/15 backdrop-blur-xl animate-fade-in">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {PLAYER_STYLES.map((ps) => {
              const active = style === ps.id;
              return (
                <button
                  key={ps.id}
                  onClick={() => {
                    updateAppearance({ playerStyle: ps.id });
                    setStylePickerOpen(false);
                  }}
                  className={`px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                    active ? 'text-white' : 'bg-white/6 text-white/80 hover:bg-white/12'
                  }`}
                  style={active ? { background: 'var(--accent)' } : undefined}
                >
                  <p className="text-[11.5px] font-semibold">{ps.name}</p>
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
        <div className={`space-y-4 shrink-0 ${fgClass}`}>
          {/* Track Title Row */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-xl sm:text-2xl font-bold truncate leading-tight">
                {currentTrack.title}
              </h2>
              <p className={`text-sm truncate mt-0.5 ${mutedClass}`}>
                {currentTrack.artist}
                <span className="mx-1.5 opacity-40">•</span>
                {currentTrack.album}
              </p>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md bg-white/12 tracking-wider">
                  {currentTrack.extension}
                </span>
                <span className={`text-[10px] font-medium ${mutedClass}`}>
                  {engineType === 'native-html5'
                    ? 'Native HTML5 Audio'
                    : engineType === 'webaudio-fx'
                      ? 'Web Audio FX'
                      : engineType === 'webaudio-decode'
                        ? 'Web Audio Decode Fallback'
                        : 'Unsupported'}
                </span>
              </div>
            </div>
            <button
              onClick={() => toggleFavoriteTrack(currentTrack.id)}
              aria-label="Favorite"
              className={`w-11 h-11 rounded-full flex items-center justify-center ${subtleBg} transition-transform active:scale-90 shrink-0 cursor-pointer`}
            >
              <Heart
                className="w-5 h-5"
                style={{
                  color: currentTrack.favorite ? '#F43F5E' : undefined,
                  fill: currentTrack.favorite ? '#F43F5E' : 'none',
                }}
              />
            </button>
          </div>

          {/* Seek Bar */}
          <div className="space-y-1.5">
            <input
              type="range"
              min={0}
              max={Math.max(1, duration || currentTrack.duration)}
              step={0.1}
              value={Math.min(currentTime, duration || currentTrack.duration || 1)}
              onChange={(e) => seekTo(Number(e.target.value))}
              aria-label="Seek"
              className="aura-slider w-full"
              style={{
                background: `linear-gradient(to right, var(--accent) ${progressPct}%, rgba(160,160,180,0.28) ${progressPct}%)`,
              }}
            />
            <div className={`flex justify-between text-[11px] font-medium tabular-nums ${mutedClass}`}>
              <span>{formatDuration(currentTime)}</span>
              <span>-{formatDuration(remaining)}</span>
            </div>
          </div>

          {/* Main Transport Controls */}
          <div className="flex items-center justify-between pt-1">
            <button
              onClick={toggleShuffle}
              aria-label="Shuffle"
              className="w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer"
              style={{ color: shuffle ? 'var(--accent)' : undefined }}
            >
              <Shuffle className="w-5 h-5" />
            </button>

            <button
              onClick={() => playPrev()}
              aria-label="Previous"
              className={`w-12 h-12 rounded-full flex items-center justify-center ${subtleBg} active:scale-90 transition-transform cursor-pointer`}
            >
              <SkipBack className="w-6 h-6 fill-current" />
            </button>

            <button
              onClick={() => togglePlay()}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full flex items-center justify-center text-white shadow-[0_12px_32px_rgba(0,0,0,0.35)] active:scale-92 transition-transform cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              {isPlaying ? (
                <Pause className="w-7 h-7 fill-current" />
              ) : (
                <Play className="w-7 h-7 fill-current ml-1" />
              )}
            </button>

            <button
              onClick={() => playNext()}
              aria-label="Next"
              className={`w-12 h-12 rounded-full flex items-center justify-center ${subtleBg} active:scale-90 transition-transform cursor-pointer`}
            >
              <SkipForward className="w-6 h-6 fill-current" />
            </button>

            <button
              onClick={cycleRepeat}
              aria-label="Repeat"
              className="w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer"
              style={{ color: repeat !== 'off' ? 'var(--accent)' : undefined }}
            >
              {repeat === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
            </button>
          </div>

          {/* Utility Row */}
          <div className="flex items-center justify-around pt-1 relative">
            <button
              onClick={() => setEqModalOpen(true)}
              className={`flex flex-col items-center gap-1 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}
            >
              <Sliders className="w-4 h-4" />
              <span className="text-[10px] font-medium">EQ</span>
            </button>

            <button
              onClick={() => setSpeedMenuOpen((v) => !v)}
              className={`flex flex-col items-center gap-1 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}
            >
              <span className="text-xs font-bold tabular-nums">{playbackRate}x</span>
              <span className="text-[10px] font-medium">Speed</span>
            </button>

            <button
              onClick={() => setSleepMenuOpen((v) => !v)}
              className="flex flex-col items-center gap-1 px-2 py-1 rounded-xl cursor-pointer"
              style={{ color: sleepTimerEndsAt || sleepEndOfTrack ? 'var(--accent)' : undefined }}
            >
              <Clock className="w-4 h-4" />
              <span className="text-[10px] font-medium">
                {sleepEndOfTrack ? 'End' : sleepRemainingMin ? `${sleepRemainingMin}m` : 'Sleep'}
              </span>
            </button>

            <button
              onClick={() => setAddToPlaylistTrack(currentTrack)}
              className={`flex flex-col items-center gap-1 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}
            >
              <ListPlus className="w-4 h-4" />
              <span className="text-[10px] font-medium">Save</span>
            </button>

            <button
              onClick={() => setPanel(panel === 'queue' ? 'art' : 'queue')}
              className={`flex flex-col items-center gap-1 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}
            >
              <ListMusic className="w-4 h-4" />
              <span className="text-[10px] font-medium">Queue</span>
            </button>

            {speedMenuOpen && (
              <div className="absolute bottom-14 left-1/4 -translate-x-1/2 p-1.5 rounded-2xl bg-zinc-900/95 border border-white/15 backdrop-blur-xl flex gap-1 shadow-xl">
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
              <div className="absolute bottom-14 left-1/2 -translate-x-1/2 p-2 rounded-2xl bg-zinc-900/95 border border-white/15 backdrop-blur-xl flex flex-wrap justify-center gap-1 w-64 shadow-xl">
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
        </div>
      </div>
    </div>
  );
};
