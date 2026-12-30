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
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Artwork } from './Artwork';
import { ThemeVisualizer, RadialSpectrumRing } from './ThemeVisualizer';
import { formatDuration } from '../services/formatSupport';
import { PLAYER_STYLES } from '../services/defaults';
import { audioEngine } from '../services/audioEngine';
import { registerBackHandler } from '../services/nativeMedia';
import type { VisualizerStyle } from '../types/media';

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
    notify,
    tr,
  } = useApp();

  const [panel, setPanel] = useState<PlayerPanel>('art');
  const [stylePickerOpen, setStylePickerOpen] = useState(false);
  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const legacyCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!playerOpen) return;
    if (!stylePickerOpen && !sleepMenuOpen && !speedMenuOpen && panel === 'art') return;
    return registerBackHandler(() => {
      if (stylePickerOpen) { setStylePickerOpen(false); return true; }
      if (sleepMenuOpen) { setSleepMenuOpen(false); return true; }
      if (speedMenuOpen) { setSpeedMenuOpen(false); return true; }
      if (panel !== 'art') { setPanel('art'); return true; }
      return false;
    });
  }, [playerOpen, stylePickerOpen, sleepMenuOpen, speedMenuOpen, panel]);

  useEffect(() => {
    if (!playerOpen || !isPlaying || !settings.audio.showVisualizer || settings.appearance.animationIntensity === 'off') return;
    let raf = 0;
    const data = new Uint8Array(64) as Uint8Array<ArrayBuffer>;
    const draw = () => {
      const canvas = legacyCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);
          if (audioEngine.getAnalyserData(data)) {
            const bars = 28;
            const gap = 3;
            const bw = (w - gap * (bars - 1)) / bars;
            ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#FF3A98';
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

  // Map legacy aliases to full-layout themes
  const rawStyle = settings.appearance.playerStyle;
  const style =
    rawStyle === 'neon-vinyl' || rawStyle === 'vinyl'
      ? 'dark-vinyl-retro'
      : rawStyle === 'blush-minimal'
        ? 'classic-pure-white'
        : rawStyle;

  const isAmethyst = style === 'amethyst-eclipse';
  const isCyber = style === 'cyberpunk-synth';
  const isSolar = style === 'solar-ember';
  const isEmerald = style === 'quantum-emerald';
  const isSapphire = style === 'starlight-sapphire';
  const isCarbon = style === 'carbon-titanium';
  const isVinyl = style === 'dark-vinyl-retro';
  const isWhite = style === 'classic-pure-white';
  const isAmoled = style === 'amoled';

  const isLightTheme =
    isWhite || (style === 'minimalist' && !document.documentElement.classList.contains('dark'));

  const colors = currentTrack.dominantColors || ['#FF3A98', '#8B5CF6', '#22D3EE'];
  const totalDur = Math.max(1, duration || currentTrack.duration || 1);
  const remaining = Math.max(0, totalDur - currentTime);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const queueTracks = queueIds
    .map((id) => tracks.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const sleepRemainingMin = sleepTimerEndsAt ? Math.max(1, Math.ceil((sleepTimerEndsAt - Date.now()) / 60000)) : null;

  const visualizerVariant: VisualizerStyle | null = isAmethyst
    ? 'sine-neon'
    : isCyber
      ? 'spectrum-bars'
      : isSolar
        ? 'oscilloscope'
        : isEmerald
          ? 'micro-bars'
          : isSapphire
            ? 'radial-ring'
            : isCarbon
              ? 'pulse-wave'
              : isVinyl
                ? 'rainbow-bars'
                : isWhite
                  ? 'pastel-line'
                  : null;

  const fgClass = isLightTheme ? 'text-[#1E1824]' : 'text-white';
  const mutedClass = isLightTheme ? 'text-[#7A6B78]' : 'text-white/65';
  const subtleBg = isLightTheme
    ? isWhite
      ? 'bg-pink-500/8 hover:bg-pink-500/14'
      : 'bg-slate-900/6 hover:bg-slate-900/12'
    : isCyber
      ? 'bg-cyan-500/10 border border-cyan-400/25 hover:bg-cyan-500/18'
      : isCarbon
        ? 'bg-[#1D1E23] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_4px_12px_rgba(0,0,0,0.65)] hover:bg-[#24262C]'
        : 'bg-white/10 hover:bg-white/16';

  const bgStyle: React.CSSProperties = isAmoled
    ? { background: '#000000' }
    : isAmethyst
      ? {
          background:
            'radial-gradient(circle at 50% 24%, rgba(217,70,239,0.28), transparent 52%), radial-gradient(circle at 18% 82%, rgba(139,92,246,0.24), transparent 54%), #0B0813',
        }
      : isCyber
        ? {
            background:
              'linear-gradient(rgba(6,182,212,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(236,72,153,0.05) 1px, transparent 1px), radial-gradient(circle at 20% 20%, rgba(6,182,212,0.2), transparent 50%), radial-gradient(circle at 82% 82%, rgba(236,72,153,0.22), transparent 52%), #080A12',
            backgroundSize: '28px 28px, 28px 28px, 100% 100%, 100% 100%, 100% 100%',
            fontFamily: "'JetBrains Mono', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, monospace",
          }
        : isSolar
          ? {
              background:
                'radial-gradient(circle at 50% 34%, rgba(249,115,22,0.28), transparent 52%), radial-gradient(circle at 20% 88%, rgba(251,191,36,0.16), transparent 54%), #100C08',
              fontFamily: "Georgia, 'Times New Roman', serif",
            }
          : isEmerald
            ? {
                background:
                  'radial-gradient(circle at 50% 26%, rgba(16,185,129,0.26), transparent 50%), radial-gradient(circle at 82% 86%, rgba(6,182,212,0.18), transparent 54%), #05100B',
              }
            : isSapphire
              ? {
                  background:
                    'radial-gradient(1.5px 1.5px at 20% 18%, rgba(255,255,255,0.6), transparent), radial-gradient(1px 1px at 78% 14%, rgba(147,197,253,0.7), transparent), radial-gradient(1.5px 1.5px at 68% 58%, rgba(255,255,255,0.45), transparent), radial-gradient(1px 1px at 16% 68%, rgba(34,211,238,0.6), transparent), radial-gradient(1.5px 1.5px at 84% 78%, rgba(255,255,255,0.45), transparent), radial-gradient(circle at 50% 28%, rgba(59,130,246,0.26), transparent 54%), #080E21',
                }
              : isCarbon
                ? {
                    background:
                      'repeating-linear-gradient(45deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 2px, transparent 2px, transparent 6px), repeating-linear-gradient(-45deg, rgba(0,0,0,0.34) 0px, rgba(0,0,0,0.34) 2px, transparent 2px, transparent 6px), radial-gradient(circle at 50% 25%, rgba(239,68,68,0.16), transparent 52%), #121214',
                  }
                : isVinyl
                  ? {
                      background:
                        'radial-gradient(circle at 22% 30%, rgba(255,58,152,0.22), transparent 50%), radial-gradient(circle at 78% 28%, rgba(34,211,238,0.22), transparent 52%), radial-gradient(circle at 50% 84%, rgba(139,92,246,0.18), transparent 55%), #111317',
                    }
                  : isWhite
                    ? {
                        background:
                          'radial-gradient(circle at 50% 24%, #FCECF2 0%, #FAFAFC 56%, #F6EFF4 100%)',
                      }
                    : style === 'minimalist'
                      ? { background: 'var(--bg)' }
                      : style === 'gradient'
                        ? {
                            background: `radial-gradient(circle at 18% 12%, ${colors[0]}cc, transparent 58%), radial-gradient(circle at 86% 24%, ${colors[1]}aa, transparent 55%), radial-gradient(circle at 50% 95%, ${colors[2]}cc, transparent 60%), #09090D`,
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

  const accentColor = isAmethyst
    ? '#D946EF'
    : isCyber
      ? '#06B6D4'
      : isSolar
        ? '#F97316'
        : isEmerald
          ? '#10B981'
          : isSapphire
            ? '#3B82F6'
            : isCarbon
              ? '#EF4444'
              : isWhite
                ? '#EC4899'
                : 'var(--accent)';

  const handleShareStory = async () => {
    const text = `Now playing on Aura: ${currentTrack.title} — ${currentTrack.artist}`;
    try {
      if (navigator.share) await navigator.share({ title: currentTrack.title, text });
      else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        notify('Copied track info to share.', 'success');
      }
    } catch { /* cancelled */ }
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
              style={{ background: `linear-gradient(135deg, ${colors[0]} 0%, ${colors[1]} 55%, ${colors[2]} 100%)` }}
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

      {/* Ambient blurred cover for Xiaomi / Aura Signature */}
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

        <div className={`flex items-center p-0.5 ${isCyber ? 'rounded-lg' : 'rounded-full'} ${subtleBg}`}>
          {(['art', 'lyrics', 'queue'] as PlayerPanel[]).map((p) => (
            <button
              key={p}
              onClick={() => setPanel(p)}
              className={`px-3 py-1 ${isCyber ? 'rounded-md' : 'rounded-full'} text-[11px] font-semibold capitalize transition-all cursor-pointer ${
                panel === p
                  ? isWhite
                    ? 'bg-white text-[#EC4899] shadow-sm'
                    : isCyber
                      ? 'bg-cyan-400 text-slate-950'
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
          className={`px-2.5 h-8 ${isCyber ? 'rounded-lg' : 'rounded-full'} text-[10.5px] font-semibold ${subtleBg} cursor-pointer`}
        >
          Theme
        </button>
      </div>

      {/* Quick Theme/Style Picker Popover */}
      {stylePickerOpen && (
        <div className="relative z-30 mx-4 mb-2 p-2.5 rounded-2xl bg-black/90 border border-white/15 backdrop-blur-xl animate-fade-in max-h-[60vh] overflow-y-auto">
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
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
                    active ? 'border-accent ring-1 ring-[var(--accent)]' : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="h-16 w-full bg-[#11131C] overflow-hidden flex items-center justify-center">
                    {ps.previewImg ? (
                      <img src={ps.previewImg} alt={ps.name} className="w-full h-full object-cover" />
                    ) : (
                      <span
                        className="w-7 h-7 rounded-full"
                        style={{
                          background: ps.id === 'amoled' ? '#000' : 'linear-gradient(135deg, var(--accent), #6366f1)',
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
      <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-between px-5 max-w-md mx-auto w-full pb-5">
        {panel === 'art' && (
          <div
            className={`flex-1 flex flex-col items-center justify-center min-h-0 ${
              style === 'large-art' ? 'justify-end pb-4' : ''
            }`}
          >
            {style === 'large-art' ? (
              <div className="h-24" />
            ) : isAmethyst ? (
              /* 1. Amethyst Eclipse: 28dp rounded square + luminous purple neon ring halo */
              <div className="relative my-4">
                <div
                  className="absolute -inset-4 rounded-full blur-2xl opacity-65 pointer-events-none"
                  style={{ background: 'radial-gradient(circle, rgba(217,70,239,0.65), rgba(139,92,246,0.35), transparent 72%)' }}
                />
                <div
                  className="relative p-[2.5px] rounded-[30px] shadow-[0_0_38px_rgba(217,70,239,0.45)]"
                  style={{ background: 'linear-gradient(135deg, #D946EF, #8B5CF6, #EC4899)' }}
                >
                  <div className="w-56 h-56 sm:w-64 sm:h-64 overflow-hidden rounded-[28px] bg-[#0B0813]">
                    <Artwork src={currentTrack.artwork} alt={currentTrack.title} colors={colors} shape="square" size="full" />
                  </div>
                </div>
              </div>
            ) : isCyber ? (
              /* 2. Cyberpunk Synth: sharp 12dp glass square with cyan->magenta neon gradient border */
              <div className="relative my-4">
                <div
                  className="p-[2px] rounded-[14px] shadow-[0_0_32px_rgba(6,182,212,0.4),0_0_24px_rgba(236,72,153,0.3)]"
                  style={{ background: 'linear-gradient(135deg, #06B6D4 0%, #8B5CF6 50%, #EC4899 100%)' }}
                >
                  <div className="w-56 h-56 sm:w-64 sm:h-64 overflow-hidden rounded-[12px] bg-[#080A12] relative">
                    <Artwork src={currentTrack.artwork} alt={currentTrack.title} colors={colors} shape="square" size="full" />
                    <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-cyan-400/10 via-transparent to-pink-500/10" />
                  </div>
                </div>
              </div>
            ) : isSolar ? (
              /* 3. Solar Ember: soft inset 20dp square with warm orange bottom glow */
              <div className="relative my-4">
                <div
                  className="absolute inset-x-4 -bottom-4 h-12 rounded-full blur-2xl opacity-75 pointer-events-none"
                  style={{ background: 'linear-gradient(90deg, #EA580C, #FBBF24, #F97316)' }}
                />
                <div className="relative w-56 h-56 sm:w-64 sm:h-64 rounded-[20px] p-1.5 bg-[#1B120B] shadow-[inset_0_2px_10px_rgba(0,0,0,0.8),0_18px_38px_rgba(249,115,22,0.28)] border border-orange-400/20">
                  <div className="w-full h-full overflow-hidden rounded-[15px]">
                    <Artwork src={currentTrack.artwork} alt={currentTrack.title} colors={colors} shape="square" size="full" />
                  </div>
                </div>
              </div>
            ) : isEmerald ? (
              /* 4. Quantum Emerald: 24dp emerald glowing glass frame */
              <div className="relative my-4 p-2 rounded-[28px] bg-emerald-500/10 border border-emerald-400/40 shadow-[0_0_34px_rgba(16,185,129,0.28)] backdrop-blur-xl">
                <div className="w-56 h-56 sm:w-64 sm:h-64 overflow-hidden rounded-[24px]">
                  <Artwork src={currentTrack.artwork} alt={currentTrack.title} colors={colors} shape="square" size="full" />
                </div>
              </div>
            ) : isSapphire ? (
              /* 5. Starlight Sapphire: circular disc inside rotating radial spectrum ring */
              <div className="relative w-68 h-68 sm:w-76 sm:h-76 flex items-center justify-center my-2">
                <RadialSpectrumRing isPlaying={isPlaying} />
                <div className="relative w-40 h-40 sm:w-44 sm:h-44 rounded-full overflow-hidden ring-2 ring-cyan-300/60 shadow-[0_0_40px_rgba(59,130,246,0.55)]">
                  <Artwork src={currentTrack.artwork} alt={currentTrack.title} colors={colors} shape="circle" size="full" />
                </div>
              </div>
            ) : isCarbon ? (
              /* 6. Carbon Titanium: slightly tilted metallic 14dp square with glowing crimson side bar */
              <div className="relative my-4 flex items-center">
                <div className="w-1.5 h-44 rounded-full bg-gradient-to-b from-red-500 via-orange-500 to-red-600 shadow-[0_0_16px_rgba(239,68,68,0.75)] me-3" />
                <div
                  className="w-56 h-56 sm:w-60 sm:h-60 rounded-[14px] p-1 bg-gradient-to-br from-zinc-600 via-zinc-800 to-zinc-950 shadow-[0_20px_48px_rgba(0,0,0,0.85)] transition-transform duration-500"
                  style={{ transform: isPlaying ? 'rotate(-1.5deg)' : 'rotate(0deg)' }}
                >
                  <div className="w-full h-full overflow-hidden rounded-[11px]">
                    <Artwork src={currentTrack.artwork} alt={currentTrack.title} colors={colors} shape="square" size="full" />
                  </div>
                </div>
              </div>
            ) : isVinyl ? (
              /* 7. Dark Vinyl Retro: realistic grooved turntable disc + tonearm + neon center glow */
              <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center my-3">
                <div
                  className="absolute inset-4 rounded-full blur-2xl opacity-55 pointer-events-none"
                  style={{
                    background:
                      'conic-gradient(from 120deg, rgba(255,58,152,0.75), rgba(34,211,238,0.75), rgba(139,92,246,0.75), rgba(255,58,152,0.75))',
                  }}
                />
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
                <div
                  className={`relative w-56 h-56 sm:w-64 sm:h-64 rounded-full shadow-[0_24px_60px_rgba(0,0,0,0.82)] flex items-center justify-center ring-1 ring-white/15 animate-vinyl ${
                    isPlaying ? '' : 'vinyl-paused'
                  }`}
                  style={{
                    background:
                      'repeating-radial-gradient(circle, #14151a 0px, #14151a 2px, #242630 3px, #0b0c10 4.5px)',
                  }}
                >
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden ring-2 ring-cyan-300/40 shadow-[0_0_24px_rgba(255,58,152,0.45)]">
                    <Artwork src={currentTrack.artwork} alt={currentTrack.title} colors={colors} shape="circle" size="full" />
                  </div>
                  <div className="w-3.5 h-3.5 rounded-full bg-[#111317] border border-white/40 absolute" />
                </div>
              </div>
            ) : isWhite ? (
              /* 8. Classic Pure White: elevated soft neumorphic pastel disc */
              <div className="relative flex flex-col items-center justify-center my-4">
                <div
                  className="w-56 h-56 sm:w-64 sm:h-64 rounded-full p-5 flex items-center justify-center transition-transform duration-500"
                  style={{
                    background: 'radial-gradient(circle, #FFFFFF 0%, #FCECF2 70%, #F8DCE7 100%)',
                    boxShadow: '0 22px 52px rgba(236, 72, 153, 0.16), -8px -8px 24px #FFFFFF',
                    transform: isPlaying ? 'scale(1)' : 'scale(0.94)',
                  }}
                >
                  <Artwork
                    src={currentTrack.artwork}
                    alt={currentTrack.title}
                    colors={colors}
                    shape="circle"
                    size="full"
                    className="shadow-[0_14px_32px_rgba(236,72,153,0.18)] ring-2 ring-white"
                  />
                </div>
              </div>
            ) : (
              /* Legacy / AMOLED / Xiaomi / Minimalist */
              <div
                className={`relative transition-transform duration-500 ease-out my-4 ${
                  style === 'minimalist' ? 'w-56 h-56' : style === 'amoled' ? 'w-60 h-60' : 'w-64 h-64'
                }`}
                style={{ transform: isPlaying ? 'scale(1)' : 'scale(0.93)' }}
              >
                {isAmoled && (
                  <svg className="absolute -inset-3 w-[calc(100%+24px)] h-[calc(100%+24px)] -rotate-90">
                    <circle cx="50%" cy="50%" r="48%" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="2.5" />
                    <circle cx="50%" cy="50%" r="48%" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" pathLength="100" strokeDasharray={`${progressPct} 100`} />
                  </svg>
                )}
                <Artwork
                  src={currentTrack.artwork}
                  alt={currentTrack.title}
                  colors={colors}
                  shape={isAmoled ? 'circle' : style === 'minimalist' ? 'square' : settings.appearance.artworkShape}
                  size="full"
                  className={isAmoled ? '' : 'shadow-[0_24px_64px_rgba(0,0,0,0.45)] ring-1 ring-white/15'}
                />
              </div>
            )}

            {(style === 'xiaomi' || style === 'gradient') &&
              settings.audio.showVisualizer &&
              engineType !== 'native-html5' && (
                <canvas ref={legacyCanvasRef} width={260} height={28} className="mt-1 opacity-90" />
              )}
          </div>
        )}

        {panel === 'lyrics' && (
          <div className={`flex-1 overflow-y-auto py-6 text-center space-y-4 ${fgClass}`}>
            {currentTrack.lyrics ? (
              currentTrack.lyrics.split('\n').map((line, i) => (
                <p key={i} className={`text-sm leading-relaxed font-medium ${line.trim() ? 'opacity-90' : 'h-2'}`}>
                  {line}
                </p>
              ))
            ) : (
              <div className="py-16 space-y-3">
                <p className={`text-xs ${mutedClass}`}>{tr('noLyrics')}</p>
                <button
                  onClick={() => setEditingTrack(currentTrack)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-white cursor-pointer"
                  style={{ background: accentColor }}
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
              <button onClick={clearQueue} className="text-xs font-semibold cursor-pointer" style={{ color: accentColor }}>
                {tr('clearQueue')}
              </button>
            </div>
            {queueTracks.map((qt) => {
              const active = qt.id === currentTrack.id;
              return (
                <div
                  key={qt.id}
                  className={`flex items-center gap-3 p-2 rounded-2xl ${active ? 'bg-white/15' : 'hover:bg-white/8'}`}
                >
                  <div onClick={() => playTrack(qt)} className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                    <Artwork src={qt.artwork} alt={qt.title} colors={qt.dominantColors} size="xs" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold truncate" style={active ? { color: accentColor } : undefined}>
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

        {/* Controls Deck — Glassmorphism / Metallic / Minimal Chrome per Theme */}
        <div
          className={`space-y-3 shrink-0 ${fgClass} ${
            isAmethyst
              ? 'p-4 rounded-[26px] bg-white/[0.045] backdrop-blur-[20px] border border-fuchsia-400/20'
              : isEmerald
                ? 'p-3.5 rounded-[22px] bg-emerald-950/55 border border-emerald-400/25 backdrop-blur-xl'
                : isSapphire
                  ? 'p-4 rounded-[24px] bg-white/[0.06] border border-blue-400/20 backdrop-blur-xl'
                  : isCarbon
                    ? 'p-3.5 rounded-[16px] bg-[#18191D]/90 border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                    : ''
          }`}
        >
          {/* Track Title Row */}
          <div className={`flex items-center justify-between gap-2.5 ${isWhite ? 'flex-col text-center' : ''}`}>
            <div className={`min-w-0 flex-1 ${isWhite ? 'w-full' : ''}`}>
              <h2
                className={`text-[18px] sm:text-[20px] font-bold truncate leading-tight ${
                  isWhite ? 'tracking-wider uppercase font-light text-[#1E1824]' : isCyber ? 'tracking-wide text-cyan-50' : ''
                }`}
              >
                {currentTrack.title}
              </h2>
              <p className={`text-[12px] truncate mt-0.5 ${mutedClass}`}>
                {isVinyl ? (
                  <>
                    <span className="text-cyan-300 font-medium">{currentTrack.artist}</span>
                    <span className="mx-1.5 opacity-40">•</span>
                    <span className="text-pink-300/90">{currentTrack.album}</span>
                  </>
                ) : (
                  <>
                    {currentTrack.artist}
                    {!isWhite && (
                      <>
                        <span className="mx-1.5 opacity-40">•</span>
                        {currentTrack.album}
                      </>
                    )}
                  </>
                )}
              </p>
            </div>
            {!isWhite && (
              <button
                onClick={() => toggleFavoriteTrack(currentTrack.id)}
                aria-label="Favorite"
                className={`w-8 h-8 rounded-full flex items-center justify-center ${subtleBg} transition-transform active:scale-90 shrink-0 cursor-pointer`}
              >
                <Heart
                  className="w-3.5 h-3.5"
                  style={{
                    color: currentTrack.favorite ? '#F43F5E' : undefined,
                    fill: currentTrack.favorite ? '#F43F5E' : 'none',
                  }}
                />
              </button>
            )}
          </div>

          {/* Dedicated Theme Waveform Visualizer / Seek Bar */}
          {visualizerVariant ? (
            <div className="space-y-1">
              {isWhite && (
                <div className={`flex justify-between text-[10px] font-medium tabular-nums ${mutedClass}`}>
                  <span>{formatDuration(currentTime)}</span>
                  <span>{formatDuration(totalDur)}</span>
                </div>
              )}
              <ThemeVisualizer
                variant={visualizerVariant}
                isPlaying={isPlaying}
                progressPct={progressPct}
                onSeekFraction={(frac) => seekTo(frac * totalDur)}
              />
              {!isWhite && (
                <div className={`flex justify-between text-[10px] font-medium tabular-nums ${mutedClass}`}>
                  <span>{formatDuration(currentTime)}</span>
                  <span>-{formatDuration(remaining)}</span>
                </div>
              )}
              {isCyber && (
                <div className="h-[3px] w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${progressPct}%`,
                      background: 'linear-gradient(90deg, #06B6D4, #8B5CF6, #EC4899)',
                    }}
                  />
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
                style={{ background: `linear-gradient(to right, var(--accent) ${progressPct}%, rgba(160,160,180,0.28) ${progressPct}%)` }}
              />
              <div className={`flex justify-between text-[10px] font-medium tabular-nums ${mutedClass}`}>
                <span>{formatDuration(currentTime)}</span>
                <span>-{formatDuration(remaining)}</span>
              </div>
            </div>
          )}

          {/* Main Transport Controls — Unique Geometry per Theme */}
          <div className="flex items-center justify-between pt-0.5">
            {isWhite ? (
              <button onClick={() => setPanel(panel === 'lyrics' ? 'art' : 'lyrics')} aria-label="Lyrics" className="w-9 h-9 rounded-full flex items-center justify-center text-[#7A6B78] hover:text-[#EC4899] cursor-pointer">
                <Quote className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={toggleShuffle}
                aria-label="Shuffle"
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                style={{ color: shuffle ? accentColor : undefined }}
              >
                <Shuffle className={isCarbon ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              </button>
            )}

            <button
              onClick={() => playPrev()}
              aria-label="Previous"
              className={`w-10 h-10 ${isCyber ? 'rounded-lg' : 'rounded-full'} flex items-center justify-center active:scale-90 transition-transform cursor-pointer ${
                isWhite ? 'bg-white text-[#1E1824] shadow-[0_6px_18px_rgba(30,24,36,0.08)]' : subtleBg
              }`}
            >
              <SkipBack className={isCarbon ? 'w-4 h-4 fill-current' : 'w-[17px] h-[17px] fill-current'} />
            </button>

            {isAmethyst || isVinyl ? (
              <button
                onClick={() => togglePlay()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-[60px] h-[60px] rounded-full p-[2.5px] active:scale-92 transition-transform cursor-pointer"
                style={{
                  background: isAmethyst
                    ? 'linear-gradient(135deg, #D946EF, #8B5CF6, #EC4899)'
                    : 'linear-gradient(135deg, #22D3EE 0%, #A855F7 50%, #FF3A98 100%)',
                  boxShadow: isAmethyst
                    ? '0 0 28px rgba(217,70,239,0.5)'
                    : '0 0 24px rgba(34,211,238,0.42), 0 0 18px rgba(255,58,152,0.34)',
                }}
              >
                <span className="w-full h-full rounded-full bg-[#110C1D] flex items-center justify-center text-white">
                  {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ms-0.5" />}
                </span>
              </button>
            ) : isCyber ? (
              <button
                onClick={() => togglePlay()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-14 h-14 rounded-xl bg-cyan-500/15 border border-cyan-400 text-cyan-200 flex items-center justify-center shadow-[0_0_24px_rgba(6,182,212,0.45)] active:scale-92 transition-transform cursor-pointer"
              >
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ms-0.5" />}
              </button>
            ) : isSolar ? (
              <button
                onClick={() => togglePlay()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-14 h-14 rounded-full text-amber-50 flex items-center justify-center shadow-[0_10px_28px_rgba(249,115,22,0.45)] active:scale-92 transition-transform cursor-pointer"
                style={{ background: 'linear-gradient(135deg, #F97316, #D97706)' }}
              >
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ms-0.5" />}
              </button>
            ) : isCarbon ? (
              <button
                onClick={() => togglePlay()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-14 h-14 rounded-full bg-[#1D1E23] text-red-400 border border-red-500/50 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.12),0_0_20px_rgba(239,68,68,0.28)] active:scale-92 transition-transform cursor-pointer"
              >
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ms-0.5" />}
              </button>
            ) : isWhite ? (
              <button
                onClick={() => togglePlay()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-[60px] h-[60px] rounded-full bg-white text-[#EC4899] flex items-center justify-center shadow-[0_14px_34px_rgba(236,72,153,0.18)] active:scale-92 transition-transform cursor-pointer"
              >
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ms-0.5" />}
              </button>
            ) : (
              <button
                onClick={() => togglePlay()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-14 h-14 rounded-full flex items-center justify-center text-white shadow-[0_10px_28px_rgba(0,0,0,0.35)] active:scale-92 transition-transform cursor-pointer"
                style={{ background: accentColor }}
              >
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ms-0.5" />}
              </button>
            )}

            <button
              onClick={() => playNext()}
              aria-label="Next"
              className={`w-10 h-10 ${isCyber ? 'rounded-lg' : 'rounded-full'} flex items-center justify-center active:scale-90 transition-transform cursor-pointer ${
                isWhite ? 'bg-white text-[#1E1824] shadow-[0_6px_18px_rgba(30,24,36,0.08)]' : subtleBg
              }`}
            >
              <SkipForward className={isCarbon ? 'w-4 h-4 fill-current' : 'w-[17px] h-[17px] fill-current'} />
            </button>

            {isWhite ? (
              <button onClick={() => toggleFavoriteTrack(currentTrack.id)} aria-label="Favorite" className="w-9 h-9 rounded-full flex items-center justify-center text-[#7A6B78] cursor-pointer">
                <Heart
                  className="w-4 h-4"
                  style={{
                    color: currentTrack.favorite ? '#EC4899' : undefined,
                    fill: currentTrack.favorite ? '#EC4899' : 'none',
                  }}
                />
              </button>
            ) : (
              <button
                onClick={cycleRepeat}
                aria-label="Repeat"
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                style={{ color: repeat !== 'off' ? accentColor : undefined }}
              >
                {repeat === 'one' ? <Repeat1 className={isCarbon ? 'w-3.5 h-3.5' : 'w-4 h-4'} /> : <Repeat className={isCarbon ? 'w-3.5 h-3.5' : 'w-4 h-4'} />}
              </button>
            )}
          </div>

          {/* Utility Row */}
          {isWhite ? (
            <button
              onClick={() => setPanel(panel === 'queue' ? 'art' : 'queue')}
              className="w-full py-1 flex flex-col items-center gap-0.5 text-[#7A6B78] hover:text-[#EC4899] transition-colors cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
              <span className="text-[10.5px] font-semibold">Up Next ({queueTracks.length})</span>
            </button>
          ) : (
            <div className={`relative ${isVinyl ? 'rounded-2xl bg-white/[0.06] border border-white/10 px-2 py-2 space-y-1.5' : 'pt-0.5'}`}>
              {isVinyl && firstLyricLine && panel === 'art' && (
                <button onClick={() => setPanel('lyrics')} className="w-full px-2 text-start text-[11px] text-white/75 truncate cursor-pointer">
                  {firstLyricLine}
                </button>
              )}
              <div className="flex items-center justify-around">
                <button onClick={() => setEqModalOpen(true)} className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}>
                  <Sliders className="w-3.5 h-3.5" />
                  <span className="text-[9.5px] font-medium">EQ</span>
                </button>

                <button onClick={() => setSpeedMenuOpen((v) => !v)} className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}>
                  <span className="text-[10.5px] font-bold tabular-nums leading-none">{playbackRate}x</span>
                  <span className="text-[9.5px] font-medium">Speed</span>
                </button>

                <button
                  onClick={() => setSleepMenuOpen((v) => !v)}
                  className="flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl cursor-pointer"
                  style={{ color: sleepTimerEndsAt || sleepEndOfTrack ? accentColor : undefined }}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span className="text-[9.5px] font-medium">
                    {sleepEndOfTrack ? 'End' : sleepRemainingMin ? `${sleepRemainingMin}m` : 'Sleep'}
                  </span>
                </button>

                <button onClick={() => setAddToPlaylistTrack(currentTrack)} className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}>
                  <ListPlus className="w-3.5 h-3.5" />
                  <span className="text-[9.5px] font-medium">Save</span>
                </button>

                {isVinyl ? (
                  <button onClick={handleShareStory} className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}>
                    <Share2 className="w-3.5 h-3.5" />
                    <span className="text-[9.5px] font-medium">Share</span>
                  </button>
                ) : (
                  <button onClick={() => setPanel(panel === 'queue' ? 'art' : 'queue')} className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-xl ${mutedClass} hover:text-accent cursor-pointer`}>
                    <ListMusic className="w-3.5 h-3.5" />
                    <span className="text-[9.5px] font-medium">Queue</span>
                  </button>
                )}
              </div>

              {speedMenuOpen && (
                <div className="absolute bottom-14 left-1/4 -translate-x-1/2 p-1.5 rounded-2xl bg-zinc-900/95 border border-white/15 backdrop-blur-xl flex gap-1 shadow-xl z-20">
                  {SPEEDS.map((sp) => (
                    <button
                      key={sp}
                      onClick={() => { setPlaybackSpeed(sp); setSpeedMenuOpen(false); }}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${playbackRate === sp ? 'text-white' : 'text-white/75 hover:bg-white/10'}`}
                      style={playbackRate === sp ? { background: accentColor } : undefined}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              )}

              {sleepMenuOpen && (
                <div className="absolute bottom-14 left-1/2 -translate-x-1/2 p-2 rounded-2xl bg-zinc-900/95 border border-white/15 backdrop-blur-xl flex flex-wrap justify-center gap-1 w-64 shadow-xl z-20">
                  {[5, 10, 15, 30, 45, 60].map((m) => (
                    <button key={m} onClick={() => { setSleepTimer(m); setSleepMenuOpen(false); }} className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 text-white hover:bg-white/20 cursor-pointer">
                      {m}m
                    </button>
                  ))}
                  <button onClick={() => { setSleepTimer(null, true); setSleepMenuOpen(false); }} className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 text-white hover:bg-white/20 cursor-pointer">
                    End of track
                  </button>
                  {(sleepTimerEndsAt || sleepEndOfTrack) && (
                    <button onClick={() => { setSleepTimer(null, false); setSleepMenuOpen(false); }} className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-500/20 text-rose-400 cursor-pointer">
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
