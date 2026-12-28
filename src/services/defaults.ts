import type { AppSettings, EqualizerPreset, PlayerStyle, Playlist } from '../types/media';

export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;

export const EQ_FREQ_LABELS = ['31', '62', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'] as const;

export const EQ_PRESETS: EqualizerPreset[] = [
  { id: 'flat', name: 'Flat', bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], bassBoost: 0, virtualizer: 0 },
  { id: 'rock', name: 'Rock', bands: [4, 3.5, 2, 0.5, -1, -0.5, 1.5, 3, 4, 4.5], bassBoost: 3, virtualizer: 20 },
  { id: 'pop', name: 'Pop', bands: [-1, 1, 3, 4, 3.5, 1, -0.5, 1, 2.5, 3], bassBoost: 2, virtualizer: 15 },
  { id: 'jazz', name: 'Jazz', bands: [3, 2, 1, 2, -1, -1, 0, 1.5, 2.5, 3.5], bassBoost: 1, virtualizer: 25 },
  { id: 'classical', name: 'Classical', bands: [3.5, 2.5, 1.5, 0.5, -0.5, -0.5, 0, 2, 3, 4], bassBoost: 0, virtualizer: 30 },
  { id: 'electronic', name: 'Electronic', bands: [5, 4.5, 2, 0, -1.5, 1.5, 0.5, 2.5, 4.5, 5], bassBoost: 5, virtualizer: 35 },
  { id: 'hiphop', name: 'Hip-Hop', bands: [5.5, 5, 2.5, 0.5, -1, -1, 1, 0.5, 2, 3], bassBoost: 6, virtualizer: 15 },
  { id: 'custom', name: 'Custom', bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], bassBoost: 0, virtualizer: 0 },
];

export const ACCENT_PRESETS = [
  { id: 'coral', name: 'Sunset Coral', hex: '#FF6A3D' },
  { id: 'ocean', name: 'Ocean Cyan', hex: '#0EA5E9' },
  { id: 'iris', name: 'Iris Violet', hex: '#8B5CF6' },
  { id: 'emerald', name: 'Emerald', hex: '#10B981' },
  { id: 'rose', name: 'Velvet Rose', hex: '#F43F5E' },
  { id: 'amber', name: 'Warm Amber', hex: '#F59E0B' },
  { id: 'indigo', name: 'Electric Indigo', hex: '#6366F1' },
  { id: 'teal', name: 'Arctic Teal', hex: '#14B8A6' },
];

export const PLAYER_STYLES: { id: PlayerStyle; name: string; desc: string }[] = [
  { id: 'xiaomi', name: 'Auralis Signature', desc: 'Xiaomi-inspired frosted glow & refined pill controls' },
  { id: 'minimalist', name: 'Minimalist', desc: 'Clean editorial layout with crisp negative space' },
  { id: 'large-art', name: 'Large Artwork', desc: 'Edge-to-edge album cover & floating thumb deck' },
  { id: 'gradient', name: 'Modern Gradient', desc: 'Rich dynamic mesh aura extracted from artwork' },
  { id: 'vinyl', name: 'Vinyl Record', desc: 'Rotating grooved vinyl disc & animated tonearm' },
  { id: 'amoled', name: 'AMOLED Black', desc: 'Pure #000000 OLED canvas with luminous thin lines' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  appearance: {
    theme: 'dark',
    accentColor: '#FF6A3D',
    dynamicArtworkColors: true,
    backgroundStyle: 'gradient',
    playerStyle: 'xiaomi',
    artworkShape: 'rounded',
    animationIntensity: 'full',
    navLayout: 'pill',
    fontSize: 'md',
  },
  audio: {
    useWebAudioFX: false,
    eqEnabled: true,
    eqBands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    presetId: 'flat',
    bassBoost: 0,
    virtualizer: 0,
    balance: 0,
    normalization: false,
    volume: 1,
    preampDb: 0,
    fadeOnPause: true,
    resumeOnLoad: true,
    gaplessHint: false,
    outputDeviceId: 'default',
    showVisualizer: true,
  },
  video: {
    defaultSpeed: 1,
    autoResume: true,
    showHidden: false,
    gestureControls: true,
    autoLandscape: true,
    doubleTapSeconds: 10,
    subtitleFontSize: 'md',
  },
  language: 'en',
  cacheOfflineCopies: true,
};

export const SMART_PLAYLISTS: Playlist[] = [
  { id: 'smart-favorites', name: 'Favorites', description: 'Tracks you loved', trackIds: [], createdAt: 0, updatedAt: 0, isSmart: true, smartRule: 'favorites' },
  { id: 'smart-most-played', name: 'Most Played', description: 'Your heavy rotation', trackIds: [], createdAt: 0, updatedAt: 0, isSmart: true, smartRule: 'most-played' },
  { id: 'smart-recent-added', name: 'Recently Added', description: 'Newest imports in your library', trackIds: [], createdAt: 0, updatedAt: 0, isSmart: true, smartRule: 'recently-added' },
  { id: 'smart-recent-played', name: 'Recently Played', description: 'Jump back into what you heard', trackIds: [], createdAt: 0, updatedAt: 0, isSmart: true, smartRule: 'recently-played' },
  { id: 'smart-opus-lossless', name: 'OPUS & Lossless', description: 'OPUS, FLAC, WAV, ALAC & AIFF', trackIds: [], createdAt: 0, updatedAt: 0, isSmart: true, smartRule: 'opus-lossless' },
  { id: 'smart-unplayed', name: 'Fresh Finds', description: 'Imported tracks not played yet', trackIds: [], createdAt: 0, updatedAt: 0, isSmart: true, smartRule: 'unplayed' },
];
