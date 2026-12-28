import type { AppSettings, EqualizerPreset, PlayerStyle, Playlist, ThemePresetMeta } from '../types/media';

export const APP_VERSION = '2.2.0';
export const DEVELOPER_NAME = 'Mohannad Gamal';

export const THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: 'neon-pulse',
    name: 'Neon Pulse',
    desc: 'Deep midnight canvas with pink-to-blue neon glow',
    isLight: false,
    bgHex: '#090B12',
    cardHex: '#121626',
    accentHex: '#FF3A98',
    accent2Hex: '#2298FF',
    accent3Hex: '#A855F7',
  },
  {
    id: 'frosted-glass',
    name: 'Frosted Glass',
    desc: 'Translucent slate & ice surfaces with crisp blur',
    isLight: false,
    bgHex: '#0F172A',
    cardHex: 'rgba(30, 41, 59, 0.72)',
    accentHex: '#38BDF8',
    accent2Hex: '#818CF8',
    accent3Hex: '#E2E8F0',
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    desc: 'Pitch charcoal luxury with warm champagne accents',
    isLight: false,
    bgHex: '#0B0A08',
    cardHex: '#17140F',
    accentHex: '#E5B567',
    accent2Hex: '#F59E0B',
    accent3Hex: '#A16207',
  },
  {
    id: 'aurora-mesh',
    name: 'Aurora Mesh',
    desc: 'Moody indigo-emerald ambient mesh & fluid pills',
    isLight: false,
    bgHex: '#071117',
    cardHex: '#0F1F28',
    accentHex: '#10B981',
    accent2Hex: '#8B5CF6',
    accent3Hex: '#06B6D4',
  },
  {
    id: 'nordic-paper',
    name: 'Nordic Paper',
    desc: 'Warm off-white editorial light theme with indigo ink',
    isLight: true,
    bgHex: '#F7F4EE',
    cardHex: '#FFFFFF',
    accentHex: '#4F46E5',
    accent2Hex: '#0F172A',
    accent3Hex: '#64748B',
  },
  {
    id: 'cyber-sunset',
    name: 'Cyber Sunset',
    desc: 'Deep dusk plum graphite with coral-violet-amber',
    isLight: false,
    bgHex: '#140B1A',
    cardHex: '#21122C',
    accentHex: '#FF6B6B',
    accent2Hex: '#A855F7',
    accent3Hex: '#F59E0B',
  },
];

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
  { id: 'neon-pink', name: 'Neon Pink', hex: '#FF3A98' },
  { id: 'electric-blue', name: 'Electric Blue', hex: '#2298FF' },
  { id: 'coral', name: 'Sunset Coral', hex: '#FF6A3D' },
  { id: 'gold', name: 'Champagne Gold', hex: '#E5B567' },
  { id: 'iris', name: 'Iris Violet', hex: '#8B5CF6' },
  { id: 'emerald', name: 'Emerald', hex: '#10B981' },
  { id: 'rose', name: 'Velvet Rose', hex: '#F43F5E' },
  { id: 'indigo', name: 'Electric Indigo', hex: '#4F46E5' },
];

export const PLAYER_STYLES: { id: PlayerStyle; name: string; desc: string }[] = [
  { id: 'xiaomi', name: 'Aura Signature', desc: 'Xiaomi-inspired frosted glow & refined pill controls' },
  { id: 'minimalist', name: 'Minimalist', desc: 'Clean editorial layout with crisp negative space' },
  { id: 'large-art', name: 'Large Artwork', desc: 'Edge-to-edge album cover & floating thumb deck' },
  { id: 'gradient', name: 'Modern Gradient', desc: 'Rich dynamic mesh aura extracted from artwork' },
  { id: 'vinyl', name: 'Vinyl Record', desc: 'Rotating grooved vinyl disc & animated tonearm' },
  { id: 'amoled', name: 'AMOLED Black', desc: 'Pure #000000 OLED canvas with luminous thin lines' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  appearance: {
    theme: 'dark',
    themePreset: 'neon-pulse',
    accentColor: '#FF3A98',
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
  lyrics: {
    autoFetchLRCLIB: false,
    translationEnabled: false,
    translationTarget: 'ar',
    lineSize: 'md',
  },
  online: {
    allowOnlineMetadata: false,
    defaultStreamQuality: 'auto',
    saveStreamsToLibrary: false,
    lastStreamUrl: '',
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
