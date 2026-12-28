import type { AudioFormatInfo, VideoFormatInfo } from '../types/media';

export const AUDIO_EXTENSIONS = [
  'mp3', 'opus', 'ogg', 'oga', 'flac', 'wav', 'aac', 'm4a', 'wma', 'alac', 'aiff', 'aif', 'amr', 'mid', 'midi', 'ape', 'webm', 'mka',
] as const;

export const VIDEO_EXTENSIONS = [
  'mp4', 'webm', 'mkv', 'mov', 'avi', '3gp', 'm4v', 'ogv',
] as const;

export const AUDIO_ACCEPT_STRING = [
  'audio/*',
  ...AUDIO_EXTENSIONS.map((e) => `.${e}`),
].join(',');

export const VIDEO_ACCEPT_STRING = [
  'video/*',
  ...VIDEO_EXTENSIONS.map((e) => `.${e}`),
].join(',');

export function getExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx + 1).toLowerCase() : '';
}

export function isAudioFile(file: File): boolean {
  const ext = getExtension(file.name);
  if ((AUDIO_EXTENSIONS as readonly string[]).includes(ext)) {
    // webm could be video or audio; rely on mime if video/webm
    if (ext === 'webm' && file.type.startsWith('video/')) return false;
    return true;
  }
  return file.type.startsWith('audio/');
}

export function isVideoFile(file: File): boolean {
  const ext = getExtension(file.name);
  if ((VIDEO_EXTENSIONS as readonly string[]).includes(ext)) {
    if (ext === 'webm' && file.type.startsWith('audio/')) return false;
    return true;
  }
  return file.type.startsWith('video/');
}

const MIME_BY_EXT: Record<string, string[]> = {
  mp3: ['audio/mpeg', 'audio/mp3'],
  opus: ['audio/ogg; codecs="opus"', 'audio/webm; codecs="opus"', 'audio/opus'],
  ogg: ['audio/ogg; codecs="vorbis"', 'audio/ogg; codecs="opus"', 'audio/ogg'],
  oga: ['audio/ogg; codecs="opus"', 'audio/ogg'],
  flac: ['audio/flac', 'audio/x-flac'],
  wav: ['audio/wav', 'audio/x-wav', 'audio/wave'],
  aac: ['audio/aac', 'audio/mp4; codecs="mp4a.40.2"'],
  m4a: ['audio/mp4; codecs="mp4a.40.2"', 'audio/x-m4a', 'audio/mp4'],
  alac: ['audio/mp4; codecs="alac"', 'audio/alac'],
  aiff: ['audio/aiff', 'audio/x-aiff'],
  aif: ['audio/aiff', 'audio/x-aiff'],
  wma: ['audio/x-ms-wma'],
  amr: ['audio/amr', 'audio/3gpp'],
  mid: ['audio/midi', 'audio/x-midi'],
  midi: ['audio/midi', 'audio/x-midi'],
  ape: ['audio/ape', 'audio/x-ape'],
  webm: ['audio/webm; codecs="opus"', 'audio/webm'],
  mka: ['audio/x-matroska', 'audio/webm; codecs="opus"'],
};

const VIDEO_MIME_BY_EXT: Record<string, string[]> = {
  mp4: ['video/mp4; codecs="avc1.42E01E, mp4a.40.2"', 'video/mp4'],
  webm: ['video/webm; codecs="vp9, opus"', 'video/webm; codecs="vp8, vorbis"', 'video/webm'],
  mkv: ['video/x-matroska; codecs="avc1.42E01E, mp4a.40.2"', 'video/x-matroska'],
  mov: ['video/quicktime', 'video/mp4'],
  avi: ['video/x-msvideo', 'video/avi'],
  '3gp': ['video/3gpp'],
  m4v: ['video/x-m4v', 'video/mp4'],
  ogv: ['video/ogg; codecs="theora, vorbis"', 'video/ogg'],
};

export function guessMimeType(file: File): string {
  if (file.type) return file.type;
  const ext = getExtension(file.name);
  const audioList = MIME_BY_EXT[ext];
  if (audioList) return audioList[0].split(';')[0];
  const videoList = VIDEO_MIME_BY_EXT[ext];
  if (videoList) return videoList[0].split(';')[0];
  return 'application/octet-stream';
}

export function detectAudioSupport(ext: string): AudioFormatInfo['support'] {
  const probe = document.createElement('audio');
  const mimes = MIME_BY_EXT[ext.toLowerCase()] || [`audio/${ext}`];
  let best: CanPlayTypeResult = '';
  for (const m of mimes) {
    const res = probe.canPlayType(m);
    if (res === 'probably') {
      best = 'probably';
      break;
    }
    if (res === 'maybe' && !best) best = 'maybe';
  }
  if (best === 'probably') return 'full';
  if (ext === 'opus' || ext === 'ogg' || ext === 'oga') {
    // Web Audio API decode fallback available
    return typeof AudioContext !== 'undefined' ? 'fallback' : 'partial';
  }
  if (best === 'maybe') return 'partial';
  if (['wav', 'mp3', 'flac', 'aac', 'm4a'].includes(ext) && typeof AudioContext !== 'undefined') {
    return 'fallback';
  }
  return 'unsupported';
}

export function detectVideoSupport(ext: string): VideoFormatInfo['support'] {
  const probe = document.createElement('video');
  const mimes = VIDEO_MIME_BY_EXT[ext.toLowerCase()] || [`video/${ext}`];
  let best: CanPlayTypeResult = '';
  for (const m of mimes) {
    const res = probe.canPlayType(m);
    if (res === 'probably') {
      best = 'probably';
      break;
    }
    if (res === 'maybe' && !best) best = 'maybe';
  }
  if (best === 'probably') return 'full';
  if (best === 'maybe') return 'partial';
  return 'unsupported';
}

export function getAudioFormatMatrix(): AudioFormatInfo[] {
  const notes: Record<string, string> = {
    mp3: 'Universal native HTML5 playback',
    opus: 'Prioritized: native HTML5 (Chrome/Android/Firefox) with Web Audio decode fallback',
    ogg: 'Vorbis/Opus container; native + Web Audio decode fallback',
    flac: 'Lossless audio; natively decoded on modern Chrome/Android/Firefox/Safari',
    wav: 'Uncompressed PCM; universally supported',
    aac: 'Native on Android/Chrome/Safari',
    m4a: 'MPEG-4 audio; widely supported',
    alac: 'Apple Lossless; native mainly on Safari/iOS/macOS',
    aiff: 'Uncompressed AIFF; native mainly on Safari',
    wma: 'Proprietary Windows codec; unsupported in most web browsers',
    amr: 'Speech codec; rarely supported natively in browsers',
    midi: 'Synthesizer sequence; requires a MIDI soundfont player',
    ape: "Monkey's Audio; unsupported natively in browsers",
  };
  return [
    'mp3', 'opus', 'ogg', 'flac', 'wav', 'aac', 'm4a', 'alac', 'aiff', 'wma', 'amr', 'midi', 'ape',
  ].map((ext) => ({
    ext,
    label: ext.toUpperCase(),
    mimeTypes: MIME_BY_EXT[ext] || [],
    support: detectAudioSupport(ext),
    note: notes[ext] || '',
  }));
}

export function getVideoFormatMatrix(): VideoFormatInfo[] {
  const notes: Record<string, string> = {
    mp4: 'H.264/AAC; universally supported on Android & desktop browsers',
    webm: 'VP8/VP9/AV1 + Opus; natively supported on Chrome/Android/Firefox',
    mkv: 'Depends on inner video/audio codecs (H.264/AAC often works in Chrome)',
    mov: 'QuickTime container; H.264 works on most browsers, HEVC varies',
    avi: 'Legacy container; rarely supported natively without transcoding',
    '3gp': 'Mobile container; partial support depending on codec',
    m4v: 'MP4 variant; works unless DRM-protected',
    ogv: 'Theora/Vorbis; supported in Firefox/Chrome (deprecated on some builds)',
  };
  return ['mp4', 'webm', 'mkv', 'mov', 'avi', '3gp', 'm4v', 'ogv'].map((ext) => ({
    ext,
    label: ext.toUpperCase(),
    mimeTypes: VIDEO_MIME_BY_EXT[ext] || [],
    support: detectVideoSupport(ext),
    note: notes[ext] || '',
  }));
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(value >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
}
