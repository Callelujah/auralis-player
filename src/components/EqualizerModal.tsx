import React, { useEffect, useState } from 'react';
import { AudioWaveform, Info, RotateCcw, Sliders, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { EQ_FREQ_LABELS, EQ_PRESETS } from '../services/defaults';

export const EqualizerModal: React.FC = () => {
  const { eqModalOpen, setEqModalOpen, settings, updateAudio, engineType } = useApp();
  const audio = settings.audio;
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);

  useEffect(() => {
    if (!eqModalOpen) return;
    if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => setDevices(list.filter((d) => d.kind === 'audiooutput')))
        .catch(() => {});
    }
  }, [eqModalOpen]);

  if (!eqModalOpen) return null;

  const applyPreset = (presetId: string) => {
    const preset = EQ_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    updateAudio({
      useWebAudioFX: true,
      eqEnabled: true,
      presetId: preset.id,
      eqBands: [...preset.bands],
      bassBoost: preset.bassBoost,
      virtualizer: preset.virtualizer,
    });
  };

  const setBand = (index: number, value: number) => {
    const next = [...audio.eqBands];
    next[index] = value;
    updateAudio({
      useWebAudioFX: true,
      eqEnabled: true,
      presetId: 'custom',
      eqBands: next,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-xl max-h-[92dvh] overflow-y-auto glass rounded-t-3xl sm:rounded-3xl p-5 space-y-5 animate-sheet-up">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white"
              style={{ background: 'var(--accent)' }}
            >
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text)]">Equalizer & Sound FX</h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Engine: <span className="font-semibold text-accent">{engineType}</span>
              </p>
            </div>
          </div>
          <button
            onClick={() => setEqModalOpen(false)}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Web Audio Processing Switch */}
        <div className="p-3.5 rounded-2xl bg-[var(--bg-subtle)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--text)] flex items-center gap-1.5">
              <AudioWaveform className="w-4 h-4 text-accent" /> Web Audio API FX Engine
            </p>
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
              Required for 10-band EQ, Bass Boost, Virtualizer, Balance & Normalization. Disable for pure native battery-saving playback.
            </p>
          </div>
          <button
            role="switch"
            aria-checked={audio.useWebAudioFX}
            onClick={() => updateAudio({ useWebAudioFX: !audio.useWebAudioFX })}
            className="w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer"
            style={{ background: audio.useWebAudioFX ? 'var(--accent)' : 'var(--bg-hover)' }}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                audio.useWebAudioFX ? 'translate-x-5 rtl:-translate-x-5' : ''
              }`}
            />
          </button>
        </div>

        {/* Presets */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Profiles
            </span>
            <button
              onClick={() => applyPreset('flat')}
              className="text-xs font-medium text-accent flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Reset Flat
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {EQ_PRESETS.map((p) => {
              const active = audio.presetId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => applyPreset(p.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                  }`}
                  style={active ? { background: 'var(--accent)' } : undefined}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* 10-Band Vertical Sliders */}
        <div
          className={`p-4 rounded-2xl surface-card transition-opacity ${
            audio.useWebAudioFX ? 'opacity-100' : 'opacity-55'
          }`}
        >
          <div className="grid grid-cols-10 gap-1 sm:gap-2 items-center">
            {EQ_FREQ_LABELS.map((label, idx) => {
              const val = audio.eqBands[idx] || 0;
              return (
                <div key={label} className="flex flex-col items-center gap-2">
                  <span className="text-[9.5px] font-semibold tabular-nums text-[var(--text-secondary)]">
                    {val > 0 ? `+${val}` : val}
                  </span>
                  <div className="h-32 flex items-center justify-center relative">
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={val}
                      onChange={(e) => setBand(idx, Number(e.target.value))}
                      aria-label={`${label} Hz`}
                      className="auralis-slider w-28 -rotate-90 origin-center"
                    />
                  </div>
                  <span className="text-[9.5px] font-semibold text-[var(--text-muted)]">{label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Effects Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl surface-card space-y-2">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-[var(--text)]">Bass Boost</span>
              <span className="text-accent tabular-nums">+{audio.bassBoost} dB</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={0.5}
              value={audio.bassBoost}
              onChange={(e) => updateAudio({ useWebAudioFX: true, bassBoost: Number(e.target.value) })}
              className="auralis-slider w-full"
            />
          </div>

          <div className="p-3.5 rounded-2xl surface-card space-y-2">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-[var(--text)]">Virtualizer (3D Width)</span>
              <span className="text-accent tabular-nums">{audio.virtualizer}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={audio.virtualizer}
              onChange={(e) => updateAudio({ useWebAudioFX: true, virtualizer: Number(e.target.value) })}
              className="auralis-slider w-full"
            />
          </div>

          <div className="p-3.5 rounded-2xl surface-card space-y-2">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-[var(--text)]">Independent Volume</span>
              <span className="text-accent tabular-nums">{Math.round(audio.volume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={audio.volume}
              onChange={(e) => updateAudio({ volume: Number(e.target.value) })}
              className="auralis-slider w-full"
            />
          </div>

          <div className="p-3.5 rounded-2xl surface-card space-y-2">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-[var(--text)]">L / R Balance</span>
              <span className="text-accent tabular-nums">
                {audio.balance === 0 ? 'Center' : audio.balance < 0 ? `L ${Math.round(Math.abs(audio.balance) * 100)}%` : `R ${Math.round(audio.balance * 100)}%`}
              </span>
            </div>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={audio.balance}
              onChange={(e) => updateAudio({ useWebAudioFX: true, balance: Number(e.target.value) })}
              className="auralis-slider w-full"
            />
          </div>
        </div>

        {/* Normalization / ReplayGain */}
        <div className="p-3.5 rounded-2xl surface-card flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[var(--text)]">Volume Normalization (Dynamic)</p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Uses Web Audio DynamicsCompressor to level quiet & loud passages (browser approximation of ReplayGain).
            </p>
          </div>
          <button
            role="switch"
            aria-checked={audio.normalization}
            onClick={() => updateAudio({ useWebAudioFX: true, normalization: !audio.normalization })}
            className="w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer"
            style={{ background: audio.normalization ? 'var(--accent)' : 'var(--bg-hover)' }}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                audio.normalization ? 'translate-x-5 rtl:-translate-x-5' : ''
              }`}
            />
          </button>
        </div>

        {/* Output device selector where supported */}
        {devices.length > 0 && (
          <div className="p-3.5 rounded-2xl surface-card space-y-2">
            <span className="text-xs font-semibold text-[var(--text)]">Audio Output Device</span>
            <select
              value={audio.outputDeviceId}
              onChange={(e) => updateAudio({ outputDeviceId: e.target.value })}
              className="w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] text-xs text-[var(--text)] focus:outline-none"
            >
              <option value="default">System Default Output</option>
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Audio Output ${d.deviceId.slice(0, 6)}`}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="p-3 rounded-2xl bg-[var(--bg-subtle)] flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
          <Info className="w-3.5 h-3.5 text-accent mt-0.5 shrink-0" />
          <span>
            Volume and audio output routing use native browser APIs. 10-band EQ, Bass Boost, Stereo Virtualizer, L/R Balance and Dynamic Normalization are processed in real time via Web Audio API.
          </span>
        </div>
      </div>
    </div>
  );
};
