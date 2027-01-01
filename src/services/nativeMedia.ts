import type { MediaTrack, VideoItem } from '../types/media';
import { detectAudioSupport, detectVideoSupport } from './formatSupport';
import { generateProceduralGradientPalette } from './metadataParser';

export interface NativePermissionResult {
  audio: 'granted' | 'prompt' | 'denied';
  video: 'granted' | 'prompt' | 'denied';
  granted: boolean;
  sdkInt?: number;
}

interface RawNativeTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  fileSize: number;
  fileName: string;
  folderPath: string;
  extension: string;
  mimeType: string;
  dateAdded: number;
  albumId?: string;
  dataPath?: string;
  contentUri?: string;
  url: string;
}

interface RawNativeVideo {
  id: string;
  title: string;
  fileName: string;
  folderPath: string;
  dataPath?: string;
  extension: string;
  mimeType: string;
  fileSize: number;
  duration: number;
  width?: number;
  height?: number;
  dateAdded: number;
  contentUri?: string;
  url: string;
}

export interface NativeDeleteResult {
  deleted: boolean;
  cancelled?: boolean;
  needsPermission?: boolean;
  error?: string;
}

interface AuraMediaBridge {
  checkAccess: () => Promise<NativePermissionResult>;
  requestAccess: () => Promise<NativePermissionResult>;
  scanMedia: () => Promise<{ tracks: RawNativeTrack[]; videos: RawNativeVideo[] }>;
  getThumbnail: (opts: {
    id: string;
    type: 'audio' | 'video';
    albumId?: string;
    albumName?: string;
    dataPath?: string;
    contentUri?: string;
  }) => Promise<{ dataUrl: string }>;
  deleteMedia: (opts: {
    id: string;
    type: 'audio' | 'video';
    contentUri?: string;
    dataPath?: string;
  }) => Promise<NativeDeleteResult>;
  openAppSettings: () => Promise<void>;
  minimizeApp: () => Promise<void>;
  syncPlaybackState: (opts: {
    id: string;
    title: string;
    artist: string;
    album: string;
    contentUri?: string;
    dataPath?: string;
    duration: number;
    position: number;
    isPlaying: boolean;
    favorite: boolean;
    playlistName?: string;
    artwork?: string;
  }) => Promise<void>;
  syncLibrary: (opts: { playlistsJson: string; tracksJson: string }) => Promise<void>;
  playNativeTrack: (opts: {
    id: string;
    title: string;
    artist: string;
    album: string;
    contentUri?: string;
    dataPath?: string;
    duration: number;
    favorite: boolean;
    artwork?: string;
    startPosition?: number;
    autoPlay?: boolean;
  }) => Promise<{ ok: boolean }>;
  pauseNative: () => Promise<void>;
  resumeNative: () => Promise<void>;
  seekNative: (opts: { position: number }) => Promise<void>;
  setNativeSpeed: (opts: { speed: number }) => Promise<void>;
  setNativeVolume: (opts: { volume: number }) => Promise<void>;
  getNativePlaybackState: () => Promise<{
    id: string;
    isPlaying: boolean;
    position: number;
    duration: number;
    favorite: boolean;
    serviceActive: boolean;
  }>;
}

declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
      Plugins?: {
        AuraMedia?: AuraMediaBridge;
      };
    };
    __auraHandleBack?: () => boolean;
    __auraNativeCommand?: (cmd: string, value?: number | string) => void;
  }
}

export function getNativeMediaPlugin(): AuraMediaBridge | null {
  if (typeof window === 'undefined') return null;
  return window.Capacitor?.Plugins?.AuraMedia ?? null;
}

export function isNativeAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'android') return true;
  return Boolean(cap?.Plugins?.AuraMedia);
}

export async function checkNativeAccess(): Promise<NativePermissionResult> {
  const plugin = getNativeMediaPlugin();
  if (!plugin) return { audio: 'denied', video: 'denied', granted: false };
  try {
    return await plugin.checkAccess();
  } catch {
    return { audio: 'denied', video: 'denied', granted: false };
  }
}

export async function requestNativeAccess(): Promise<NativePermissionResult> {
  const plugin = getNativeMediaPlugin();
  if (!plugin) return { audio: 'denied', video: 'denied', granted: false };
  try {
    return await plugin.requestAccess();
  } catch {
    return { audio: 'denied', video: 'denied', granted: false };
  }
}

export async function openNativeAppSettings(): Promise<void> {
  const plugin = getNativeMediaPlugin();
  if (!plugin) return;
  try {
    await plugin.openAppSettings();
  } catch {
    // ignore
  }
}

export async function scanNativeDeviceMedia(
  existingTracks: MediaTrack[],
  existingVideos: VideoItem[]
): Promise<{ tracks: MediaTrack[]; videos: VideoItem[] }> {
  const plugin = getNativeMediaPlugin();
  if (!plugin) return { tracks: existingTracks, videos: existingVideos };

  const res = await plugin.scanMedia();
  const trackMap = new Map(existingTracks.map((t) => [t.id, t]));
  const videoMap = new Map(existingVideos.map((v) => [v.id, v]));

  const tracks: MediaTrack[] = (res.tracks || []).map((raw) => {
    const id = `nat-trk-${raw.id}`;
    const prev = trackMap.get(id);
    const ext = (raw.extension || 'audio').toLowerCase();
    return {
      id,
      title: prev?.title || raw.title || raw.fileName,
      artist: prev?.artist || raw.artist || 'Unknown Artist',
      album: prev?.album || raw.album || 'Single / Unknown Album',
      genre: prev?.genre || 'Music',
      year: prev?.year,
      trackNumber: prev?.trackNumber,
      duration: raw.duration > 0 ? raw.duration : prev?.duration || 0,
      fileName: raw.fileName,
      folderPath: raw.folderPath || 'Device Media',
      extension: ext,
      mimeType: raw.mimeType || 'audio/*',
      fileSize: raw.fileSize || 0,
      dateAdded: raw.dateAdded || Date.now(),
      lastPlayed: prev?.lastPlayed,
      playCount: prev?.playCount || 0,
      favorite: prev?.favorite || false,
      artwork: prev?.artwork,
      dominantColors: prev?.dominantColors || generateProceduralGradientPalette(raw.title || raw.fileName),
      lyrics: prev?.lyrics,
      fingerprint: `nat-${raw.id}-${raw.fileSize}`,
      sourceType: 'native',
      hasOfflineCopy: true,
      playbackSupport: detectAudioSupport(ext),
      nativeUrl: raw.url,
      nativeContentUri: raw.contentUri,
      nativeDataPath: raw.dataPath,
      nativeMediaId: raw.id,
      albumId: raw.albumId,
    };
  });

  const videos: VideoItem[] = (res.videos || []).map((raw) => {
    const id = `nat-vid-${raw.id}`;
    const prev = videoMap.get(id);
    const ext = (raw.extension || 'video').toLowerCase();
    return {
      id,
      title: prev?.title || raw.title || raw.fileName,
      fileName: raw.fileName,
      folderPath: raw.folderPath || 'Device Videos',
      extension: ext,
      mimeType: raw.mimeType || 'video/*',
      fileSize: raw.fileSize || 0,
      duration: raw.duration > 0 ? raw.duration : prev?.duration || 0,
      width: raw.width || prev?.width,
      height: raw.height || prev?.height,
      dateAdded: raw.dateAdded || Date.now(),
      lastWatched: prev?.lastWatched,
      watchCount: prev?.watchCount || 0,
      resumePosition: prev?.resumePosition || 0,
      favorite: prev?.favorite || false,
      hidden: prev?.hidden || false,
      thumbnail: prev?.thumbnail,
      fingerprint: `nat-v-${raw.id}-${raw.fileSize}`,
      sourceType: 'native',
      hasOfflineCopy: true,
      playbackSupport: detectVideoSupport(ext),
      nativeUrl: raw.url,
      nativeContentUri: raw.contentUri,
      nativeDataPath: raw.dataPath,
      nativeMediaId: raw.id,
    };
  });

  // Sort newest first
  tracks.sort((a, b) => b.dateAdded - a.dateAdded);
  videos.sort((a, b) => b.dateAdded - a.dateAdded);

  return { tracks, videos };
}

// Thumbnail cache strictly keyed by exact mediaId (NEVER shared by albumId!)
const thumbCache = new Map<string, string>();
const thumbInFlight = new Map<string, Promise<string>>();

export function clearNativeThumbCache(): void {
  thumbCache.clear();
  thumbInFlight.clear();
}

export async function deleteNativeMediaFile(opts: {
  id: string;
  type: 'audio' | 'video';
  contentUri?: string;
  dataPath?: string;
}): Promise<NativeDeleteResult> {
  const plugin = getNativeMediaPlugin();
  if (!plugin) return { deleted: false, error: 'Native plugin unavailable' };
  try {
    return await plugin.deleteMedia(opts);
  } catch (e) {
    return { deleted: false, error: e instanceof Error ? e.message : 'Delete failed' };
  }
}

export async function fetchNativeThumbnail(
  mediaId: string,
  type: 'audio' | 'video',
  albumId?: string,
  contentUri?: string,
  albumName?: string,
  dataPath?: string
): Promise<string> {
  const key = `${type}:${mediaId}`;
  if (thumbCache.has(key)) return thumbCache.get(key)!;
  if (thumbInFlight.has(key)) return thumbInFlight.get(key)!;

  const plugin = getNativeMediaPlugin();
  if (!plugin) return '';

  const p = plugin
    .getThumbnail({ id: mediaId, type, albumId, albumName, dataPath, contentUri })
    .then((res) => {
      const url = res?.dataUrl || '';
      thumbCache.set(key, url);
      thumbInFlight.delete(key);
      return url;
    })
    .catch(() => {
      thumbInFlight.delete(key);
      return '';
    });

  thumbInFlight.set(key, p);
  return p;
}

// ==================================================
// LIFO Global Back-Button Manager (Android + Browser)
// ==================================================
type BackHandler = () => boolean;
const backStack: BackHandler[] = [];

export function registerBackHandler(handler: BackHandler): () => void {
  backStack.push(handler);
  return () => {
    const idx = backStack.lastIndexOf(handler);
    if (idx >= 0) backStack.splice(idx, 1);
  };
}

export function dispatchAuraBack(): boolean {
  for (let i = backStack.length - 1; i >= 0; i--) {
    try {
      if (backStack[i]()) return true;
    } catch {
      // ignore error in individual handler
    }
  }
  return false;
}

if (typeof window !== 'undefined') {
  window.__auraHandleBack = dispatchAuraBack;
}

export function syncNativePlayback(opts: {
  id: string;
  title: string;
  artist: string;
  album: string;
  contentUri?: string;
  dataPath?: string;
  duration: number;
  position: number;
  isPlaying: boolean;
  favorite: boolean;
  playlistName?: string;
  artwork?: string;
}): void {
  const plugin = getNativeMediaPlugin();
  if (!plugin || typeof plugin.syncPlaybackState !== 'function') return;
  plugin.syncPlaybackState(opts).catch(() => {});
}

export function syncNativeLibrary(
  playlists: { id: string; name: string; trackIds: string[] }[],
  tracks: MediaTrack[]
): void {
  const plugin = getNativeMediaPlugin();
  if (!plugin || typeof plugin.syncLibrary !== 'function') return;
  const tracksObj: Record<string, unknown> = {};
  for (const t of tracks) {
    tracksObj[t.id] = {
      title: t.title,
      artist: t.artist,
      album: t.album,
      contentUri: t.nativeContentUri || '',
      dataPath: t.nativeDataPath || '',
      durationMs: Math.round((t.duration || 0) * 1000),
      favorite: Boolean(t.favorite),
    };
  }
  const allEntry = tracks.length > 0
    ? [{ id: 'all-songs', name: 'All Songs', trackIds: tracks.map((t) => t.id) }]
    : [];
  const combined = [...allEntry, ...playlists.filter((p) => p.trackIds.length > 0)];
  plugin
    .syncLibrary({
      playlistsJson: JSON.stringify(combined),
      tracksJson: JSON.stringify(tracksObj),
    })
    .catch(() => {});
}

export async function nativePlayTrack(opts: {
  id: string;
  title: string;
  artist: string;
  album: string;
  contentUri?: string;
  dataPath?: string;
  duration: number;
  favorite: boolean;
  artwork?: string;
  startPosition?: number;
  autoPlay?: boolean;
}): Promise<boolean> {
  const plugin = getNativeMediaPlugin();
  if (!plugin || typeof plugin.playNativeTrack !== 'function') return false;
  try {
    const res = await plugin.playNativeTrack(opts);
    return Boolean(res?.ok);
  } catch {
    return false;
  }
}

export function nativePause(): void {
  const plugin = getNativeMediaPlugin();
  if (!plugin || typeof plugin.pauseNative !== 'function') return;
  plugin.pauseNative().catch(() => {});
}

export function nativeResume(): void {
  const plugin = getNativeMediaPlugin();
  if (!plugin || typeof plugin.resumeNative !== 'function') return;
  plugin.resumeNative().catch(() => {});
}

export function nativeSeek(position: number): void {
  const plugin = getNativeMediaPlugin();
  if (!plugin || typeof plugin.seekNative !== 'function') return;
  plugin.seekNative({ position }).catch(() => {});
}

export function nativeSetSpeed(speed: number): void {
  const plugin = getNativeMediaPlugin();
  if (!plugin || typeof plugin.setNativeSpeed !== 'function') return;
  plugin.setNativeSpeed({ speed }).catch(() => {});
}

export function nativeSetVolume(volume: number): void {
  const plugin = getNativeMediaPlugin();
  if (!plugin || typeof plugin.setNativeVolume !== 'function') return;
  plugin.setNativeVolume({ volume }).catch(() => {});
}

export async function getNativePlaybackState(): Promise<{
  id: string;
  isPlaying: boolean;
  position: number;
  duration: number;
  favorite: boolean;
  serviceActive: boolean;
} | null> {
  const plugin = getNativeMediaPlugin();
  if (!plugin || typeof plugin.getNativePlaybackState !== 'function') return null;
  try {
    return await plugin.getNativePlaybackState();
  } catch {
    return null;
  }
}
