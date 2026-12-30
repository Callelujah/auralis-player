import React, { useEffect, useRef } from 'react';
import type { VisualizerStyle } from '../types/media';
import { audioEngine } from '../services/audioEngine';

interface ThemeVisualizerProps {
  variant: VisualizerStyle;
  isPlaying: boolean;
  progressPct: number;
  onSeekFraction: (frac: number) => void;
  className?: string;
}

function getThemeColors(variant: VisualizerStyle): { start: string; end: string; dim: string; thumb: string } {
  switch (variant) {
    case 'sine-neon':
      return { start: '#A855F7', end: '#EC4899', dim: 'rgba(216,180,254,0.22)', thumb: '#FFFFFF' };
    case 'spectrum-bars':
      return { start: '#06B6D4', end: '#EC4899', dim: 'rgba(103,232,249,0.20)', thumb: '#22D3EE' };
    case 'oscilloscope':
      return { start: '#F97316', end: '#FBBF24', dim: 'rgba(253,186,116,0.22)', thumb: '#FBBF24' };
    case 'micro-bars':
      return { start: '#10B981', end: '#22D3EE', dim: 'rgba(52,211,153,0.20)', thumb: '#34D399' };
    case 'radial-ring':
      return { start: '#3B82F6', end: '#22D3EE', dim: 'rgba(147,197,253,0.22)', thumb: '#60A5FA' };
    case 'pulse-wave':
      return { start: '#EF4444', end: '#F97316', dim: 'rgba(148,163,184,0.26)', thumb: '#F87171' };
    case 'rainbow-bars':
      return { start: '#22D3EE', end: '#FF3A98', dim: 'rgba(255,255,255,0.22)', thumb: '#FFFFFF' };
    case 'pastel-line':
      return { start: '#EC4899', end: '#F472B6', dim: 'rgba(236,72,153,0.20)', thumb: '#EC4899' };
  }
}

/**
 * Single Unified Interactive Waveform Seekbar (NO duplicate progress bars, NO fake waves).
 * - Played portion = glowing active theme color.
 * - Remaining portion = calm dim muted color.
 * - When real Web Audio FFT/PCM data is active & playing, the seekbar itself pulses with the audio.
 * - When paused or when real audio data is unavailable, renders a calm, clean straight progress line.
 */
export const ThemeVisualizer: React.FC<ThemeVisualizerProps> = ({
  variant,
  isPlaying,
  progressPct,
  onSeekFraction,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(progressPct);
  const playingRef = useRef(isPlaying);

  useEffect(() => { progressRef.current = progressPct; }, [progressPct]);
  useEffect(() => { playingRef.current = isPlaying; }, [isPlaying]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const freqData = new Uint8Array(64) as Uint8Array<ArrayBuffer>;
    const pcmData = new Uint8Array(128) as Uint8Array<ArrayBuffer>;
    const palette = getThemeColors(variant);

    const drawCalmStraightLine = (w: number, h: number, pct: number) => {
      const midY = h / 2;
      const trackH = 3.5;
      const xSplit = w * pct;

      // Remaining muted line
      ctx.fillStyle = palette.dim;
      ctx.beginPath();
      ctx.roundRect(0, midY - trackH / 2, w, trackH, 999);
      ctx.fill();

      // Played glowing line
      if (xSplit > 0) {
        const grad = ctx.createLinearGradient(0, 0, Math.max(1, xSplit), 0);
        grad.addColorStop(0, palette.start);
        grad.addColorStop(1, palette.end);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(0, midY - trackH / 2, xSplit, trackH, 999);
        ctx.fill();
      }

      // Crisp scrubber thumb
      ctx.save();
      ctx.beginPath();
      ctx.arc(Math.max(6, Math.min(w - 6, xSplit)), midY, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = palette.thumb;
      ctx.shadowColor = palette.end;
      ctx.shadowBlur = 8;
      ctx.fill();
      if (variant === 'pastel-line') {
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
      }
      ctx.restore();
    };

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const playing = playingRef.current;
      const pct = Math.max(0, Math.min(1, progressRef.current / 100));
      const xSplit = w * pct;
      const midY = h / 2;

      const hasFreq = playing && audioEngine.getAnalyserData(freqData);
      const hasPcm =
        playing &&
        (variant === 'sine-neon' || variant === 'oscilloscope' || variant === 'pulse-wave' || variant === 'pastel-line') &&
        audioEngine.getTimeDomainData(pcmData);

      // Safe honest fallback: ZERO fake motion when paused or no real audio FFT/PCM data exists
      if (!hasFreq && !hasPcm) {
        drawCalmStraightLine(w, h, pct);
        if (playing) {
          raf = requestAnimationFrame(draw);
        }
        return;
      }

      if (hasPcm && (variant === 'sine-neon' || variant === 'oscilloscope' || variant === 'pulse-wave' || variant === 'pastel-line')) {
        const ampScale = variant === 'pastel-line' ? 0.52 : variant === 'pulse-wave' ? 0.92 : 0.78;
        const lineW = variant === 'pastel-line' ? 2.2 : 2.6;

        // Remaining (dim) portion of real PCM waveform seekbar
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < pcmData.length; i++) {
          const x = (i / (pcmData.length - 1)) * w;
          const v = (pcmData[i] - 128) / 128;
          const y = midY + v * (h * 0.44 * ampScale);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = palette.dim;
        ctx.lineWidth = lineW;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Played (glowing) portion clipped cleanly to current playback progress
        if (xSplit > 0) {
          ctx.beginPath();
          ctx.rect(0, 0, xSplit, h);
          ctx.clip();

          const grad = ctx.createLinearGradient(0, 0, w, 0);
          grad.addColorStop(0, palette.start);
          grad.addColorStop(1, palette.end);

          ctx.beginPath();
          for (let i = 0; i < pcmData.length; i++) {
            const x = (i / (pcmData.length - 1)) * w;
            const v = (pcmData[i] - 128) / 128;
            const y = midY + v * (h * 0.44 * ampScale);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = grad;
          ctx.lineWidth = lineW + 0.4;
          ctx.shadowColor = palette.end;
          ctx.shadowBlur = 10;
          ctx.stroke();
        }
        ctx.restore();
      } else {
        // Real FFT bar-based seekbar (played = lit gradient, remaining = dim)
        const bars = variant === 'micro-bars' ? 46 : variant === 'spectrum-bars' ? 30 : 38;
        const gap = variant === 'micro-bars' ? 2.2 : 3.5;
        const bw = Math.max(2, (w - gap * (bars - 1)) / bars);

        for (let i = 0; i < bars; i++) {
          const frac = i / bars;
          const active = frac <= pct;
          const bin = Math.min(freqData.length - 1, Math.floor(frac * freqData.length));
          const mag = freqData[bin] / 255;
          const bh = Math.max(3, mag * (h - 6));
          const x = i * (bw + gap);
          const y = midY - bh / 2;

          if (active) {
            if (variant === 'rainbow-bars') {
              ctx.fillStyle = `hsl(${185 + frac * 145}, 92%, 66%)`;
            } else {
              const grad = ctx.createLinearGradient(0, 0, w, 0);
              grad.addColorStop(0, palette.start);
              grad.addColorStop(1, palette.end);
              ctx.fillStyle = grad;
            }
          } else {
            ctx.fillStyle = palette.dim;
          }

          ctx.beginPath();
          ctx.roundRect(x, y, bw, bh, variant === 'spectrum-bars' ? 1.5 : 999);
          ctx.fill();
        }
      }

      // Scrubber dot right at the exact current second
      ctx.save();
      ctx.beginPath();
      ctx.arc(Math.max(5, Math.min(w - 5, xSplit)), midY, 5, 0, Math.PI * 2);
      ctx.fillStyle = palette.thumb;
      ctx.shadowColor = palette.end;
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.restore();

      if (playing) {
        raf = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(raf);
  }, [variant, isPlaying, progressPct]);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    onSeekFraction(frac);
  };

  return (
    <canvas
      ref={canvasRef}
      width={360}
      height={42}
      onClick={handlePointer}
      onPointerMove={(e) => {
        if (e.buttons === 1) handlePointer(e);
      }}
      role="slider"
      aria-label="Audio waveform seek bar"
      aria-valuenow={Math.round(progressPct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`w-full h-10 cursor-pointer touch-none select-none ${className}`}
    />
  );
};

/**
 * Real-FFT Circular Radial Ring for Starlight Sapphire theme.
 * Displays a calm glowing ring when paused or when real FFT data is unavailable (ZERO fake animation).
 */
export const RadialSpectrumRing: React.FC<{ isPlaying: boolean }> = ({ isPlaying }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const data = new Uint8Array(64) as Uint8Array<ArrayBuffer>;

    const render = () => {
      const size = canvas.width;
      const cx = size / 2;
      const cy = size / 2;
      const baseR = size * 0.35;
      ctx.clearRect(0, 0, size, size);

      // Calm thin glowing halo circle always present
      ctx.beginPath();
      ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(59,130,246,0.38)';
      ctx.lineWidth = 2;
      ctx.stroke();

      const hasLive = isPlaying && audioEngine.getAnalyserData(data);
      if (hasLive) {
        const spokes = 60;
        for (let i = 0; i < spokes; i++) {
          const angle = (i / spokes) * Math.PI * 2 - Math.PI / 2;
          const v = data[i % data.length] / 255;
          const len = Math.max(2, v * (size * 0.12));
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * baseR, cy + Math.sin(angle) * baseR);
          ctx.lineTo(cx + Math.cos(angle) * (baseR + len), cy + Math.sin(angle) * (baseR + len));
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(59,130,246,0.9)' : 'rgba(34,211,238,0.85)';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      }

      if (isPlaying) raf = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  return (
    <canvas
      ref={canvasRef}
      width={300}
      height={300}
      className="absolute inset-0 w-full h-full pointer-events-none"
    />
  );
};
