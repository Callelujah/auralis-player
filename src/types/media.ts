export type ThemeMode = 'dark' | 'light' | 'auto' | 'amoled';

export type ThemePresetId =
  | 'amethyst-eclipse'
  | 'cyberpunk-synth'
  | 'solar-ember'
  | 'quantum-emerald'
  | 'starlight-sapphire'
  | 'carbon-titanium'
  | 'dark-vinyl-retro'
  | 'classic-pure-white'
  | 'neon-pulse'
  | 'neon-wave'
  | 'rose-porcelain'
  | 'frosted-glass'
  | 'obsidian-gold'
  | 'aurora-mesh'
  | 'nordic-paper'
  | 'cyber-sunset';

export type VisualizerStyle =
  | 'sine-neon'
  | 'spectrum-bars'
  | 'oscilloscope'
  | 'micro-bars'
  | 'radial-ring'
  | 'pulse-wave'
  | 'rainbow-bars'
  | 'pastel-line';

export interface ThemePresetMeta {
  id: ThemePresetId;
  name: string;
  desc: string;
  isLight: boolean;
  bgHex: string;
  cardHex: string;
  accentHex: string;
  accent2Hex: string;
  accent3Hex: string;
  playerStyle?: PlayerStyle;
  visualizer?: VisualizerStyle;
  artRadius?: string;
  featured?: boolean;
  previewImg?: string;
}

export type BackgroundStyle = 'solid' | 'gradient' | 'blur' | 'aurora';

export type PlayerStyle =
  | 'amethyst-eclipse'
  | 'cyberpunk-synth'
  | 'solar-ember'
  | 'quantum-emerald'
  | 'starlight-sapphire'
  | 'carbon-titanium'
  | 'dark-vinyl-retro'
  | 'classic-pure-white'
  | 'xiaomi'
  | 'neon-vinyl'
  | 'blush-minimal'
  | 'minimalist'
  | 'large-art'
  | 'gradient'
  | 'vinyl'
  | 'amoled';

export type ArtworkShape = 'rounded' | 'square' | 'circle' | 'elevated';

export type AnimationIntensity = 'full' | 'subtle' | 'off';

export type NavLayout = 'pill' | 'docked' | 'compact';

export type FontSizeOption = 'sm' | 'md' | 'lg' | 'xl';

export type AppLanguage = 'en' | 'ar';

export type RepeatMode = 'off' | 'all' | 'one';

export type NavTab = 'home' | 'music' | 'videos' | 'playlists' | 'settings';

export type PlaybackEngineType =
  | 'native-html5'
  | 'webaudio-fx'
  | 'webaudio-decode'
  | 'unsupported';

export interface MediaTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  year?: string;
  trackNumber?: number;
  duration: number; // seconds
  fileName: string;
  folderPath: string;
  extension: string;
  mimeType: string;
  fileSize: number;
  dateAdded: number;
  lastPlayed?: number;
  playCount: number;
  favorite: boolean;
  artwork?: string; // compressed dataURL or objectURL
  dominantColors?: [string, string, string];
  lyrics?: string;
  fingerprint: string; // duplicate detection hash
  sourceType: 'handle' | 'blob' | 'session' | 'native';
  hasOfflineCopy: boolean;
  isDuplicateOf?: string;
  playbackSupport: 'full' | 'partial' | 'fallback' | 'unsupported';
  nativeUrl?: string;
  nativeContentUri?: string;
  nativeDataPath?: string;
  nativeMediaId?: string;
  albumId?: string;
}

export interface VideoItem {
  id: string;
  title: string;
  fileName: string;
  folderPath: string;
  extension: string;
  mimeType: string;
  fileSize: number;
  duration: number;
  width?: number;
  height?: number;
  dateAdded: number;
  lastWatched?: number;
  watchCount: number;
  resumePosition: number; // seconds
  favorite: boolean;
  hidden: boolean;
  thumbnail?: string;
  fingerprint: string;
  sourceType: 'handle' | 'blob' | 'session' | 'native';
  hasOfflineCopy: boolean;
  playbackSupport: 'full' | 'partial' | 'unsupported';
  nativeUrl?: string;
  nativeContentUri?: string;
  nativeDataPath?: string;
  nativeMediaId?: string;
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  trackIds: string[];
  videoIds?: string[];
  createdAt: number;
  updatedAt: number;
  isSmart?: boolean;
  smartRule?: SmartPlaylistRule;
  coverArtwork?: string;
}

export type SmartPlaylistRule =
  | 'favorites'
  | 'most-played'
  | 'recently-added'
  | 'recently-played'
  | 'opus-lossless'
  | 'unplayed';

export interface EqualizerPreset {
  id: string;
  name: string;
  bands: number[]; // 10 bands in dB (-12 to +12)
  bassBoost: number; // 0 to 12 dB
  virtualizer: number; // 0 to 100
}

export interface AudioSettings {
  useWebAudioFX: boolean;
  eqEnabled: boolean;
  eqBands: number[]; // 10 bands: 31, 62, 125, 250, 500, 1k, 2k, 4k, 8k, 16k
  presetId: string;
  bassBoost: number; // 0 to 12 dB
  virtualizer: number; // 0 to 100 %
  balance: number; // -1 (L) to +1 (R)
  normalization: boolean; // DynamicsCompressorNode approximation of ReplayGain
  volume: number; // 0 to 1
  preampDb: number; // -6 to +6
  fadeOnPause: boolean;
  resumeOnLoad: boolean;
  gaplessHint: boolean;
  outputDeviceId: string;
  showVisualizer: boolean;
}

export interface VideoSettings {
  defaultSpeed: number;
  autoResume: boolean;
  showHidden: boolean;
  gestureControls: boolean;
  autoLandscape: boolean;
  doubleTapSeconds: number;
  subtitleFontSize: 'sm' | 'md' | 'lg';
}

export interface AppearanceSettings {
  theme: ThemeMode;
  themePreset: ThemePresetId;
  accentColor: string;
  dynamicArtworkColors: boolean;
  backgroundStyle: BackgroundStyle;
  playerStyle: PlayerStyle;
  artworkShape: ArtworkShape;
  animationIntensity: AnimationIntensity;
  navLayout: NavLayout;
  fontSize: FontSizeOption;
}

export interface LyricsSettings {
  autoFetchLRCLIB: boolean;
  translationEnabled: boolean;
  translationTarget: 'ar' | 'en' | 'fr' | 'es' | 'off';
  lineSize: 'sm' | 'md' | 'lg';
}

export interface OnlineSettings {
  allowOnlineMetadata: boolean;
  defaultStreamQuality: 'auto' | 'high' | 'low';
  saveStreamsToLibrary: boolean;
  lastStreamUrl: string;
}

export interface AppSettings {
  appearance: AppearanceSettings;
  audio: AudioSettings;
  video: VideoSettings;
  lyrics: LyricsSettings;
  online: OnlineSettings;
  language: AppLanguage;
  cacheOfflineCopies: boolean;
}

export interface SubtitleCue {
  id: number;
  start: number;
  end: number;
  text: string;
}

export interface PersistedPlaybackState {
  currentTrackId: string | null;
  queueIds: string[];
  currentTime: number;
  shuffle: boolean;
  repeat: RepeatMode;
  playbackRate: number;
  updatedAt: number;
}

export interface AudioFormatInfo {
  ext: string;
  label: string;
  mimeTypes: string[];
  support: 'full' | 'partial' | 'fallback' | 'unsupported';
  note: string;
}

export interface VideoFormatInfo {
  ext: string;
  label: string;
  mimeTypes: string[];
  support: 'full' | 'partial' | 'unsupported';
  note: string;
}

export interface ImportSummary {
  addedTracks: number;
  addedVideos: number;
  duplicates: number;
  skipped: number;
  errors: string[];
}
