import { getExtension } from './formatSupport';

export interface ParsedMetadata {
  title?: string;
  artist?: string;
  album?: string;
  genre?: string;
  year?: string;
  trackNumber?: number;
  lyrics?: string;
  duration?: number;
  artwork?: string;
  dominantColors?: [string, string, string];
}

const tdUtf8 = new TextDecoder('utf-8', { fatal: false });
const tdLatin1 = new TextDecoder('iso-8859-1', { fatal: false });
const tdUtf16le = new TextDecoder('utf-16le', { fatal: false });
const tdUtf16be = new TextDecoder('utf-16be', { fatal: false });

function readSynchsafe(view: DataView, offset: number): number {
  return (
    ((view.getUint8(offset) & 0x7f) << 21) |
    ((view.getUint8(offset + 1) & 0x7f) << 14) |
    ((view.getUint8(offset + 2) & 0x7f) << 7) |
    (view.getUint8(offset + 3) & 0x7f)
  );
}

function decodeTextWithEncoding(bytes: Uint8Array, encoding: number): string {
  if (bytes.length === 0) return '';
  let text = '';
  if (encoding === 0) text = tdLatin1.decode(bytes);
  else if (encoding === 1) {
    if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
      text = tdUtf16be.decode(bytes.subarray(2));
    } else if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
      text = tdUtf16le.decode(bytes.subarray(2));
    } else {
      text = tdUtf16le.decode(bytes);
    }
  } else if (encoding === 2) text = tdUtf16be.decode(bytes);
  else text = tdUtf8.decode(bytes);
  return text.replace(/\0+$/g, '').trim();
}

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  let out = '';
  for (let i = 0; i < len && start + i < bytes.length; i++) {
    out += String.fromCharCode(bytes[start + i]);
  }
  return out;
}

function findNull(bytes: Uint8Array, start: number, wide: boolean): number {
  if (wide) {
    for (let i = start; i + 1 < bytes.length; i += 2) {
      if (bytes[i] === 0 && bytes[i + 1] === 0) return i;
    }
  } else {
    for (let i = start; i < bytes.length; i++) {
      if (bytes[i] === 0) return i;
    }
  }
  return -1;
}

async function compressArtworkBlob(blob: Blob, maxSize = 480): Promise<{ dataUrl: string; colors: [string, string, string] } | null> {
  try {
    const imgUrl = URL.createObjectURL(blob);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    const scale = Math.min(1, maxSize / Math.max(img.width, img.height, 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);

    const colors = extractDominantColorsFromCanvas(ctx, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    return { dataUrl, colors };
  } catch {
    return null;
  }
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${c(r)}${c(g)}${c(b)}`;
}

function extractDominantColorsFromCanvas(ctx: CanvasRenderingContext2D, w: number, h: number): [string, string, string] {
  try {
    const sample = 24;
    const sc = document.createElement('canvas');
    sc.width = sample;
    sc.height = sample;
    const sctx = sc.getContext('2d');
    if (!sctx) return ['#FF6A3D', '#E11D48', '#6366F1'];
    sctx.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, sample, sample);
    const data = sctx.getImageData(0, 0, sample, sample).data;

    const buckets: { r: number; g: number; b: number; sat: number; count: number }[] = [];
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 180) continue;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = (max + min) / 2;
      if (lum < 22 || lum > 240) continue;
      const sat = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255));
      buckets.push({ r, g, b, sat, count: 1 });
    }

    if (buckets.length === 0) return ['#FF6A3D', '#E11D48', '#6366F1'];
    buckets.sort((a, b) => b.sat - a.sat);

    const pickDistinct = (pool: typeof buckets) => {
      const chosen: typeof buckets = [];
      for (const p of pool) {
        if (chosen.length >= 3) break;
        const far = chosen.every(
          (c) => Math.hypot(c.r - p.r, c.g - p.g, c.b - p.b) > 75
        );
        if (far) chosen.push(p);
      }
      while (chosen.length < 3) {
        chosen.push(chosen[0] || { r: 255, g: 106, b: 61, sat: 0.8, count: 1 });
      }
      return chosen;
    };

    const top = pickDistinct(buckets);
    return [
      rgbToHex(top[0].r, top[0].g, top[0].b),
      rgbToHex(top[1].r, top[1].g, top[1].b),
      rgbToHex(top[2].r, top[2].g, top[2].b),
    ];
  } catch {
    return ['#FF6A3D', '#E11D48', '#6366F1'];
  }
}

export async function generateFingerprint(file: File): Promise<string> {
  const chunkSize = 64 * 1024;
  const head = await file.slice(0, Math.min(file.size, chunkSize)).arrayBuffer();
  const tailStart = Math.max(0, file.size - chunkSize);
  const tail = await file.slice(tailStart, file.size).arrayBuffer();
  const combined = new Uint8Array(head.byteLength + tail.byteLength + 16);
  const sizeBytes = new DataView(combined.buffer);
  sizeBytes.setFloat64(0, file.size);
  combined.set(new Uint8Array(head), 16);
  combined.set(new Uint8Array(tail), 16 + head.byteLength);

  if (crypto && crypto.subtle) {
    const hash = await crypto.subtle.digest('SHA-256', combined);
    const bytes = new Uint8Array(hash);
    return Array.from(bytes.slice(0, 12))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback fast FNV-like hash
  let h = 2166136261;
  for (let i = 0; i < combined.length; i++) {
    h ^= combined[i];
    h = Math.imul(h, 16777619);
  }
  return `${file.size}-${(h >>> 0).toString(16)}`;
}

function parseFilenameFallback(fileName: string): { title: string; artist: string } {
  const base = fileName.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim();
  const cleaned = base.replace(/^\d{1,3}[\s.\-_]+/, '').trim() || base;
  const sep = cleaned.match(/^(.+?)\s[-–—]\s(.+)$/);
  if (sep) {
    return { artist: sep[1].trim(), title: sep[2].trim() };
  }
  return { artist: 'Unknown Artist', title: cleaned || 'Untitled Track' };
}

function parseID3v2(buffer: ArrayBuffer): { meta: ParsedMetadata; artworkBlob?: Blob } {
  const meta: ParsedMetadata = {};
  let artworkBlob: Blob | undefined;
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 10 || readAscii(bytes, 0, 3) !== 'ID3') return { meta };

  const view = new DataView(buffer);
  const major = bytes[3];
  const tagSize = readSynchsafe(view, 6);
  const limit = Math.min(bytes.length, 10 + tagSize);
  let offset = 10;

  while (offset + 10 <= limit) {
    if (major === 2) {
      if (offset + 6 > limit) break;
      const frameId = readAscii(bytes, offset, 3);
      const size = (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
      if (!frameId.trim() || size <= 0) break;
      const data = bytes.subarray(offset + 6, Math.min(limit, offset + 6 + size));
      if (frameId === 'TT2') meta.title = decodeTextWithEncoding(data.subarray(1), data[0]);
      else if (frameId === 'TP1') meta.artist = decodeTextWithEncoding(data.subarray(1), data[0]);
      else if (frameId === 'TAL') meta.album = decodeTextWithEncoding(data.subarray(1), data[0]);
      else if (frameId === 'TCO') meta.genre = decodeTextWithEncoding(data.subarray(1), data[0]);
      offset += 6 + size;
      continue;
    }

    const frameId = readAscii(bytes, offset, 4);
    if (!/^[A-Z0-9]{4}$/.test(frameId)) break;
    const size = major === 4 ? readSynchsafe(view, offset + 4) : view.getUint32(offset + 4);
    if (size <= 0 || offset + 10 + size > limit) break;

    const data = bytes.subarray(offset + 10, offset + 10 + size);
    const enc = data[0];

    if (frameId === 'TIT2') meta.title = decodeTextWithEncoding(data.subarray(1), enc);
    else if (frameId === 'TPE1') meta.artist = decodeTextWithEncoding(data.subarray(1), enc);
    else if (frameId === 'TALB') meta.album = decodeTextWithEncoding(data.subarray(1), enc);
    else if (frameId === 'TCON') {
      const raw = decodeTextWithEncoding(data.subarray(1), enc);
      meta.genre = raw.replace(/^\(\d+\)/, '').trim() || raw;
    } else if (frameId === 'TDRC' || frameId === 'TYER') {
      meta.year = decodeTextWithEncoding(data.subarray(1), enc).slice(0, 4);
    } else if (frameId === 'TRCK') {
      const num = parseInt(decodeTextWithEncoding(data.subarray(1), enc), 10);
      if (!Number.isNaN(num)) meta.trackNumber = num;
    } else if (frameId === 'USLT' && data.length > 5) {
      const wide = enc === 1 || enc === 2;
      const descEnd = findNull(data, 4, wide);
      const start = descEnd >= 0 ? descEnd + (wide ? 2 : 1) : 4;
      const lyr = decodeTextWithEncoding(data.subarray(start), enc);
      if (lyr) meta.lyrics = lyr;
    } else if (frameId === 'APIC' && !artworkBlob && data.length > 4) {
      const mimeEnd = findNull(data, 1, false);
      if (mimeEnd > 0) {
        const mime = tdLatin1.decode(data.subarray(1, mimeEnd)) || 'image/jpeg';
        const wide = enc === 1 || enc === 2;
        const descStart = mimeEnd + 2;
        const descEnd = findNull(data, descStart, wide);
        const imgStart = descEnd >= 0 ? descEnd + (wide ? 2 : 1) : descStart;
        if (imgStart < data.length) {
          artworkBlob = new Blob([data.slice(imgStart)], { type: mime.includes('/') ? mime : 'image/jpeg' });
        }
      }
    }

    offset += 10 + size;
  }

  return { meta, artworkBlob };
}

function parseVorbisCommentBlock(bytes: Uint8Array, offset: number, length: number): { meta: ParsedMetadata; artworkBlob?: Blob } {
  const meta: ParsedMetadata = {};
  let artworkBlob: Blob | undefined;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = Math.min(bytes.length, offset + length);
  if (offset + 4 > end) return { meta };

  const vendorLen = view.getUint32(offset, true);
  let pos = offset + 4 + vendorLen;
  if (pos + 4 > end) return { meta };

  const count = view.getUint32(pos, true);
  pos += 4;

  for (let i = 0; i < count && pos + 4 <= end; i++) {
    const len = view.getUint32(pos, true);
    pos += 4;
    if (pos + len > end) break;
    const entry = tdUtf8.decode(bytes.subarray(pos, pos + len));
    pos += len;
    const eq = entry.indexOf('=');
    if (eq <= 0) continue;
    const key = entry.slice(0, eq).toUpperCase();
    const val = entry.slice(eq + 1).trim();
    if (!val) continue;

    if (key === 'TITLE') meta.title = val;
    else if (key === 'ARTIST' || key === 'ALBUMARTIST') meta.artist = meta.artist || val;
    else if (key === 'ALBUM') meta.album = val;
    else if (key === 'GENRE') meta.genre = val;
    else if (key === 'DATE' || key === 'YEAR') meta.year = val.slice(0, 4);
    else if (key === 'TRACKNUMBER') {
      const n = parseInt(val, 10);
      if (!Number.isNaN(n)) meta.trackNumber = n;
    } else if (key === 'LYRICS' || key === 'UNSYNCEDLYRICS') {
      meta.lyrics = val;
    } else if (key === 'METADATA_BLOCK_PICTURE' && !artworkBlob) {
      try {
        const bin = atob(val);
        const picBytes = new Uint8Array(bin.length);
        for (let j = 0; j < bin.length; j++) picBytes[j] = bin.charCodeAt(j);
        const pic = parseFlacPictureBlock(picBytes, 0);
        if (pic) artworkBlob = pic;
      } catch {
        // ignore invalid base64
      }
    }
  }

  return { meta, artworkBlob };
}

function parseFlacPictureBlock(bytes: Uint8Array, offset: number): Blob | undefined {
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let pos = offset + 4; // skip picture type
    const mimeLen = view.getUint32(pos, false);
    pos += 4;
    const mime = tdLatin1.decode(bytes.subarray(pos, pos + mimeLen)) || 'image/jpeg';
    pos += mimeLen;
    const descLen = view.getUint32(pos, false);
    pos += 4 + descLen;
    pos += 16; // width, height, depth, colors
    const dataLen = view.getUint32(pos, false);
    pos += 4;
    if (pos + dataLen <= bytes.length && dataLen > 0) {
      return new Blob([bytes.slice(pos, pos + dataLen)], { type: mime });
    }
  } catch {
    // ignore
  }
  return undefined;
}

function parseFLAC(buffer: ArrayBuffer): { meta: ParsedMetadata; artworkBlob?: Blob } {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let meta: ParsedMetadata = {};
  let artworkBlob: Blob | undefined;
  if (bytes.length < 8 || readAscii(bytes, 0, 4) !== 'fLaC') return { meta };

  let pos = 4;
  while (pos + 4 <= bytes.length) {
    const header = bytes[pos];
    const isLast = (header & 0x80) !== 0;
    const blockType = header & 0x7f;
    const len = (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3];
    pos += 4;
    if (pos + len > bytes.length) break;

    if (blockType === 0 && len >= 18) {
      // STREAMINFO: sampleRate (20 bits) & totalSamples (36 bits)
      const sr = (bytes[pos + 10] << 12) | (bytes[pos + 11] << 4) | (bytes[pos + 12] >> 4);
      const totalHi = bytes[pos + 13] & 0x0f;
      const totalLo = view.getUint32(pos + 14, false);
      const totalSamples = totalHi * 4294967296 + totalLo;
      if (sr > 0 && totalSamples > 0) meta.duration = totalSamples / sr;
    } else if (blockType === 4) {
      const parsed = parseVorbisCommentBlock(bytes, pos, len);
      meta = { ...meta, ...parsed.meta };
      if (parsed.artworkBlob && !artworkBlob) artworkBlob = parsed.artworkBlob;
    } else if (blockType === 6 && !artworkBlob) {
      artworkBlob = parseFlacPictureBlock(bytes.subarray(pos, pos + len), 0);
    }

    pos += len;
    if (isLast) break;
  }

  return { meta, artworkBlob };
}

function parseOggOrOpus(buffer: ArrayBuffer): { meta: ParsedMetadata; artworkBlob?: Blob } {
  const bytes = new Uint8Array(buffer);
  let meta: ParsedMetadata = {};
  let artworkBlob: Blob | undefined;
  let pos = 0;

  while (pos + 27 < bytes.length) {
    if (readAscii(bytes, pos, 4) !== 'OggS') break;
    const segCount = bytes[pos + 26];
    let bodySize = 0;
    for (let i = 0; i < segCount; i++) bodySize += bytes[pos + 27 + i];
    const bodyStart = pos + 27 + segCount;
    if (bodyStart + bodySize > bytes.length) break;

    const sig8 = readAscii(bytes, bodyStart, Math.min(8, bodySize));
    if (sig8 === 'OpusTags') {
      const parsed = parseVorbisCommentBlock(bytes, bodyStart + 8, bodySize - 8);
      meta = { ...meta, ...parsed.meta };
      if (parsed.artworkBlob) artworkBlob = parsed.artworkBlob;
      break;
    }
    if (bytes[bodyStart] === 3 && readAscii(bytes, bodyStart + 1, 6) === 'vorbis') {
      const parsed = parseVorbisCommentBlock(bytes, bodyStart + 7, bodySize - 7);
      meta = { ...meta, ...parsed.meta };
      if (parsed.artworkBlob) artworkBlob = parsed.artworkBlob;
      break;
    }

    pos = bodyStart + bodySize;
    if (pos > 512 * 1024) break;
  }

  return { meta, artworkBlob };
}

function parseMP4Tags(buffer: ArrayBuffer): { meta: ParsedMetadata; artworkBlob?: Blob } {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const meta: ParsedMetadata = {};
  let artworkBlob: Blob | undefined;

  const readTextAtom = (start: number, end: number): string | undefined => {
    let p = start;
    while (p + 8 <= end) {
      const size = view.getUint32(p, false);
      if (size < 8 || p + size > end) break;
      const type = readAscii(bytes, p + 4, 4);
      if (type === 'data' && size > 16) {
        return tdUtf8.decode(bytes.subarray(p + 16, p + size)).trim();
      }
      p += size;
    }
    return undefined;
  };

  const walk = (start: number, end: number, depth = 0) => {
    if (depth > 6) return;
    let p = start;
    while (p + 8 <= end) {
      let size = view.getUint32(p, false);
      const type = readAscii(bytes, p + 4, 4);
      let hdr = 8;
      if (size === 1 && p + 16 <= end) {
        size = view.getUint32(p + 8, false) * 4294967296 + view.getUint32(p + 12, false);
        hdr = 16;
      } else if (size === 0) {
        size = end - p;
      }
      if (size < hdr || p + size > end) break;
      const boxStart = p + hdr;
      const boxEnd = p + size;

      if (type === 'moov' || type === 'udta' || type === 'ilst') {
        walk(boxStart, boxEnd, depth + 1);
      } else if (type === 'meta') {
        walk(boxStart + 4, boxEnd, depth + 1);
      } else if (type === '\xa9nam') meta.title = readTextAtom(boxStart, boxEnd) || meta.title;
      else if (type === '\xa9ART') meta.artist = readTextAtom(boxStart, boxEnd) || meta.artist;
      else if (type === '\xa9alb') meta.album = readTextAtom(boxStart, boxEnd) || meta.album;
      else if (type === '\xa9gen') meta.genre = readTextAtom(boxStart, boxEnd) || meta.genre;
      else if (type === '\xa9day') meta.year = (readTextAtom(boxStart, boxEnd) || '').slice(0, 4) || meta.year;
      else if (type === '\xa9lyr') meta.lyrics = readTextAtom(boxStart, boxEnd) || meta.lyrics;
      else if (type === 'covr' && !artworkBlob) {
        let q = boxStart;
        while (q + 8 <= boxEnd) {
          const ds = view.getUint32(q, false);
          const dt = readAscii(bytes, q + 4, 4);
          if (dt === 'data' && ds > 16 && q + ds <= boxEnd) {
            const flag = view.getUint32(q + 8, false);
            const mime = flag === 14 ? 'image/png' : 'image/jpeg';
            artworkBlob = new Blob([bytes.slice(q + 16, q + ds)], { type: mime });
            break;
          }
          if (ds < 8) break;
          q += ds;
        }
      }

      p = boxEnd;
    }
  };

  walk(0, bytes.length);
  return { meta, artworkBlob };
}

async function probeAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const el = document.createElement('audio');
    el.preload = 'metadata';
    const done = (dur: number) => {
      el.src = '';
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(dur) && dur > 0 ? dur : 0);
    };
    const timer = window.setTimeout(() => done(0), 4000);
    el.onloadedmetadata = () => {
      window.clearTimeout(timer);
      done(el.duration);
    };
    el.onerror = () => {
      window.clearTimeout(timer);
      done(0);
    };
    el.src = url;
  });
}

export async function parseAudioFileMetadata(file: File): Promise<ParsedMetadata> {
  const ext = getExtension(file.name);
  const sliceLen = Math.min(file.size, 1024 * 1024 * 2); // first 2 MB for fast mobile parsing
  let result: { meta: ParsedMetadata; artworkBlob?: Blob } = { meta: {} };

  try {
    const buffer = await file.slice(0, sliceLen).arrayBuffer();
    if (ext === 'mp3' || readAscii(new Uint8Array(buffer), 0, 3) === 'ID3') {
      result = parseID3v2(buffer);
    } else if (ext === 'flac') {
      result = parseFLAC(buffer);
    } else if (ext === 'opus' || ext === 'ogg' || ext === 'oga') {
      result = parseOggOrOpus(buffer);
    } else if (ext === 'm4a' || ext === 'mp4' || ext === 'alac' || ext === 'aac') {
      result = parseMP4Tags(buffer);
    }
  } catch {
    // Graceful fallback to filename parsing
  }

  const fallback = parseFilenameFallback(file.name);
  const meta: ParsedMetadata = {
    title: result.meta.title || fallback.title,
    artist: result.meta.artist || fallback.artist,
    album: result.meta.album || 'Single / Unknown Album',
    genre: result.meta.genre || 'Music',
    year: result.meta.year,
    trackNumber: result.meta.trackNumber,
    lyrics: result.meta.lyrics,
    duration: result.meta.duration || 0,
  };

  if (result.artworkBlob) {
    const compressed = await compressArtworkBlob(result.artworkBlob, 480);
    if (compressed) {
      meta.artwork = compressed.dataUrl;
      meta.dominantColors = compressed.colors;
    }
  }

  if (!meta.duration || meta.duration <= 0) {
    meta.duration = await probeAudioDuration(file);
  }

  return meta;
}

export function generateProceduralGradientPalette(seed: string): [string, string, string] {
  let h = 0;
  for (let i = 0; i < seed.length; i++) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const palettes: [string, string, string][] = [
    ['#FF6A3D', '#E11D48', '#4F46E5'],
    ['#0EA5E9', '#6366F1', '#0F172A'],
    ['#10B981', '#0D9488', '#1E293B'],
    ['#8B5CF6', '#EC4899', '#312E81'],
    ['#F59E0B', '#EF4444', '#7C2D12'],
    ['#14B8A6', '#3B82F6', '#1E1B4B'],
    ['#F43F5E', '#FB7185', '#4C1D95'],
    ['#22D3EE', '#818CF8', '#0F172A'],
  ];
  return palettes[h % palettes.length];
}
