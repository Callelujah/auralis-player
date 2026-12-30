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

const STATIC_SEED = [
  0.28, 0.44, 0.62, 0.36, 0.78, 0.92, 0.54, 0.86, 0.64, 0.96, 0.48, 0.72,
  0.88, 0.40, 0.68, 0.94, 0.56, 0.82, 0.46, 0.74, 0.98, 0.52, 0.70, 0.42,
  0.84, 0.60, 0.76, 0.34, 0.66, 0.90, 0.50, 0.78, 0.38, 0.62, 0.86, 0.44,
  0.72, 0.54, 0.32, 0.24,
];

/**
 * Dedicated live waveform / spectrum renderer for Aura's 8 Full Theme Presets.
 * Drives smoothly from Web Audio AnalyserNode when FX is active, or falls back to
 * an elegant phase-animated mathematical envelope when using native HTML5 streaming.
 */
export const ThemeVisualizer: React.FC<ThemeVisualizerProps> = ({
  variant,
  isPlaying,
  progressPct,
  onSeekFraction,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef(0);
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

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const playing = playingRef.current;
      const pct = Math.max(0, Math.min(1, progressRef.current / 100));
      if (playing) phaseRef.current += 0.065;
      const ph = phaseRef.current;

      const hasLive = playing && audioEngine.getAnalyserData(freqData);
      const sample = (i: number, total: number) => {
        if (hasLive) {
          return Math.max(0.12, freqData[i % freqData.length] / 255);
        }
        const base = STATIC_SEED[i % STATIC_SEED.length];
        if (!playing) return base * 0.65;
        const osc = 0.5 + 0.5 * Math.sin(ph * 1.4 + i * 0.45 + (i / total) * 4);
        return Math.max(0.14, Math.min(1, base * (0.52 + 0.58 * osc)));
      };

      if (variant === 'sine-neon') {
        // Amethyst Eclipse: smooth dual sinusoidal neon purple/pink wave
        const midY = h / 2;
        const drawSine = (amp: number, freq: number, offset: number, stroke: string, blur: number, width: number) => {
          ctx.save();
          ctx.beginPath();
          for (let x = 0; x <= w; x += 2) {
            const nx = x / w;
            const env = Math.sin(nx * Math.PI);
            const y = midY + Math.sin(nx * freq + ph + offset) * amp * env * (playing ? 1 : 0.45);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = stroke;
          ctx.lineWidth = width;
          ctx.shadowColor = stroke;
          ctx.shadowBlur = blur;
          ctx.stroke();
          ctx.restore();
        };
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, '#A855F7');
        grad.addColorStop(0.5, '#D946EF');
        grad.addColorStop(1, '#EC4899');
        drawSine(h * 0.34, 14, 0, '#D946EF', 14, 2.8);
        drawSine(h * 0.24, 20, 1.8, '#A855F7', 8, 1.5);
        // Active progress dot line underneath
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(0, h - 3, w, 2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, h - 3, w * pct, 2.5);
      } else if (variant === 'oscilloscope') {
        // Solar Ember: symmetrical warm golden-orange oscilloscope envelope
        const midY = h / 2;
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, '#EA580C');
        grad.addColorStop(0.5, '#FBBF24');
        grad.addColorStop(1, '#F97316');

        ctx.save();
        ctx.beginPath();
        for (let x = 0; x <= w; x += 2) {
          const nx = x / w;
          const env = Math.sin(nx * Math.PI);
          const v = sample(Math.floor(nx * 28), 28) * env * (h * 0.38);
          const wave = Math.sin(nx * 26 - ph * 1.2) * v;
          if (x === 0) ctx.moveTo(x, midY - wave);
          else ctx.lineTo(x, midY - wave);
        }
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.shadowColor = '#F97316';
        ctx.shadowBlur = 10;
        ctx.stroke();

        ctx.beginPath();
        for (let x = 0; x <= w; x += 2) {
          const nx = x / w;
          const env = Math.sin(nx * Math.PI);
          const v = sample(Math.floor(nx * 28), 28) * env * (h * 0.32);
          const wave = Math.sin(nx * 26 - ph * 1.2) * v;
          if (x === 0) ctx.moveTo(x, midY + wave);
          else ctx.lineTo(x, midY + wave);
        }
        ctx.globalAlpha = 0.5;
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();
      } else if (variant === 'pulse-wave') {
        // Carbon Titanium: sharp racing red ECG/pulse horizontal line
        const midY = h / 2;
        ctx.save();
        ctx.beginPath();
        const segs = 56;
        for (let i = 0; i <= segs; i++) {
          const x = (i / segs) * w;
          const active = i / segs <= pct;
          const amp = sample(i, segs) * (h * 0.42) * (active ? 1 : 0.6);
          const y = i % 2 === 0 ? midY - amp : midY + amp * 0.88;
          if (i === 0) ctx.moveTo(x, midY);
          else ctx.lineTo(x, y);
        }
        const grad = ctx.createLinearGradient(0, 0, w, 0);
        grad.addColorStop(0, '#EF4444');
        grad.addColorStop(Math.max(0.01, pct), '#F97316');
        grad.addColorStop(Math.min(1, pct + 0.01), 'rgba(148,163,184,0.35)');
        grad.addColorStop(1, 'rgba(148,163,184,0.22)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.shadowColor = '#EF4444';
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.restore();
      } else if (variant === 'pastel-line') {
        // Classic Pure White: ultra-delicate blush pink linear wave
        const midY = h / 2;
        ctx.save();
        ctx.beginPath();
        for (let x = 0; x <= w; x += 2) {
          const nx = x / w;
          const y = midY + Math.sin(nx * 16 + ph * 0.9) * Math.sin(nx * Math.PI) * (playing ? h * 0.24 : h * 0.12);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(236, 72, 153, 0.25)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Active line segment
        ctx.beginPath();
        ctx.moveTo(0, midY);
        ctx.lineTo(w * pct, midY);
        ctx.strokeStyle = '#EC4899';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(w * pct, midY, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = '#EC4899';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();
        ctx.restore();
      } else {
        // Bar-based visualizers: spectrum-bars | micro-bars | rainbow-bars | radial-ring fallback
        const bars = variant === 'micro-bars' ? 48 : variant === 'spectrum-bars' ? 28 : 42;
        const gap = variant === 'micro-bars' ? 2 : 3.5;
        const bw = Math.max(1.5, (w - gap * (bars - 1)) / bars);
        const midY = h / 2;

        for (let i = 0; i < bars; i++) {
          const active = i / bars <= pct;
          const val = sample(i, bars);
          const bh = Math.max(3, val * (h - 6));
          const x = i * (bw + gap);
          const y = variant === 'rainbow-bars' ? midY - bh / 2 : h - bh;

          if (variant === 'spectrum-bars') {
            ctx.fillStyle = active
              ? i % 2 === 0
                ? '#06B6D4'
                : '#EC4899'
              : 'rgba(103, 232, 249, 0.2)';
          } else if (variant === 'micro-bars') {
            ctx.fillStyle = active
              ? `hsl(${155 + (i / bars) * 32}, 86%, 54%)`
              : 'rgba(16, 185, 129, 0.22)';
          } else if (variant === 'rainbow-bars') {
            ctx.fillStyle = active
              ? `hsl(${185 + (i / bars) * 145}, 92%, 66%)`
              : 'rgba(255, 255, 255, 0.2)';
          } else {
            ctx.fillStyle = active ? '#3B82F6' : 'rgba(147, 197, 253, 0.22)';
          }

          ctx.beginPath();
          ctx.roundRect(x, y, bw, bh, variant === 'spectrum-bars' ? 1.5 : 999);
          ctx.fill();
        }
      }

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
      height={variant === 'pastel-line' ? 38 : 54}
      onClick={handlePointer}
      onPointerMove={(e) => {
        if (e.buttons === 1) handlePointer(e);
      }}
      aria-label="Audio waveform seek bar"
      className={`w-full cursor-pointer touch-none select-none ${
        variant === 'pastel-line' ? 'h-9' : 'h-12'
      } ${className}`}
    />
  );
};

/**
 * Rotating Circular Radial Spectrum Ring for Starlight Sapphire theme.
 */
export const RadialSpectrumRing: React.FC<{ isPlaying: boolean }> = ({ isPlaying }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let phase = 0;
    const data = new Uint8Array(64) as Uint8Array<ArrayBuffer>;

    const render = () => {
      const size = canvas.width;
      const cx = size / 2;
      const cy = size / 2;
      const baseR = size * 0.34;
      ctx.clearRect(0, 0, size, size);

      const hasLive = isPlaying && audioEngine.getAnalyserData(data);
      if (isPlaying) phase += 0.04;

      const spokes = 60;
      for (let i = 0; i < spokes; i++) {
        const angle = (i / spokes) * Math.PI * 2 + phase * 0.25;
        const v = hasLive
          ? data[i % data.length] / 255
          : (0.28 + 0.68 * Math.abs(Math.sin(i * 0.52 + phase))) * (isPlaying ? 1 : 0.45);
        const len = 6 + v * (size * 0.13);
        const x1 = cx + Math.cos(angle) * baseR;
        const y1 = cy + Math.sin(angle) * baseR;
        const x2 = cx + Math.cos(angle) * (baseR + len);
        const y2 = cy + Math.sin(angle) * (baseR + len);

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(59,130,246,0.9)' : 'rgba(34,211,238,0.85)';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.stroke();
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
