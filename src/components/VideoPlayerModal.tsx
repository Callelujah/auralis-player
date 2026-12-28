import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  AudioLines,
  Lock,
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Subtitles,
  Sun,
  Unlock,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { resolveMediaFile } from '../services/db';
import { formatDuration } from '../services/formatSupport';
import { findActiveCue, parseSubtitles } from '../services/subtitleParser';
import type { SubtitleCue } from '../types/media';

const VIDEO_SPEEDS = [0.5, 1, 1.25, 1.5, 2];

interface AudioTrackItem {
  id: string;
  label: string;
  language: string;
  enabled: boolean;
}

export const VideoPlayerModal: React.FC = () => {
  const { activeVideo, closeVideo, updateVideo, settings, notify } = useApp();
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const subInputRef = useRef<HTMLInputElement>(null);
  const hideControlsTimer = useRef<number | null>(null);
  const lastTapRef = useRef<{ time: number; side: 'left' | 'right' }>({ time: 0, side: 'left' });
  const dragStartRef = useRef<{ y: number; side: 'left' | 'right'; startVal: number } | null>(null);

  const [srcUrl, setSrcUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [locked, setLocked] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [speed, setSpeed] = useState(settings.video.defaultSpeed || 1);
  const [brightness, setBrightness] = useState(1); // 0.3 to 1.4 CSS filter
  const [volume, setVolume] = useState(1);
  const [hudText, setHudText] = useState<string | null>(null);
  const [subtitles, setSubtitles] = useState<SubtitleCue[]>([]);
  const [showSubs, setShowSubs] = useState(true);
  const [audioTracks, setAudioTracks] = useState<AudioTrackItem[]>([]);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [showAudioMenu, setShowAudioMenu] = useState(false);

  const showHud = (msg: string) => {
    setHudText(msg);
    window.setTimeout(() => setHudText((cur) => (cur === msg ? null : cur)), 1100);
  };

  const resetHideTimer = () => {
    setControlsVisible(true);
    if (hideControlsTimer.current) window.clearTimeout(hideControlsTimer.current);
    hideControlsTimer.current = window.setTimeout(() => {
      if (playing) setControlsVisible(false);
    }, 3200);
  };

  useEffect(() => {
    if (!activeVideo) {
      setSrcUrl(null);
      setSubtitles([]);
      setAudioTracks([]);
      return;
    }

    // Native Android direct streaming (zero RAM bloat, instant seek!)
    if (activeVideo.nativeUrl) {
      setSrcUrl(activeVideo.nativeUrl);
      setSpeed(settings.video.defaultSpeed || 1);
      setBrightness(1);
      setLocked(false);
      setControlsVisible(true);
      return () => {
        if (hideControlsTimer.current) window.clearTimeout(hideControlsTimer.current);
      };
    }

    let createdUrl: string | null = null;
    resolveMediaFile(activeVideo.id).then((blob) => {
      if (!blob) {
        notify(`"${activeVideo.title}" is no longer accessible on this device.`, 'error');
        closeVideo();
        return;
      }
      createdUrl = URL.createObjectURL(blob);
      setSrcUrl(createdUrl);
      setSpeed(settings.video.defaultSpeed || 1);
      setBrightness(1);
      setLocked(false);
      setControlsVisible(true);
    });

    return () => {
      if (createdUrl) URL.revokeObjectURL(createdUrl);
      if (hideControlsTimer.current) window.clearTimeout(hideControlsTimer.current);
    };
  }, [activeVideo?.id]);

  // Save resume position on unmount/close
  const saveProgress = () => {
    if (!activeVideo || !videoRef.current) return;
    const pos = videoRef.current.currentTime || 0;
    const dur = videoRef.current.duration || activeVideo.duration;
    const finished = dur > 0 && pos >= dur - 5;
    updateVideo({
      ...activeVideo,
      duration: dur > 0 ? dur : activeVideo.duration,
      resumePosition: finished ? 0 : pos,
      lastWatched: Date.now(),
      watchCount: activeVideo.watchCount + 1,
    });
  };

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  if (!activeVideo) return null;

  const activeCue = showSubs ? findActiveCue(subtitles, currentTime) : null;
  const subSizeClass =
    settings.video.subtitleFontSize === 'sm'
      ? 'text-xs'
      : settings.video.subtitleFontSize === 'lg'
        ? 'text-lg'
        : 'text-sm sm:text-base';

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
    resetHideTimer();
  };

  const seekBy = (delta: number) => {
    const v = videoRef.current;
    if (!v) return;
    const next = Math.max(0, Math.min(v.duration || 0, v.currentTime + delta));
    v.currentTime = next;
    setCurrentTime(next);
    showHud(`${delta > 0 ? '+' : ''}${delta}s`);
    resetHideTimer();
  };

  const toggleFullscreen = async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
        if (settings.video.autoLandscape && screen.orientation && 'lock' in screen.orientation) {
          (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })
            .lock?.('landscape')
            .catch(() => {});
        }
      } else {
        await document.exitFullscreen();
        if (screen.orientation && 'unlock' in screen.orientation) {
          screen.orientation.unlock?.();
        }
      }
    } catch {
      // fullscreen restricted
    }
  };

  const togglePiP = async () => {
    const v = videoRef.current as (HTMLVideoElement & { requestPictureInPicture?: () => Promise<void> }) | null;
    if (!v || !v.requestPictureInPicture) {
      notify('Picture-in-Picture is not supported in this browser.', 'info');
      return;
    }
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await v.requestPictureInPicture();
      }
    } catch {
      notify('Could not enter Picture-in-Picture.', 'error');
    }
  };

  const handleSubtitleFile = async (file?: File | null) => {
    if (!file) return;
    const text = await file.text();
    const parsed = parseSubtitles(text);
    if (parsed.length === 0) {
      notify('Could not parse subtitles. Use .srt or .vtt format.', 'error');
      return;
    }
    setSubtitles(parsed);
    setShowSubs(true);
    notify(`Loaded ${parsed.length} subtitle lines.`, 'success');
  };

  const handleSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (locked) {
      setControlsVisible(true);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const side: 'left' | 'right' = e.clientX - rect.left < rect.width / 2 ? 'left' : 'right';
    const now = Date.now();
    if (now - lastTapRef.current.time < 280 && lastTapRef.current.side === side) {
      const step = settings.video.doubleTapSeconds || 10;
      seekBy(side === 'left' ? -step : step);
      lastTapRef.current.time = 0;
    } else {
      lastTapRef.current = { time: now, side };
      setControlsVisible((v) => !v);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (locked || !settings.video.gestureControls || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const rect = e.currentTarget.getBoundingClientRect();
    const side: 'left' | 'right' = touch.clientX - rect.left < rect.width / 2 ? 'left' : 'right';
    dragStartRef.current = {
      y: touch.clientY,
      side,
      startVal: side === 'left' ? brightness : volume,
    };
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || locked || e.touches.length !== 1) return;
    const dy = dragStartRef.current.y - e.touches[0].clientY;
    if (Math.abs(dy) < 18) return;
    const delta = dy / 220;
    if (dragStartRef.current.side === 'left') {
      const next = Math.max(0.3, Math.min(1.4, dragStartRef.current.startVal + delta));
      setBrightness(next);
      showHud(`Brightness ${Math.round(((next - 0.3) / 1.1) * 100)}%`);
    } else {
      const next = Math.max(0, Math.min(1, dragStartRef.current.startVal + delta));
      setVolume(next);
      if (videoRef.current) videoRef.current.volume = next;
      showHud(`Volume ${Math.round(next * 100)}%`);
    }
  };

  const handleTouchEnd = () => {
    dragStartRef.current = null;
  };

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 bg-black text-white flex items-center justify-center overflow-hidden select-none animate-fade-in"
      onMouseMove={() => resetHideTimer()}
    >
      <input
        ref={subInputRef}
        type="file"
        accept=".srt,.vtt,text/vtt"
        className="hidden"
        onChange={(e) => handleSubtitleFile(e.target.files?.[0])}
      />

      {srcUrl && (
        <video
          ref={videoRef}
          src={srcUrl}
          playsInline
          autoPlay
          className="w-full h-full object-contain"
          style={{ filter: `brightness(${brightness})` }}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            setDuration(v.duration || 0);
            v.playbackRate = speed;
            v.volume = volume;
            if (settings.video.autoResume && activeVideo.resumePosition > 3 && activeVideo.resumePosition < v.duration - 5) {
              v.currentTime = activeVideo.resumePosition;
              showHud(`Resumed at ${formatDuration(activeVideo.resumePosition)}`);
            }
            // Inspect audio tracks if browser supports HTMLVideoElement.audioTracks
            const vAny = v as HTMLVideoElement & { audioTracks?: ArrayLike<AudioTrackItem> };
            if (vAny.audioTracks && vAny.audioTracks.length > 0) {
              const list: AudioTrackItem[] = [];
              for (let i = 0; i < vAny.audioTracks.length; i++) {
                const tr = vAny.audioTracks[i];
                list.push({
                  id: tr.id || String(i),
                  label: tr.label || `Track ${i + 1}`,
                  language: tr.language || '',
                  enabled: tr.enabled,
                });
              }
              setAudioTracks(list);
            }
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            saveProgress();
            setControlsVisible(true);
          }}
          onError={() => {
            notify(
              `This browser cannot decode .${activeVideo.extension.toUpperCase()} (${activeVideo.title}). Try MP4 (H.264/AAC) or WebM (VP9/Opus).`,
              'error'
            );
          }}
        />
      )}

      {/* Gesture / Tap Overlay */}
      <div
        className="absolute inset-0 z-10"
        onClick={handleSurfaceClick}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      />

      {/* Subtitle Overlay */}
      {activeCue && (
        <div className="pointer-events-none absolute bottom-24 inset-x-6 z-20 flex justify-center">
          <span
            className={`${subSizeClass} px-3.5 py-1.5 rounded-xl bg-black/70 text-white font-medium text-center leading-snug whitespace-pre-line shadow-lg`}
          >
            {activeCue.text}
          </span>
        </div>
      )}

      {/* Center Gesture HUD */}
      {hudText && (
        <div className="pointer-events-none absolute z-30 px-4 py-2 rounded-2xl bg-black/75 backdrop-blur-md text-sm font-semibold text-white flex items-center gap-2">
          {hudText.includes('Brightness') && <Sun className="w-4 h-4 text-amber-400" />}
          {hudText.includes('Volume') && <Volume2 className="w-4 h-4 text-sky-400" />}
          {hudText}
        </div>
      )}

      {/* Locked State Pill */}
      {locked && controlsVisible && (
        <button
          onClick={() => {
            setLocked(false);
            resetHideTimer();
          }}
          className="absolute left-5 top-1/2 -translate-y-1/2 z-30 px-3.5 py-2.5 rounded-full bg-black/70 border border-white/20 backdrop-blur-md flex items-center gap-2 text-xs font-semibold cursor-pointer"
        >
          <Unlock className="w-4 h-4 text-accent" /> Unlock
        </button>
      )}

      {/* Controls Overlay */}
      {!locked && controlsVisible && (
        <div className="absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-b from-black/70 via-transparent to-black/82 pointer-events-none">
          {/* Top Bar */}
          <div
            className="px-4 pb-3 flex items-center justify-between gap-2 pointer-events-auto"
            style={{ paddingTop: 'max(14px, var(--safe-top))' }}
          >
            <button
              onClick={() => {
                saveProgress();
                closeVideo();
              }}
              className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="flex-1 min-w-0 px-2">
              <p className="text-sm font-semibold truncate">{activeVideo.title}</p>
              <p className="text-[11px] text-white/60 uppercase">
                {activeVideo.extension}
                {activeVideo.width && activeVideo.height ? ` • ${activeVideo.width}×${activeVideo.height}` : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => subInputRef.current?.click()}
                title="Load SRT / VTT subtitles"
                className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 cursor-pointer"
              >
                <Subtitles className="w-4 h-4" />
              </button>
              <button
                onClick={() => togglePiP()}
                title="Picture in Picture"
                className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 cursor-pointer"
              >
                <PictureInPicture2 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setLocked(true)}
                title="Lock screen"
                className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center Transport */}
          <div className="flex items-center justify-center gap-8 pointer-events-auto">
            <button
              onClick={() => seekBy(-(settings.video.doubleTapSeconds || 10))}
              className="w-12 h-12 rounded-full bg-black/45 flex items-center justify-center hover:bg-white/20 cursor-pointer"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
            <button
              onClick={togglePlay}
              className="w-16 h-16 rounded-full flex items-center justify-center shadow-2xl active:scale-95 transition-transform cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              {playing ? (
                <Pause className="w-7 h-7 fill-white" />
              ) : (
                <Play className="w-7 h-7 fill-white ml-1" />
              )}
            </button>
            <button
              onClick={() => seekBy(settings.video.doubleTapSeconds || 10)}
              className="w-12 h-12 rounded-full bg-black/45 flex items-center justify-center hover:bg-white/20 cursor-pointer"
            >
              <RotateCw className="w-5 h-5" />
            </button>
          </div>

          {/* Bottom Bar */}
          <div
            className="px-4 pt-3 space-y-2.5 pointer-events-auto"
            style={{ paddingBottom: 'max(16px, var(--safe-bottom))' }}
          >
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-medium tabular-nums text-white/80 w-10">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                step={0.1}
                value={Math.min(currentTime, duration || 1)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (videoRef.current) videoRef.current.currentTime = val;
                  setCurrentTime(val);
                  resetHideTimer();
                }}
                className="aura-slider flex-1"
                style={{
                  background: `linear-gradient(to right, var(--accent) ${(currentTime / Math.max(1, duration)) * 100}%, rgba(255,255,255,0.28) ${(currentTime / Math.max(1, duration)) * 100}%)`,
                }}
              />
              <span className="text-[11px] font-medium tabular-nums text-white/80 w-10 text-right">
                {formatDuration(duration)}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs relative">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setShowSpeedMenu((s) => !s);
                    setShowAudioMenu(false);
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/12 font-semibold cursor-pointer"
                >
                  {speed}x
                </button>
                {subtitles.length > 0 && (
                  <button
                    onClick={() => setShowSubs((s) => !s)}
                    className={`px-3 py-1.5 rounded-full font-semibold cursor-pointer ${
                      showSubs ? 'bg-accent text-white' : 'bg-white/12 text-white/70'
                    }`}
                    style={showSubs ? { background: 'var(--accent)' } : undefined}
                  >
                    CC
                  </button>
                )}
                <button
                  onClick={() => {
                    if (audioTracks.length === 0) {
                      notify('Multiple audio tracks are not exposed by this browser for this file.', 'info');
                    } else {
                      setShowAudioMenu((s) => !s);
                      setShowSpeedMenu(false);
                    }
                  }}
                  className="px-3 py-1.5 rounded-full bg-white/12 font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <AudioLines className="w-3.5 h-3.5" /> Audio
                </button>
              </div>

              <button
                onClick={toggleFullscreen}
                className="w-9 h-9 rounded-full bg-white/12 flex items-center justify-center hover:bg-white/20 cursor-pointer"
              >
                {fullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
              </button>

              {showSpeedMenu && (
                <div className="absolute bottom-12 left-0 p-1.5 rounded-2xl bg-zinc-900/95 border border-white/15 flex gap-1">
                  {VIDEO_SPEEDS.map((sp) => (
                    <button
                      key={sp}
                      onClick={() => {
                        setSpeed(sp);
                        if (videoRef.current) videoRef.current.playbackRate = sp;
                        setShowSpeedMenu(false);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                        speed === sp ? 'text-white' : 'text-white/75 hover:bg-white/10'
                      }`}
                      style={speed === sp ? { background: 'var(--accent)' } : undefined}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              )}

              {showAudioMenu && audioTracks.length > 0 && (
                <div className="absolute bottom-12 left-16 p-2 rounded-2xl bg-zinc-900/95 border border-white/15 space-y-1 min-w-40">
                  {audioTracks.map((tr, i) => (
                    <button
                      key={tr.id}
                      onClick={() => {
                        const vAny = videoRef.current as (HTMLVideoElement & { audioTracks?: ArrayLike<{ enabled: boolean }> }) | null;
                        if (vAny?.audioTracks) {
                          for (let j = 0; j < vAny.audioTracks.length; j++) {
                            vAny.audioTracks[j].enabled = j === i;
                          }
                          setAudioTracks((prev) =>
                            prev.map((item, idx) => ({ ...item, enabled: idx === i }))
                          );
                        }
                        setShowAudioMenu(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-xl text-xs cursor-pointer ${
                        tr.enabled ? 'bg-accent text-white font-semibold' : 'text-white/80 hover:bg-white/10'
                      }`}
                      style={tr.enabled ? { background: 'var(--accent)' } : undefined}
                    >
                      {tr.label} {tr.language ? `(${tr.language})` : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
