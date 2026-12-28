import type {
  AppSettings,
  MediaTrack,
  PersistedPlaybackState,
  Playlist,
  VideoItem,
} from '../types/media';
import { DEFAULT_SETTINGS } from './defaults';

const DB_NAME = 'auralis-media-db';
const DB_VERSION = 2;

const STORES = {
  tracks: 'tracks',
  videos: 'videos',
  playlists: 'playlists',
  blobs: 'blobs',
  handles: 'handles',
  dirHandles: 'dirHandles',
  meta: 'meta',
} as const;

export interface SavedDirectoryRecord {
  id: string;
  name: string;
  addedAt: number;
  lastScannedAt: number;
  fileCount: number;
  handle: FileSystemDirectoryHandle;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.tracks)) {
        db.createObjectStore(STORES.tracks, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.videos)) {
        db.createObjectStore(STORES.videos, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.playlists)) {
        db.createObjectStore(STORES.playlists, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.blobs)) {
        db.createObjectStore(STORES.blobs);
      }
      if (!db.objectStoreNames.contains(STORES.handles)) {
        db.createObjectStore(STORES.handles);
      }
      if (!db.objectStoreNames.contains(STORES.dirHandles)) {
        db.createObjectStore(STORES.dirHandles, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// --- Tracks ---
export async function getAllTracks(): Promise<MediaTrack[]> {
  const db = await openDB();
  const tx = db.transaction(STORES.tracks, 'readonly');
  return (await reqToPromise(tx.objectStore(STORES.tracks).getAll())) || [];
}

export async function putTrack(track: MediaTrack): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.tracks, 'readwrite');
  tx.objectStore(STORES.tracks).put(track);
  await txDone(tx);
}

export async function putTracks(tracks: MediaTrack[]): Promise<void> {
  if (!tracks.length) return;
  const db = await openDB();
  const tx = db.transaction(STORES.tracks, 'readwrite');
  const store = tx.objectStore(STORES.tracks);
  for (const t of tracks) store.put(t);
  await txDone(tx);
}

export async function deleteTrack(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.tracks, STORES.blobs, STORES.handles], 'readwrite');
  tx.objectStore(STORES.tracks).delete(id);
  tx.objectStore(STORES.blobs).delete(id);
  tx.objectStore(STORES.handles).delete(id);
  await txDone(tx);
}

// --- Videos ---
export async function getAllVideos(): Promise<VideoItem[]> {
  const db = await openDB();
  const tx = db.transaction(STORES.videos, 'readonly');
  return (await reqToPromise(tx.objectStore(STORES.videos).getAll())) || [];
}

export async function putVideo(video: VideoItem): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.videos, 'readwrite');
  tx.objectStore(STORES.videos).put(video);
  await txDone(tx);
}

export async function deleteVideo(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORES.videos, STORES.blobs, STORES.handles], 'readwrite');
  tx.objectStore(STORES.videos).delete(id);
  tx.objectStore(STORES.blobs).delete(id);
  tx.objectStore(STORES.handles).delete(id);
  await txDone(tx);
}

// --- Playlists ---
export async function getAllPlaylists(): Promise<Playlist[]> {
  const db = await openDB();
  const tx = db.transaction(STORES.playlists, 'readonly');
  return (await reqToPromise(tx.objectStore(STORES.playlists).getAll())) || [];
}

export async function putPlaylist(playlist: Playlist): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.playlists, 'readwrite');
  tx.objectStore(STORES.playlists).put(playlist);
  await txDone(tx);
}

export async function deletePlaylist(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.playlists, 'readwrite');
  tx.objectStore(STORES.playlists).delete(id);
  await txDone(tx);
}

// --- Media Blobs & File Handles ---
export async function saveMediaBlob(id: string, blob: Blob): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.blobs, 'readwrite');
  tx.objectStore(STORES.blobs).put(blob, id);
  await txDone(tx);
}

export async function getMediaBlob(id: string): Promise<Blob | undefined> {
  const db = await openDB();
  const tx = db.transaction(STORES.blobs, 'readonly');
  return await reqToPromise(tx.objectStore(STORES.blobs).get(id));
}

export async function saveFileHandle(id: string, handle: FileSystemFileHandle): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.handles, 'readwrite');
  tx.objectStore(STORES.handles).put(handle, id);
  await txDone(tx);
}

export async function getFileHandle(id: string): Promise<FileSystemFileHandle | undefined> {
  const db = await openDB();
  const tx = db.transaction(STORES.handles, 'readonly');
  return await reqToPromise(tx.objectStore(STORES.handles).get(id));
}

// --- Persistent Directory Handles (Auto-Scan on Future Launches) ---
export async function saveDirectoryRecord(record: SavedDirectoryRecord): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.dirHandles, 'readwrite');
  tx.objectStore(STORES.dirHandles).put(record);
  await txDone(tx);
}

export async function getAllDirectoryRecords(): Promise<SavedDirectoryRecord[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORES.dirHandles, 'readonly');
    return (await reqToPromise(tx.objectStore(STORES.dirHandles).getAll())) || [];
  } catch {
    return [];
  }
}

export async function deleteDirectoryRecord(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.dirHandles, 'readwrite');
  tx.objectStore(STORES.dirHandles).delete(id);
  await txDone(tx);
}

export async function loadMetaFlag<T = boolean>(key: string): Promise<T | undefined> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORES.meta, 'readonly');
    return (await reqToPromise(tx.objectStore(STORES.meta).get(key))) as T | undefined;
  } catch {
    return undefined;
  }
}

export async function saveMetaFlag(key: string, value: unknown): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.meta, 'readwrite');
  tx.objectStore(STORES.meta).put(value, key);
  await txDone(tx);
}

// In-memory session File registry for files imported without offline blob caching or FileSystemFileHandle
const sessionFiles = new Map<string, File>();

export function registerSessionFile(id: string, file: File): void {
  sessionFiles.set(id, file);
}

export async function resolveMediaFile(id: string): Promise<Blob | File | null> {
  const inMem = sessionFiles.get(id);
  if (inMem) return inMem;

  try {
    const cachedBlob = await getMediaBlob(id);
    if (cachedBlob) return cachedBlob;
  } catch {
    // ignore
  }

  try {
    const handle = await getFileHandle(id);
    if (handle) {
      const hAny = handle as FileSystemFileHandle & {
        queryPermission?: (opts: { mode: string }) => Promise<string>;
        requestPermission?: (opts: { mode: string }) => Promise<string>;
      };
      if (hAny.queryPermission) {
        let perm = await hAny.queryPermission({ mode: 'read' });
        if (perm !== 'granted' && hAny.requestPermission) {
          perm = await hAny.requestPermission({ mode: 'read' });
        }
        if (perm !== 'granted') return null;
      }
      const file = await handle.getFile();
      sessionFiles.set(id, file);
      return file;
    }
  } catch {
    // ignore permission or moved file error
  }

  return null;
}

// --- Meta (Settings, PlaybackState, Search History) ---
export async function loadSettings(): Promise<AppSettings> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORES.meta, 'readonly');
    const saved = (await reqToPromise(tx.objectStore(STORES.meta).get('settings'))) as Partial<AppSettings> | undefined;
    if (!saved) return DEFAULT_SETTINGS;
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      appearance: { ...DEFAULT_SETTINGS.appearance, ...(saved.appearance || {}) },
      audio: { ...DEFAULT_SETTINGS.audio, ...(saved.audio || {}) },
      video: { ...DEFAULT_SETTINGS.video, ...(saved.video || {}) },
      lyrics: { ...DEFAULT_SETTINGS.lyrics, ...(saved.lyrics || {}) },
      online: { ...DEFAULT_SETTINGS.online, ...(saved.online || {}) },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.meta, 'readwrite');
  tx.objectStore(STORES.meta).put(settings, 'settings');
  await txDone(tx);
}

export async function loadPlaybackState(): Promise<PersistedPlaybackState | null> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORES.meta, 'readonly');
    return ((await reqToPromise(tx.objectStore(STORES.meta).get('playback'))) as PersistedPlaybackState) || null;
  } catch {
    return null;
  }
}

export async function savePlaybackState(state: PersistedPlaybackState): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.meta, 'readwrite');
  tx.objectStore(STORES.meta).put(state, 'playback');
  await txDone(tx);
}

export async function loadSearchHistory(): Promise<string[]> {
  try {
    const db = await openDB();
    const tx = db.transaction(STORES.meta, 'readonly');
    return ((await reqToPromise(tx.objectStore(STORES.meta).get('searchHistory'))) as string[]) || [];
  } catch {
    return [];
  }
}

export async function saveSearchHistory(history: string[]): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.meta, 'readwrite');
  tx.objectStore(STORES.meta).put(history.slice(0, 15), 'searchHistory');
  await txDone(tx);
}

// --- Storage Info & Clear ---
export async function getStorageInfo(): Promise<{
  usage: number;
  quota: number;
  cachedBlobCount: number;
  trackCount: number;
  videoCount: number;
  playlistCount: number;
}> {
  const db = await openDB();
  let usage = 0;
  let quota = 0;
  if (navigator.storage && navigator.storage.estimate) {
    const est = await navigator.storage.estimate();
    usage = est.usage || 0;
    quota = est.quota || 0;
  }
  const count = (store: string) =>
    reqToPromise(db.transaction(store, 'readonly').objectStore(store).count());
  const [cachedBlobCount, trackCount, videoCount, playlistCount] = await Promise.all([
    count(STORES.blobs),
    count(STORES.tracks),
    count(STORES.videos),
    count(STORES.playlists),
  ]);
  return { usage, quota, cachedBlobCount, trackCount, videoCount, playlistCount };
}

export async function clearOfflineBlobCache(): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORES.blobs, 'readwrite');
  tx.objectStore(STORES.blobs).clear();
  await txDone(tx);
}

export async function clearAllData(): Promise<void> {
  sessionFiles.clear();
  const db = await openDB();
  const names = Object.values(STORES);
  const tx = db.transaction(names, 'readwrite');
  for (const n of names) tx.objectStore(n).clear();
  await txDone(tx);
}

// --- Backup & Restore ---
export interface BackupPayload {
  app: 'Aura' | 'Auralis';
  version: number;
  exportedAt: number;
  settings: AppSettings;
  playlists: Playlist[];
  trackMetadata: Partial<MediaTrack>[];
  videoMetadata: Partial<VideoItem>[];
}

export async function exportBackup(): Promise<BackupPayload> {
  const [settings, playlists, tracks, videos] = await Promise.all([
    loadSettings(),
    getAllPlaylists(),
    getAllTracks(),
    getAllVideos(),
  ]);
  return {
    app: 'Aura',
    version: 2,
    exportedAt: Date.now(),
    settings,
    playlists,
    trackMetadata: tracks.map(({ artwork: _a, ...rest }) => rest),
    videoMetadata: videos.map(({ thumbnail: _t, ...rest }) => rest),
  };
}

export async function importBackup(payload: BackupPayload): Promise<{ playlistsRestored: number; tracksUpdated: number }> {
  if (!payload || (payload.app !== 'Aura' && payload.app !== 'Auralis')) {
    throw new Error('Invalid Aura backup file.');
  }
  if (payload.settings) {
    await saveSettings(payload.settings);
  }
  let playlistsRestored = 0;
  if (Array.isArray(payload.playlists)) {
    for (const p of payload.playlists) {
      if (p && p.id && p.name && !p.isSmart) {
        await putPlaylist(p);
        playlistsRestored++;
      }
    }
  }
  let tracksUpdated = 0;
  if (Array.isArray(payload.trackMetadata)) {
    const existing = await getAllTracks();
    const byFingerprint = new Map(existing.map((t) => [t.fingerprint, t]));
    for (const m of payload.trackMetadata) {
      if (m.fingerprint && byFingerprint.has(m.fingerprint)) {
        const cur = byFingerprint.get(m.fingerprint)!;
        await putTrack({
          ...cur,
          title: m.title ?? cur.title,
          artist: m.artist ?? cur.artist,
          album: m.album ?? cur.album,
          genre: m.genre ?? cur.genre,
          favorite: m.favorite ?? cur.favorite,
          lyrics: m.lyrics ?? cur.lyrics,
          playCount: Math.max(cur.playCount, m.playCount ?? 0),
        });
        tracksUpdated++;
      }
    }
  }
  return { playlistsRestored, tracksUpdated };
}
