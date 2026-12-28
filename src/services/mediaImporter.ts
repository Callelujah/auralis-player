import type { ImportSummary, MediaTrack, VideoItem } from '../types/media';
import {
  putTrack,
  putVideo,
  registerSessionFile,
  saveFileHandle,
  saveMediaBlob,
} from './db';
import {
  detectAudioSupport,
  detectVideoSupport,
  getExtension,
  guessMimeType,
  isAudioFile,
  isVideoFile,
} from './formatSupport';
import {
  generateFingerprint,
  generateProceduralGradientPalette,
  parseAudioFileMetadata,
} from './metadataParser';
import { extractVideoMetadataAndThumbnail } from './videoUtils';

export interface ImportedFileEntry {
  file: File;
  folderPath: string;
  handle?: FileSystemFileHandle;
}

export function supportsFileSystemAccess(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export async function scanDirectoryHandle(
  root: FileSystemDirectoryHandle,
  requestIfNeeded = false
): Promise<{ entries: ImportedFileEntry[]; permission: 'granted' | 'prompt' | 'denied' }> {
  const hAny = root as FileSystemDirectoryHandle & {
    queryPermission?: (opts: { mode: string }) => Promise<'granted' | 'prompt' | 'denied'>;
    requestPermission?: (opts: { mode: string }) => Promise<'granted' | 'prompt' | 'denied'>;
  };
  let perm: 'granted' | 'prompt' | 'denied' = 'granted';
  if (hAny.queryPermission) {
    perm = await hAny.queryPermission({ mode: 'read' });
    if (perm !== 'granted' && requestIfNeeded && hAny.requestPermission) {
      perm = await hAny.requestPermission({ mode: 'read' });
    }
  }
  if (perm !== 'granted') {
    return { entries: [], permission: perm };
  }

  const results: ImportedFileEntry[] = [];
  const walk = async (dir: FileSystemDirectoryHandle, path: string, depth = 0) => {
    if (depth > 8 || results.length >= 2500) return;
    const iterable = dir as unknown as {
      entries: () => AsyncIterable<[string, FileSystemHandle]>;
    };
    for await (const [name, entry] of iterable.entries()) {
      if (results.length >= 2500) break;
      if (entry.kind === 'file') {
        const fh = entry as FileSystemFileHandle;
        try {
          const file = await fh.getFile();
          if (isAudioFile(file) || isVideoFile(file)) {
            results.push({ file, folderPath: path || root.name, handle: fh });
          }
        } catch {
          // skip unreadable file
        }
      } else if (entry.kind === 'directory' && !name.startsWith('.')) {
        await walk(entry as FileSystemDirectoryHandle, path ? `${path}/${name}` : name, depth + 1);
      }
    }
  };

  await walk(root, root.name);
  return { entries: results, permission: 'granted' };
}

export async function pickDirectoryViaFSAPIWithHandle(): Promise<{
  handle: FileSystemDirectoryHandle;
  entries: ImportedFileEntry[];
}> {
  const picker = (window as unknown as {
    showDirectoryPicker?: (opts?: { mode?: string }) => Promise<FileSystemDirectoryHandle>;
  }).showDirectoryPicker;
  if (!picker) throw new Error('File System Access API is not supported in this browser.');

  const root = await picker({ mode: 'read' });
  const { entries } = await scanDirectoryHandle(root, true);
  return { handle: root, entries };
}

export async function pickDirectoryViaFSAPI(): Promise<ImportedFileEntry[]> {
  const { entries } = await pickDirectoryViaFSAPIWithHandle();
  return entries;
}

export function entriesFromFileList(fileList: FileList | File[]): ImportedFileEntry[] {
  const arr = Array.from(fileList);
  return arr.map((file) => {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || '';
    const folderPath = rel && rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : 'Local Imports';
    return { file, folderPath };
  });
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function importMediaEntries(
  entries: ImportedFileEntry[],
  options: {
    mode: 'auto' | 'audio' | 'video';
    cacheOffline: boolean;
    existingTracks: MediaTrack[];
    existingVideos: VideoItem[];
    skipExistingByNameSize?: boolean;
    onProgress?: (current: number, total: number, fileName: string) => void;
  }
): Promise<{ tracks: MediaTrack[]; videos: VideoItem[]; summary: ImportSummary }> {
  const summary: ImportSummary = {
    addedTracks: 0,
    addedVideos: 0,
    duplicates: 0,
    skipped: 0,
    errors: [],
  };
  const addedTracks: MediaTrack[] = [];
  const addedVideos: VideoItem[] = [];

  const trackFingerprints = new Map<string, string>();
  const existingNameSize = new Set<string>();
  for (const t of options.existingTracks) {
    trackFingerprints.set(t.fingerprint, t.id);
    existingNameSize.add(`${t.fileName}::${t.fileSize}`);
  }
  const videoFingerprints = new Set<string>(options.existingVideos.map((v) => v.fingerprint));
  for (const v of options.existingVideos) {
    existingNameSize.add(`${v.fileName}::${v.fileSize}`);
  }

  const maxOfflineSizeBytes = 150 * 1024 * 1024; // avoid blowing mobile storage quota on huge 4K videos

  for (let i = 0; i < entries.length; i++) {
    const { file, folderPath, handle } = entries[i];
    options.onProgress?.(i + 1, entries.length, file.name);

    if (options.skipExistingByNameSize && existingNameSize.has(`${file.name}::${file.size}`)) {
      summary.skipped++;
      continue;
    }

    const ext = getExtension(file.name);
    const wantsAudio = options.mode === 'audio' || (options.mode === 'auto' && isAudioFile(file));
    const wantsVideo = options.mode === 'video' || (options.mode === 'auto' && isVideoFile(file));

    if (!wantsAudio && !wantsVideo) {
      summary.skipped++;
      continue;
    }

    try {
      const fingerprint = await generateFingerprint(file);

      if (wantsAudio && isAudioFile(file)) {
        const existingId = trackFingerprints.get(fingerprint);
        const id = makeId('trk');
        const parsed = await parseAudioFileMetadata(file);
        const support = detectAudioSupport(ext);

        let hasOfflineCopy = false;
        if (options.cacheOffline && file.size <= maxOfflineSizeBytes) {
          try {
            await saveMediaBlob(id, file);
            hasOfflineCopy = true;
          } catch {
            // quota exceeded — keep session/handle reference
          }
        }
        if (handle) {
          await saveFileHandle(id, handle).catch(() => {});
        }
        registerSessionFile(id, file);

        const track: MediaTrack = {
          id,
          title: parsed.title || file.name.replace(/\.[^.]+$/, ''),
          artist: parsed.artist || 'Unknown Artist',
          album: parsed.album || 'Single / Unknown Album',
          genre: parsed.genre || 'Music',
          year: parsed.year,
          trackNumber: parsed.trackNumber,
          duration: parsed.duration || 0,
          fileName: file.name,
          folderPath: folderPath || 'Local Imports',
          extension: ext || 'audio',
          mimeType: guessMimeType(file),
          fileSize: file.size,
          dateAdded: Date.now(),
          playCount: 0,
          favorite: false,
          artwork: parsed.artwork,
          dominantColors: parsed.dominantColors || generateProceduralGradientPalette(parsed.title || file.name),
          lyrics: parsed.lyrics,
          fingerprint,
          sourceType: handle ? 'handle' : hasOfflineCopy ? 'blob' : 'session',
          hasOfflineCopy,
          isDuplicateOf: existingId,
          playbackSupport: support,
        };

        await putTrack(track);
        addedTracks.push(track);
        summary.addedTracks++;
        if (existingId) {
          summary.duplicates++;
        } else {
          trackFingerprints.set(fingerprint, id);
        }
      } else if (wantsVideo && isVideoFile(file)) {
        if (videoFingerprints.has(fingerprint)) {
          summary.duplicates++;
          continue;
        }
        const id = makeId('vid');
        const meta = await extractVideoMetadataAndThumbnail(file);
        const support = detectVideoSupport(ext);

        let hasOfflineCopy = false;
        if (options.cacheOffline && file.size <= maxOfflineSizeBytes) {
          try {
            await saveMediaBlob(id, file);
            hasOfflineCopy = true;
          } catch {
            // quota full
          }
        }
        if (handle) {
          await saveFileHandle(id, handle).catch(() => {});
        }
        registerSessionFile(id, file);

        const video: VideoItem = {
          id,
          title: file.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim(),
          fileName: file.name,
          folderPath: folderPath || 'Videos',
          extension: ext || 'video',
          mimeType: guessMimeType(file),
          fileSize: file.size,
          duration: meta.duration,
          width: meta.width,
          height: meta.height,
          dateAdded: Date.now(),
          watchCount: 0,
          resumePosition: 0,
          favorite: false,
          hidden: false,
          thumbnail: meta.thumbnail,
          fingerprint,
          sourceType: handle ? 'handle' : hasOfflineCopy ? 'blob' : 'session',
          hasOfflineCopy,
          playbackSupport: support,
        };

        await putVideo(video);
        addedVideos.push(video);
        videoFingerprints.add(fingerprint);
        summary.addedVideos++;
      } else {
        summary.skipped++;
      }
    } catch (err) {
      summary.errors.push(`${file.name}: ${err instanceof Error ? err.message : 'Failed to import'}`);
    }
  }

  return { tracks: addedTracks, videos: addedVideos, summary };
}
