import type { AudioSettings, MediaTrack, PlaybackEngineType } from '../types/media';
import { EQ_FREQUENCIES } from './defaults';

export interface AudioEngineCallbacks {
  onTimeUpdate: (time: number) => void;
  onDurationChange: (duration: number) => void;
  onEnded: () => void;
  onPlayStateChange: (playing: boolean) => void;
  onEngineChange: (engine: PlaybackEngineType) => void;
  onError: (message: string) => void;
  onMediaAction?: (action: 'play' | 'pause' | 'prev' | 'next' | 'seekto' | 'seekbackward' | 'seekforward', seekTime?: number) => void;
}

class AuraAudioEngine {
  private audio: HTMLAudioElement;
  private ctx: AudioContext | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private preampGain: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private bassFilter: BiquadFilterNode | null = null;
  private virtualizerDry: GainNode | null = null;
  private virtualizerWet: GainNode | null = null;
  private panner: StereoPannerNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private fxConnected = false;

  // Fallback Web Audio decode playback (for OPUS/OGG/etc. when HTML5 <audio> fails)
  private usingDecodeFallback = false;
  private decodedBuffer: AudioBuffer | null = null;
  private bufferSource: AudioBufferSourceNode | null = null;
  private fallbackStartCtxTime = 0;
  private fallbackOffset = 0;
  private fallbackPlaying = false;
  private fallbackRate = 1;
  private fallbackTimer: number | null = null;
  private fallbackOutputNode: GainNode | null = null;

  private objectUrl: string | null = null;
  private currentSettings: AudioSettings | null = null;
  private currentTrack: MediaTrack | null = null;
  private engineType: PlaybackEngineType = 'native-html5';
  private callbacks: AudioEngineCallbacks | null = null;

  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.audio.crossOrigin = 'anonymous';
    this.bindAudioEvents();
  }

  public init(callbacks: AudioEngineCallbacks) {
    this.callbacks = callbacks;
    this.setupMediaSessionHandlers();
  }

  private bindAudioEvents() {
    this.audio.addEventListener('timeupdate', () => {
      if (!this.usingDecodeFallback) {
        this.callbacks?.onTimeUpdate(this.audio.currentTime || 0);
        this.updatePositionState();
      }
    });
    this.audio.addEventListener('loadedmetadata', () => {
      if (!this.usingDecodeFallback && Number.isFinite(this.audio.duration)) {
        this.callbacks?.onDurationChange(this.audio.duration);
        this.updatePositionState();
      }
    });
    this.audio.addEventListener('durationchange', () => {
      if (!this.usingDecodeFallback && Number.isFinite(this.audio.duration) && this.audio.duration > 0) {
        this.callbacks?.onDurationChange(this.audio.duration);
      }
    });
    this.audio.addEventListener('play', () => {
      if (!this.usingDecodeFallback) {
        this.callbacks?.onPlayStateChange(true);
        this.updatePlaybackState('playing');
      }
    });
    this.audio.addEventListener('pause', () => {
      if (!this.usingDecodeFallback) {
        this.callbacks?.onPlayStateChange(false);
        this.updatePlaybackState('paused');
      }
    });
    this.audio.addEventListener('ended', () => {
      if (!this.usingDecodeFallback) {
        this.callbacks?.onEnded();
      }
    });
  }

  private ensureAudioContext(): AudioContext {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildFXGraph(ctx: AudioContext) {
    if (this.eqFilters.length > 0) return;

    this.preampGain = ctx.createGain();
    this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
      const f = ctx.createBiquadFilter();
      f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = freq;
      f.Q.value = idx === 0 || idx === EQ_FREQUENCIES.length - 1 ? 0.7 : 1.4;
      f.gain.value = 0;
      return f;
    });

    this.bassFilter = ctx.createBiquadFilter();
    this.bassFilter.type = 'lowshelf';
    this.bassFilter.frequency.value = 95;
    this.bassFilter.gain.value = 0;

    // Subtle stereo virtualizer using short Haas delay crossfeed
    const splitter = ctx.createChannelSplitter(2);
    const wetMerger = ctx.createChannelMerger(2);
    const delayL = ctx.createDelay(0.05);
    const delayR = ctx.createDelay(0.05);
    delayL.delayTime.value = 0.011;
    delayR.delayTime.value = 0.017;
    this.virtualizerDry = ctx.createGain();
    this.virtualizerWet = ctx.createGain();
    this.virtualizerDry.gain.value = 1;
    this.virtualizerWet.gain.value = 0;

    this.panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -18;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 3;
    this.compressor.attack.value = 0.01;
    this.compressor.release.value = 0.25;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.82;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 1;

    // Wire chain: preamp -> eq[0..9] -> bass -> dry/wet virtualizer -> panner -> compressor -> analyser -> master -> destination
    let node: AudioNode = this.preampGain;
    for (const f of this.eqFilters) {
      node.connect(f);
      node = f;
    }
    node.connect(this.bassFilter);

    const afterVirt = ctx.createGain();
    // Dry path
    this.bassFilter.connect(this.virtualizerDry);
    this.virtualizerDry.connect(afterVirt);

    // Wet Haas cross-feed path (R delayed into L, L delayed into R)
    this.bassFilter.connect(splitter);
    splitter.connect(delayL, 1);
    splitter.connect(delayR, 0);
    delayL.connect(wetMerger, 0, 0);
    delayR.connect(wetMerger, 0, 1);
    wetMerger.connect(this.virtualizerWet);
    this.virtualizerWet.connect(afterVirt);

    let tail: AudioNode = afterVirt;
    if (this.panner) {
      tail.connect(this.panner);
      tail = this.panner;
    }
    tail.connect(this.compressor);
    this.compressor.connect(this.analyser);
    this.analyser.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);
  }

  private connectMediaElementFX() {
    if (this.fxConnected) return;
    const ctx = this.ensureAudioContext();
    this.buildFXGraph(ctx);
    if (!this.mediaSource) {
      this.mediaSource = ctx.createMediaElementSource(this.audio);
    }
    if (this.preampGain) {
      this.mediaSource.connect(this.preampGain);
      this.fxConnected = true;
    }
  }

  public applySettings(settings: AudioSettings) {
    this.currentSettings = settings;
    this.audio.volume = Math.max(0, Math.min(1, settings.volume));

    if (settings.useWebAudioFX && !this.fxConnected && !this.usingDecodeFallback) {
      try {
        this.connectMediaElementFX();
      } catch {
        // Ignore if element cannot connect
      }
    }

    if (this.ctx && this.fxConnected) {
      this.updateFXParams(settings);
    } else if (this.ctx && this.usingDecodeFallback) {
      this.updateFXParams(settings);
    }

    this.setEngineType(
      this.usingDecodeFallback
        ? 'webaudio-decode'
        : settings.useWebAudioFX && this.fxConnected
          ? 'webaudio-fx'
          : 'native-html5'
    );

    if (settings.outputDeviceId && settings.outputDeviceId !== 'default') {
      this.setOutputDevice(settings.outputDeviceId);
    }
  }

  private updateFXParams(settings: AudioSettings) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const fxActive = settings.useWebAudioFX;

    if (this.preampGain) {
      const linear = fxActive ? Math.pow(10, settings.preampDb / 20) : 1;
      this.preampGain.gain.setTargetAtTime(linear, now, 0.03);
    }

    this.eqFilters.forEach((filter, idx) => {
      const gain = fxActive && settings.eqEnabled ? (settings.eqBands[idx] || 0) : 0;
      filter.gain.setTargetAtTime(gain, now, 0.03);
    });

    if (this.bassFilter) {
      this.bassFilter.gain.setTargetAtTime(fxActive ? settings.bassBoost : 0, now, 0.03);
    }

    if (this.virtualizerWet && this.virtualizerDry) {
      const wet = fxActive ? (settings.virtualizer / 100) * 0.42 : 0;
      this.virtualizerWet.gain.setTargetAtTime(wet, now, 0.04);
      this.virtualizerDry.gain.setTargetAtTime(1 - wet * 0.2, now, 0.04);
    }

    if (this.panner) {
      this.panner.pan.setTargetAtTime(fxActive ? settings.balance : 0, now, 0.03);
    }

    if (this.compressor) {
      const normOn = fxActive && settings.normalization;
      this.compressor.threshold.setTargetAtTime(normOn ? -24 : 0, now, 0.05);
      this.compressor.ratio.setTargetAtTime(normOn ? 4 : 1, now, 0.05);
    }

    if (this.masterGain) {
      const vol = this.usingDecodeFallback ? settings.volume : 1;
      this.masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, vol)), now, 0.02);
    }
  }

  private setEngineType(type: PlaybackEngineType) {
    if (this.engineType !== type) {
      this.engineType = type;
      this.callbacks?.onEngineChange(type);
    }
  }

  public getEngineType(): PlaybackEngineType {
    return this.engineType;
  }

  public getAnalyserData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || (!this.fxConnected && !this.usingDecodeFallback)) return false;
    this.analyser.getByteFrequencyData(target);
    // Verify genuine non-zero audio energy so UI never animates on silence/unconnected streams
    let energy = 0;
    for (let i = 0; i < target.length; i++) {
      energy += target[i];
      if (energy > 8) return true;
    }
    return false;
  }

  public getTimeDomainData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || (!this.fxConnected && !this.usingDecodeFallback)) return false;
    this.analyser.getByteTimeDomainData(target);
    for (let i = 0; i < target.length; i++) {
      if (Math.abs(target[i] - 128) > 2) return true;
    }
    return false;
  }

  public async setOutputDevice(deviceId: string): Promise<boolean> {
    const el = this.audio as HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> };
    if (typeof el.setSinkId === 'function') {
      try {
        await el.setSinkId(deviceId);
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }

  private stopFallbackSource() {
    if (this.bufferSource) {
      try {
        this.bufferSource.onended = null;
        this.bufferSource.stop();
        this.bufferSource.disconnect();
      } catch {
        // already stopped
      }
      this.bufferSource = null;
    }
    if (this.fallbackTimer !== null) {
      window.clearInterval(this.fallbackTimer);
      this.fallbackTimer = null;
    }
    this.fallbackPlaying = false;
  }

  public async loadAndPlayUrl(track: MediaTrack, url: string, startTime = 0, autoPlay = true): Promise<boolean> {
    this.stopFallbackSource();
    this.usingDecodeFallback = false;
    this.decodedBuffer = null;
    this.currentTrack = track;

    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }

    this.audio.src = url;
    this.audio.playbackRate = this.fallbackRate;
    if (this.currentSettings) {
      this.audio.volume = Math.max(0, Math.min(1, this.currentSettings.volume));
    }

    this.updateMediaSessionMetadata(track);

    if (this.currentSettings?.useWebAudioFX && !this.fxConnected) {
      try {
        this.connectMediaElementFX();
        this.updateFXParams(this.currentSettings);
      } catch {
        // continue native
      }
    }

    this.setEngineType(this.fxConnected && this.currentSettings?.useWebAudioFX ? 'webaudio-fx' : 'native-html5');

    if (startTime > 0) {
      this.audio.addEventListener(
        'loadedmetadata',
        () => {
          if (Number.isFinite(this.audio.duration) && startTime < this.audio.duration - 1) {
            this.audio.currentTime = startTime;
          }
        },
        { once: true }
      );
    }

    if (!autoPlay) return true;

    try {
      await this.audio.play();
      return true;
    } catch {
      try {
        const resp = await fetch(url);
        const blob = await resp.blob();
        return await this.tryWebAudioDecodeFallback(track, blob, startTime);
      } catch {
        this.setEngineType('unsupported');
        this.callbacks?.onPlayStateChange(false);
        this.callbacks?.onError(
          `Cannot decode .${track.extension.toUpperCase()} (${track.title}) on this Android WebView.`
        );
        return false;
      }
    }
  }

  public async loadAndPlay(track: MediaTrack, file: Blob | File, startTime = 0, autoPlay = true): Promise<boolean> {
    this.stopFallbackSource();
    this.usingDecodeFallback = false;
    this.decodedBuffer = null;
    this.currentTrack = track;

    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }

    const url = URL.createObjectURL(file);
    this.objectUrl = url;
    this.audio.src = url;
    this.audio.playbackRate = this.fallbackRate;
    if (this.currentSettings) {
      this.audio.volume = Math.max(0, Math.min(1, this.currentSettings.volume));
    }

    this.updateMediaSessionMetadata(track);

    if (this.currentSettings?.useWebAudioFX && !this.fxConnected) {
      try {
        this.connectMediaElementFX();
        this.updateFXParams(this.currentSettings);
      } catch {
        // continue native
      }
    }

    this.setEngineType(this.fxConnected && this.currentSettings?.useWebAudioFX ? 'webaudio-fx' : 'native-html5');

    if (startTime > 0) {
      this.audio.addEventListener(
        'loadedmetadata',
        () => {
          if (Number.isFinite(this.audio.duration) && startTime < this.audio.duration - 1) {
            this.audio.currentTime = startTime;
          }
        },
        { once: true }
      );
    }

    if (!autoPlay) return true;

    try {
      await this.audio.play();
      return true;
    } catch {
      // Attempt Web Audio API decode fallback (especially helpful for OPUS/OGG containers)
      return await this.tryWebAudioDecodeFallback(track, file, startTime);
    }
  }

  private async tryWebAudioDecodeFallback(track: MediaTrack, file: Blob | File, startTime = 0): Promise<boolean> {
    try {
      const ctx = this.ensureAudioContext();
      this.buildFXGraph(ctx);
      const buf = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(buf);
      this.decodedBuffer = decoded;
      this.usingDecodeFallback = true;
      this.fallbackOffset = Math.min(startTime, Math.max(0, decoded.duration - 0.1));
      this.callbacks?.onDurationChange(decoded.duration);
      this.setEngineType('webaudio-decode');
      if (this.currentSettings) this.updateFXParams(this.currentSettings);
      this.startFallbackBuffer();
      return true;
    } catch {
      this.setEngineType('unsupported');
      this.callbacks?.onPlayStateChange(false);
      this.callbacks?.onError(
        `This browser cannot natively decode .${track.extension.toUpperCase()} (${track.title}). Try Chrome/Edge Android for OPUS/FLAC, or convert WMA/APE/AMR/MIDI to MP3 or OPUS.`
      );
      return false;
    }
  }

  private startFallbackBuffer() {
    if (!this.decodedBuffer) return;
    const ctx = this.ensureAudioContext();
    this.stopFallbackSource();

    const src = ctx.createBufferSource();
    src.buffer = this.decodedBuffer;
    src.playbackRate.value = this.fallbackRate;

    if (this.preampGain) {
      src.connect(this.preampGain);
    } else {
      if (!this.fallbackOutputNode) this.fallbackOutputNode = ctx.createGain();
      src.connect(this.fallbackOutputNode);
      this.fallbackOutputNode.connect(ctx.destination);
    }

    this.fallbackStartCtxTime = ctx.currentTime;
    src.start(0, this.fallbackOffset);
    this.fallbackPlaying = true;
    this.bufferSource = src;
    this.callbacks?.onPlayStateChange(true);
    this.updatePlaybackState('playing');

    src.onended = () => {
      if (this.fallbackPlaying) {
        this.fallbackPlaying = false;
        this.fallbackOffset = 0;
        this.callbacks?.onEnded();
      }
    };

    this.fallbackTimer = window.setInterval(() => {
      if (this.fallbackPlaying && this.ctx) {
        const elapsed = (this.ctx.currentTime - this.fallbackStartCtxTime) * this.fallbackRate;
        const pos = Math.min(this.decodedBuffer?.duration || 0, this.fallbackOffset + elapsed);
        this.callbacks?.onTimeUpdate(pos);
        this.updatePositionState();
      }
    }, 250);
  }

  public async play(): Promise<void> {
    if (this.usingDecodeFallback) {
      if (!this.fallbackPlaying && this.decodedBuffer) {
        this.startFallbackBuffer();
      }
      return;
    }
    if (this.ctx?.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    await this.audio.play().catch((err) => {
      this.callbacks?.onError(`Playback could not start: ${err?.message || 'user gesture required'}`);
    });
  }

  public pause(): void {
    if (this.usingDecodeFallback) {
      if (this.fallbackPlaying && this.ctx) {
        const elapsed = (this.ctx.currentTime - this.fallbackStartCtxTime) * this.fallbackRate;
        this.fallbackOffset += elapsed;
      }
      this.stopFallbackSource();
      this.callbacks?.onPlayStateChange(false);
      this.updatePlaybackState('paused');
      return;
    }
    this.audio.pause();
  }

  public seek(time: number): void {
    const safe = Math.max(0, time);
    if (this.usingDecodeFallback && this.decodedBuffer) {
      this.fallbackOffset = Math.min(safe, Math.max(0, this.decodedBuffer.duration - 0.1));
      if (this.fallbackPlaying) {
        this.startFallbackBuffer();
      } else {
        this.callbacks?.onTimeUpdate(this.fallbackOffset);
      }
      return;
    }
    if (Number.isFinite(this.audio.duration)) {
      this.audio.currentTime = Math.min(safe, Math.max(0, this.audio.duration - 0.1));
    }
  }

  public setPlaybackRate(rate: number): void {
    this.fallbackRate = rate;
    this.audio.playbackRate = rate;
    if (this.bufferSource) {
      if (this.fallbackPlaying && this.ctx) {
        const elapsed = (this.ctx.currentTime - this.fallbackStartCtxTime) * this.fallbackRate;
        this.fallbackOffset += elapsed;
        this.fallbackStartCtxTime = this.ctx.currentTime;
      }
      this.bufferSource.playbackRate.value = rate;
    }
    this.updatePositionState();
  }

  public setVolume(vol: number): void {
    const v = Math.max(0, Math.min(1, vol));
    this.audio.volume = v;
    if (this.masterGain && this.usingDecodeFallback && this.ctx) {
      this.masterGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
    }
  }

  public getCurrentTime(): number {
    if (this.usingDecodeFallback && this.ctx) {
      if (!this.fallbackPlaying) return this.fallbackOffset;
      return this.fallbackOffset + (this.ctx.currentTime - this.fallbackStartCtxTime) * this.fallbackRate;
    }
    return this.audio.currentTime || 0;
  }

  public getDuration(): number {
    if (this.usingDecodeFallback) return this.decodedBuffer?.duration || 0;
    return Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
  }

  public stopAndClear(): void {
    this.stopFallbackSource();
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    this.currentTrack = null;
    this.updatePlaybackState('none');
  }

  private setupMediaSessionHandlers() {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const safe = (action: MediaSessionAction, handler: MediaSessionActionHandler) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // unsupported action on this browser
      }
    };
    safe('play', () => this.callbacks?.onMediaAction?.('play'));
    safe('pause', () => this.callbacks?.onMediaAction?.('pause'));
    safe('previoustrack', () => this.callbacks?.onMediaAction?.('prev'));
    safe('nexttrack', () => this.callbacks?.onMediaAction?.('next'));
    safe('seekbackward', () => this.callbacks?.onMediaAction?.('seekbackward'));
    safe('seekforward', () => this.callbacks?.onMediaAction?.('seekforward'));
    safe('seekto', (details) => {
      if (details.seekTime !== undefined) {
        this.callbacks?.onMediaAction?.('seekto', details.seekTime);
      }
    });
  }

  private updateMediaSessionMetadata(track: MediaTrack) {
    if (!('mediaSession' in navigator)) return;
    try {
      const artwork: MediaImage[] = track.artwork
        ? [{ src: track.artwork, sizes: '480x480', type: 'image/jpeg' }]
        : [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }];
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork,
      });
    } catch {
      // ignore
    }
  }

  private updatePlaybackState(state: MediaSessionPlaybackState) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // ignore
    }
  }

  private updatePositionState() {
    if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) return;
    const dur = this.getDuration();
    if (!Number.isFinite(dur) || dur <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: dur,
        playbackRate: this.fallbackRate,
        position: Math.min(dur, Math.max(0, this.getCurrentTime())),
      });
    } catch {
      // ignore
    }
  }
}

export const audioEngine = new AuraAudioEngine();
