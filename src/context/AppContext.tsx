import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  AppearanceSettings,
  AudioSettings,
  ImportSummary,
  LyricsSettings,
  MediaTrack,
  NavTab,
  OnlineSettings,
  PlaybackEngineType,
  Playlist,
  RepeatMode,
  SmartPlaylistRule,
  ThemePresetId,
  VideoItem,
  VideoSettings,
} from '../types/media';
import { DEFAULT_SETTINGS, SMART_PLAYLISTS, THEME_PRESETS } from '../services/defaults';
import {
  clearAllData,
  deleteDirectoryRecord,
  deletePlaylist as dbDeletePlaylist,
  deleteTrack as dbDeleteTrack,
  deleteVideo as dbDeleteVideo,
  getAllDirectoryRecords,
  getAllPlaylists,
  getAllTracks,
  getAllVideos,
  loadMetaFlag,
  loadPlaybackState,
  loadSearchHistory,
  loadSettings,
  putPlaylist,
  putTrack,
  putVideo,
  resolveMediaFile,
  saveDirectoryRecord,
  saveMetaFlag,
  savePlaybackState,
  saveSearchHistory,
  saveSettings,
  type SavedDirectoryRecord,
} from '../services/db';
import { audioEngine } from '../services/audioEngine';
import {
  entriesFromFileList,
  importMediaEntries,
  pickDirectoryViaFSAPIWithHandle,
  scanDirectoryHandle,
  type ImportedFileEntry,
} from '../services/mediaImporter';
import {
  clearDeferredPrompt,
  getDeferredPrompt,
  initGlobalInstallCapture,
  isStandaloneMode,
  subscribeAppInstalled,
  subscribeDeferredPrompt,
  type BeforeInstallPromptEvent,
} from '../services/pwaInstall';
import {
  checkNativeAccess,
  clearNativeThumbCache,
  deleteNativeMediaFile,
  fetchNativeThumbnail,
  getNativePlaybackState,
  isNativeAndroid,
  nativePause,
  nativePlayTrack,
  nativeResume,
  nativeSeek,
  nativeSetSpeed,
  nativeSetVolume,
  registerBackHandler,
  requestNativeAccess,
  scanNativeDeviceMedia,
  syncNativeLibrary,
  syncNativePlayback,
  type NativePermissionResult,
} from '../services/nativeMedia';
import type { DeleteTarget } from '../components/ConfirmDeleteModal';
import { t } from '../i18n/translations';

export type { BeforeInstallPromptEvent };

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface ImportProgress {
  active: boolean;
  current: number;
  total: number;
  fileName: string;
}

interface AppContextValue {
  ready: boolean;
  settings: AppSettings;
  resolvedTheme: 'dark' | 'light' | 'amoled';
  tracks: MediaTrack[];
  videos: VideoItem[];
  customPlaylists: Playlist[];
  allPlaylists: Playlist[];
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  musicSubTabHint: 'songs' | 'albums' | 'artists' | 'folders' | 'genres' | 'duplicates';
  setMusicSubTabHint: (tab: 'songs' | 'albums' | 'artists' | 'folders' | 'genres' | 'duplicates') => void;
  playlistSelectHint: string | null;
  setPlaylistSelectHint: (id: string | null) => void;
  linkedFolders: SavedDirectoryRecord[];
  foldersNeedingPermission: string[];
  isNativeApp: boolean;
  nativePermission: NativePermissionResult | null;
  scanningDevice: boolean;
  requestAndScanDeviceMedia: () => Promise<boolean>;
  rescanDeviceMedia: (silent?: boolean) => Promise<void>;
  hydrateTrackArtwork: (track: MediaTrack) => Promise<void>;
  hydrateVideoThumbnail: (video: VideoItem) => Promise<void>;
  welcomeOpen: boolean;
  dismissWelcome: () => void;
  openWelcome: () => void;
  installGuideOpen: boolean;
  setInstallGuideOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  searchHistory: string[];
  addSearchHistory: (q: string) => void;
  clearSearchHistory: () => void;

  // Player state
  currentTrack: MediaTrack | null;
  queueIds: string[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeat: RepeatMode;
  playbackRate: number;
  engineType: PlaybackEngineType;
  playerOpen: boolean;
  setPlayerOpen: (open: boolean) => void;
  sleepTimerEndsAt: number | null;
  sleepEndOfTrack: boolean;
  setSleepTimer: (minutes: number | null, endOfTrack?: boolean) => void;

  // Active Video
  activeVideo: VideoItem | null;
  openVideo: (video: VideoItem) => void;
  closeVideo: () => void;

  // Modals
  importModalOpen: boolean;
  setImportModalOpen: (open: boolean) => void;
  importModeHint: 'auto' | 'audio' | 'video';
  openImportModal: (mode?: 'auto' | 'audio' | 'video') => void;
  importProgress: ImportProgress;
  searchModalOpen: boolean;
  setSearchModalOpen: (open: boolean) => void;
  editingTrack: MediaTrack | null;
  setEditingTrack: (track: MediaTrack | null) => void;
  addToPlaylistTrack: MediaTrack | null;
  setAddToPlaylistTrack: (track: MediaTrack | null) => void;
  addToPlaylistVideo: VideoItem | null;
  setAddToPlaylistVideo: (video: VideoItem | null) => void;
  deleteTarget: DeleteTarget | null;
  deletingMedia: boolean;
  requestDeleteTrack: (track: MediaTrack) => void;
  requestDeleteVideo: (video: VideoItem) => void;
  cancelDeleteTarget: () => void;
  confirmDeleteTarget: () => Promise<void>;
  eqModalOpen: boolean;
  setEqModalOpen: (open: boolean) => void;

  // Playback actions
  playTrack: (track: MediaTrack, newQueue?: MediaTrack[], openFullPlayer?: boolean) => Promise<void>;
  togglePlay: () => Promise<void>;
  playNext: () => Promise<void>;
  playPrev: () => Promise<void>;
  seekTo: (time: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setPlaybackSpeed: (rate: number) => void;
  addToQueue: (track: MediaTrack) => void;
  playNextInQueue: (track: MediaTrack) => void;
  removeFromQueue: (trackId: string) => void;
  moveInQueue: (fromIdx: number, toIdx: number) => void;
  clearQueue: () => void;

  // Library actions
  importEntries: (entries: ImportedFileEntry[], mode?: 'auto' | 'audio' | 'video', skipExistingByNameSize?: boolean) => Promise<ImportSummary>;
  importFromFiles: (files: FileList | File[], mode?: 'auto' | 'audio' | 'video') => Promise<ImportSummary>;
  importFromFolderFSAPI: (mode?: 'auto' | 'audio' | 'video') => Promise<ImportSummary | null>;
  linkAndScanFolder: (mode?: 'auto' | 'audio' | 'video') => Promise<ImportSummary | null>;
  rescanLinkedFolders: (requestPermission?: boolean) => Promise<number>;
  removeLinkedFolder: (id: string) => Promise<void>;
  toggleFavoriteTrack: (trackId: string) => Promise<void>;
  updateTrackInfo: (track: MediaTrack) => Promise<void>;
  deleteTrack: (trackId: string) => Promise<void>;
  removeDuplicates: () => Promise<number>;

  // Video actions
  updateVideo: (video: VideoItem) => Promise<void>;
  toggleFavoriteVideo: (videoId: string) => Promise<void>;
  toggleHiddenVideo: (videoId: string) => Promise<void>;
  deleteVideo: (videoId: string) => Promise<void>;

  // Playlist actions
  getSmartTracks: (rule: SmartPlaylistRule) => MediaTrack[];
  createPlaylist: (name: string, description?: string) => Promise<Playlist>;
  renamePlaylist: (id: string, name: string, description?: string) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  addVideoToPlaylist: (playlistId: string, videoId: string) => Promise<void>;
  removeVideoFromPlaylist: (playlistId: string, videoId: string) => Promise<void>;
  reorderPlaylistTracks: (playlistId: string, trackIds: string[]) => Promise<void>;

  // Settings actions
  updateAppearance: (patch: Partial<AppearanceSettings>) => void;
  applyThemePreset: (presetId: ThemePresetId) => void;
  updateAudio: (patch: Partial<AudioSettings>) => void;
  updateVideoSettings: (patch: Partial<VideoSettings>) => void;
  updateLyricsSettings: (patch: Partial<LyricsSettings>) => void;
  updateOnlineSettings: (patch: Partial<OnlineSettings>) => void;
  setLanguage: (lang: 'en' | 'ar') => void;
  setCacheOfflineCopies: (val: boolean) => void;
  wipeAllData: () => Promise<void>;
  reloadFromDB: () => Promise<void>;

  // PWA & Utils
  installPrompt: BeforeInstallPromptEvent | null;
  triggerInstall: () => Promise<void>;
  isInstalled: boolean;
  isOnline: boolean;
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage['tone']) => void;
  tr: (key: string) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

function hexToRgbString(hex: string): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return '255, 106, 61';
  return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)').matches : true
  );
  const [tracks, setTracks] = useState<MediaTrack[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [customPlaylists, setCustomPlaylists] = useState<Playlist[]>([]);
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [musicSubTabHint, setMusicSubTabHint] = useState<'songs' | 'albums' | 'artists' | 'folders' | 'genres' | 'duplicates'>('songs');
  const [playlistSelectHint, setPlaylistSelectHint] = useState<string | null>(null);
  const [linkedFolders, setLinkedFolders] = useState<SavedDirectoryRecord[]>([]);
  const [foldersNeedingPermission, setFoldersNeedingPermission] = useState<string[]>([]);
  const [isNativeApp] = useState<boolean>(() => isNativeAndroid());
  const [nativePermission, setNativePermission] = useState<NativePermissionResult | null>(null);
  const [scanningDevice, setScanningDevice] = useState<boolean>(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHistory, setSearchHistory] = useState<string[]>([]);

  const [currentTrackId, setCurrentTrackId] = useState<string | null>(null);
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<RepeatMode>('off');
  const [playbackRate, setPlaybackRate] = useState(1);
  const [engineType, setEngineType] = useState<PlaybackEngineType>('native-html5');
  const [playerOpen, setPlayerOpen] = useState(false);

  const [sleepTimerEndsAt, setSleepTimerEndsAt] = useState<number | null>(null);
  const [sleepEndOfTrack, setSleepEndOfTrack] = useState(false);

  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importModeHint, setImportModeHint] = useState<'auto' | 'audio' | 'video'>('auto');
  const [importProgress, setImportProgress] = useState<ImportProgress>({
    active: false,
    current: 0,
    total: 0,
    fileName: '',
  });
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [editingTrack, setEditingTrack] = useState<MediaTrack | null>(null);
  const [addToPlaylistTrack, setAddToPlaylistTrack] = useState<MediaTrack | null>(null);
  const [addToPlaylistVideo, setAddToPlaylistVideo] = useState<VideoItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [deletingMedia, setDeletingMedia] = useState(false);
  const [eqModalOpen, setEqModalOpen] = useState(false);

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    getDeferredPrompt()
  );
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(getDeferredPrompt());
  const [isInstalled, setIsInstalled] = useState<boolean>(() => isStandaloneMode());
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toastSeq = useRef(0);
  const notify = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3400);
  }, []);

  const currentTrack = useMemo(
    () => tracks.find((tr) => tr.id === currentTrackId) || null,
    [tracks, currentTrackId]
  );

  // Refs for latest state inside audio callbacks
  const stateRef = useRef({
    tracks,
    queueIds,
    currentTrackId,
    shuffle,
    repeat,
    sleepEndOfTrack,
    isPlaying,
    currentTime,
    playbackRate,
    settings,
  });
  useEffect(() => {
    stateRef.current = {
      tracks,
      queueIds,
      currentTrackId,
      shuffle,
      repeat,
      sleepEndOfTrack,
      isPlaying,
      currentTime,
      playbackRate,
      settings,
    };
  }, [tracks, queueIds, currentTrackId, shuffle, repeat, sleepEndOfTrack, isPlaying, currentTime, playbackRate, settings]);

  const resolvedTheme: 'dark' | 'light' | 'amoled' =
    settings.appearance.theme === 'auto'
      ? (systemDark ? 'dark' : 'light')
      : settings.appearance.theme;

  // Apply theme, preset, accent, dynamic colors, font scale, animations, RTL
  useEffect(() => {
    const root = document.documentElement;
    const presetId = settings.appearance.themePreset || 'neon-pulse';
    const presetMeta = THEME_PRESETS.find((p) => p.id === presetId) || THEME_PRESETS[0];

    root.setAttribute('data-theme', presetId);
    root.classList.toggle('dark', resolvedTheme === 'dark' || resolvedTheme === 'amoled');
    root.classList.toggle('amoled', resolvedTheme === 'amoled');
    root.dir = settings.language === 'ar' ? 'rtl' : 'ltr';
    root.lang = settings.language;

    const { accentColor, dynamicArtworkColors, fontSize, animationIntensity } = settings.appearance;
    const activeAccent =
      dynamicArtworkColors && currentTrack?.dominantColors?.[0]
        ? currentTrack.dominantColors[0]
        : accentColor;
    root.style.setProperty('--accent', activeAccent);
    root.style.setProperty('--accent-rgb', hexToRgbString(activeAccent));
    if (currentTrack?.dominantColors) {
      root.style.setProperty('--dynamic-1', currentTrack.dominantColors[0]);
      root.style.setProperty('--dynamic-2', currentTrack.dominantColors[1]);
      root.style.setProperty('--dynamic-3', currentTrack.dominantColors[2]);
    } else {
      root.style.setProperty('--dynamic-1', presetMeta.accentHex);
      root.style.setProperty('--dynamic-2', presetMeta.accent2Hex);
      root.style.setProperty('--dynamic-3', presetMeta.accent3Hex);
    }

    const fontMap = { sm: '0.92', md: '1', lg: '1.08', xl: '1.16' };
    root.style.setProperty('--font-scale', fontMap[fontSize]);

    root.classList.toggle('anim-off', animationIntensity === 'off');
    root.classList.toggle('anim-subtle', animationIntensity === 'subtle');

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const themeHex =
        resolvedTheme === 'amoled'
          ? '#000000'
          : resolvedTheme === 'light'
            ? (presetMeta.isLight ? presetMeta.bgHex : '#F4F5F8')
            : (!presetMeta.isLight ? presetMeta.bgHex : '#090B12');
      metaTheme.setAttribute('content', themeHex);
    }
  }, [resolvedTheme, settings.appearance, settings.language, currentTrack]);

  // Listen to system dark mode, online/offline, standalone display-mode, and global PWA install prompt
  useEffect(() => {
    initGlobalInstallCapture();

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMq = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onMq);

    const standaloneMq = window.matchMedia('(display-mode: standalone)');
    const updateStandalone = () => setIsInstalled(isStandaloneMode());
    updateStandalone();
    standaloneMq.addEventListener('change', updateStandalone);

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    // Hydrate any beforeinstallprompt captured before React mounted
    const existingPrompt = getDeferredPrompt();
    if (existingPrompt) {
      deferredPromptRef.current = existingPrompt;
      setInstallPrompt(existingPrompt);
    }

    const unsubPrompt = subscribeDeferredPrompt((prompt) => {
      deferredPromptRef.current = prompt;
      setInstallPrompt(prompt);
    });

    const unsubInstalled = subscribeAppInstalled(() => {
      deferredPromptRef.current = null;
      setInstallPrompt(null);
      const nowStandalone = isStandaloneMode();
      setIsInstalled(nowStandalone);
      notify(
        nowStandalone
          ? 'Aura installed and running in standalone mode!'
          : 'Aura installed! Launch it from your home screen.',
        'success'
      );
    });

    // Handle shortcut query param ?tab=...
    const tabParam = new URLSearchParams(window.location.search).get('tab') as NavTab | null;
    if (tabParam && ['home', 'music', 'videos', 'playlists', 'settings'].includes(tabParam)) {
      setActiveTab(tabParam);
    }

    return () => {
      mq.removeEventListener('change', onMq);
      standaloneMq.removeEventListener('change', updateStandalone);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsubPrompt();
      unsubInstalled();
    };
  }, [notify]);

  const reloadFromDB = useCallback(async () => {
    const [loadedSettings, loadedTracks, loadedVideos, loadedPlaylists, loadedHistory, savedPlayback, savedDirs] =
      await Promise.all([
        loadSettings(),
        getAllTracks(),
        getAllVideos(),
        getAllPlaylists(),
        loadSearchHistory(),
        loadPlaybackState(),
        getAllDirectoryRecords(),
      ]);
    setSettings(loadedSettings);
    audioEngine.applySettings(loadedSettings.audio);
    setTracks(loadedTracks.sort((a, b) => b.dateAdded - a.dateAdded));
    setVideos(loadedVideos.sort((a, b) => b.dateAdded - a.dateAdded));
    setCustomPlaylists(loadedPlaylists.sort((a, b) => b.updatedAt - a.updatedAt));
    setSearchHistory(loadedHistory);
    setLinkedFolders(savedDirs);

    if (isNativeAndroid()) {
      const artworkFixApplied = await loadMetaFlag<boolean>('artworkFixV23');
      if (!artworkFixApplied) {
        clearNativeThumbCache();
        for (const tr of loadedTracks) {
          if (tr.id.startsWith('nat-trk-')) tr.artwork = undefined;
        }
        await saveMetaFlag('artworkFixV23', true).catch(() => {});
      }
      const perm = await checkNativeAccess();
      setNativePermission(perm);
      if (perm.granted) {
        setScanningDevice(true);
        try {
          const scanned = await scanNativeDeviceMedia(loadedTracks, loadedVideos);
          setTracks(scanned.tracks);
          setVideos(scanned.videos);
          setWelcomeOpen(false);
        } catch {
          // ignore scan error
        } finally {
          setScanningDevice(false);
        }
      } else {
        // Only open permission prompt when needed; never show a blocking splash screen
        setWelcomeOpen(true);
      }
      // If background service is ALREADY playing after app relaunch, attach UI state instantly
      const liveNative = await getNativePlaybackState();
      if (liveNative?.serviceActive && liveNative.id) {
        setCurrentTrackId(liveNative.id);
        setIsPlaying(liveNative.isPlaying);
        setCurrentTime(liveNative.position || 0);
        if (liveNative.duration > 0) setDuration(liveNative.duration);
      }
    }

    // Check saved directory handles for auto-refresh (silent if already granted)
    if (savedDirs.length > 0) {
      const needingPerm: string[] = [];
      for (const rec of savedDirs) {
        try {
          const scan = await scanDirectoryHandle(rec.handle, false);
          if (scan.permission === 'granted') {
            if (scan.entries.length > 0) {
              const res = await importMediaEntries(scan.entries, {
                mode: 'auto',
                cacheOffline: loadedSettings.cacheOfflineCopies,
                existingTracks: loadedTracks,
                existingVideos: loadedVideos,
                skipExistingByNameSize: true,
              });
              if (res.tracks.length > 0) {
                setTracks((prev) => [...res.tracks, ...prev]);
              }
              if (res.videos.length > 0) {
                setVideos((prev) => [...res.videos, ...prev]);
              }
              const updatedRec = { ...rec, lastScannedAt: Date.now(), fileCount: scan.entries.length };
              await saveDirectoryRecord(updatedRec);
              setLinkedFolders((prev) => prev.map((d) => (d.id === updatedRec.id ? updatedRec : d)));
            }
          } else {
            needingPerm.push(rec.id);
          }
        } catch {
          needingPerm.push(rec.id);
        }
      }
      setFoldersNeedingPermission(needingPerm);
    }

    if (savedPlayback && loadedSettings.audio.resumeOnLoad) {
      const validIds = new Set(loadedTracks.map((tr) => tr.id));
      const restoredQueue = savedPlayback.queueIds.filter((id) => validIds.has(id));
      setQueueIds(restoredQueue);
      setShuffle(savedPlayback.shuffle);
      setRepeat(savedPlayback.repeat);
      setPlaybackRate(savedPlayback.playbackRate || 1);
      audioEngine.setPlaybackRate(savedPlayback.playbackRate || 1);

      if (savedPlayback.currentTrackId && validIds.has(savedPlayback.currentTrackId)) {
        const track = loadedTracks.find((tr) => tr.id === savedPlayback.currentTrackId);
        if (track) {
          setCurrentTrackId(track.id);
          setCurrentTime(savedPlayback.currentTime || 0);
          setDuration(track.duration || 0);
          // Preload silently if native or cached offline
          if (track.nativeUrl) {
            audioEngine.loadAndPlayUrl(track, track.nativeUrl, savedPlayback.currentTime || 0, false).catch(() => {});
          } else if (track.hasOfflineCopy) {
            resolveMediaFile(track.id).then((blob) => {
              if (blob) {
                audioEngine.loadAndPlay(track, blob, savedPlayback.currentTime || 0, false).catch(() => {});
              }
            });
          }
        }
      }
    }
    setReady(true);
  }, []);

  useEffect(() => {
    reloadFromDB();
  }, [reloadFromDB]);

  // Persist settings on change
  useEffect(() => {
    if (!ready) return;
    saveSettings(settings).catch(() => {});
    audioEngine.applySettings(settings.audio);
    if (isNativeAndroid()) nativeSetVolume(settings.audio.volume);
  }, [settings, ready]);

  // Persist playback state periodically
  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(() => {
      savePlaybackState({
        currentTrackId,
        queueIds,
        currentTime,
        shuffle,
        repeat,
        playbackRate,
        updatedAt: Date.now(),
      }).catch(() => {});
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [ready, currentTrackId, queueIds, Math.floor(currentTime / 3), shuffle, repeat, playbackRate]);

  // Sleep timer interval
  useEffect(() => {
    if (!sleepTimerEndsAt) return;
    const interval = window.setInterval(() => {
      const remaining = sleepTimerEndsAt - Date.now();
      if (remaining <= 0) {
        audioEngine.pause();
        setSleepTimerEndsAt(null);
        notify('Sleep timer finished — playback paused.', 'info');
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [sleepTimerEndsAt, notify]);

  const playTrackInternal = useCallback(
    async (track: MediaTrack, newQueue?: MediaTrack[], openFullPlayer = false) => {
      // Pause active video if playing
      setActiveVideo(null);

      if (newQueue) {
        setQueueIds(newQueue.map((item) => item.id));
      } else if (!stateRef.current.queueIds.includes(track.id)) {
        setQueueIds((prev) => [track.id, ...prev]);
      }

      setCurrentTrackId(track.id);
      setCurrentTime(0);
      setDuration(track.duration || 0);
      if (openFullPlayer) setPlayerOpen(true);

      let ok = false;
      if (isNativeAndroid() && (track.nativeContentUri || track.nativeDataPath)) {
        // Decoupled Primary Native Service — keeps playing even when user swipes Aura from Recents!
        audioEngine.stopAndClear();
        ok = await nativePlayTrack({
          id: track.id,
          title: track.title,
          artist: track.artist,
          album: track.album,
          contentUri: track.nativeContentUri,
          dataPath: track.nativeDataPath,
          duration: track.duration || 0,
          favorite: Boolean(track.favorite),
          artwork: track.artwork || '',
          startPosition: 0,
          autoPlay: true,
        });
        if (ok) setIsPlaying(true);
      } else if (track.nativeUrl) {
        ok = await audioEngine.loadAndPlayUrl(track, track.nativeUrl, 0, true);
      } else {
        const file = await resolveMediaFile(track.id);
        if (!file) {
          notify(
            `"${track.title}" is no longer accessible on this device.`,
            'error'
          );
          return;
        }
        ok = await audioEngine.loadAndPlay(track, file, 0, true);
      }

      if (ok) {
        const updated: MediaTrack = {
          ...track,
          playCount: track.playCount + 1,
          lastPlayed: Date.now(),
        };
        setTracks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        putTrack(updated).catch(() => {});
      }
    },
    [notify]
  );

  const playNextInternal = useCallback(
    async (fromEnded = false) => {
      const st = stateRef.current;
      if (fromEnded && st.sleepEndOfTrack) {
        setSleepEndOfTrack(false);
        audioEngine.pause();
        notify('Sleep timer finished at end of track.', 'info');
        return;
      }
      if (fromEnded && st.repeat === 'one' && st.currentTrackId) {
        audioEngine.seek(0);
        await audioEngine.play();
        return;
      }
      const poolIds = st.queueIds.length > 0 ? st.queueIds : st.tracks.map((tr) => tr.id);
      if (poolIds.length === 0) return;

      const curIdx = st.currentTrackId ? poolIds.indexOf(st.currentTrackId) : -1;
      let nextIdx = curIdx + 1;
      if (st.shuffle && poolIds.length > 1) {
        do {
          nextIdx = Math.floor(Math.random() * poolIds.length);
        } while (nextIdx === curIdx);
      } else if (nextIdx >= poolIds.length) {
        if (st.repeat === 'all' || !fromEnded) nextIdx = 0;
        else {
          audioEngine.pause();
          return;
        }
      }
      const nextTrack = st.tracks.find((tr) => tr.id === poolIds[nextIdx]);
      if (nextTrack) {
        await playTrackInternal(nextTrack);
      }
    },
    [playTrackInternal, notify]
  );

  const playPrevInternal = useCallback(async () => {
    const st = stateRef.current;
    const curPos = isNativeAndroid() ? st.currentTime : audioEngine.getCurrentTime();
    if (curPos > 3) {
      if (isNativeAndroid()) nativeSeek(0);
      else audioEngine.seek(0);
      setCurrentTime(0);
      return;
    }
    const poolIds = st.queueIds.length > 0 ? st.queueIds : st.tracks.map((tr) => tr.id);
    if (poolIds.length === 0) return;
    const curIdx = st.currentTrackId ? poolIds.indexOf(st.currentTrackId) : 0;
    const prevIdx = curIdx <= 0 ? poolIds.length - 1 : curIdx - 1;
    const prevTrack = st.tracks.find((tr) => tr.id === poolIds[prevIdx]);
    if (prevTrack) {
      await playTrackInternal(prevTrack);
    }
  }, [playTrackInternal]);

  const togglePlay = useCallback(async () => {
    const st = stateRef.current;
    if (!st.currentTrackId) {
      if (st.tracks.length > 0) {
        await playTrackInternal(st.tracks[0], st.tracks, false);
      }
      return;
    }
    if (isNativeAndroid()) {
      const track = st.tracks.find((tr) => tr.id === st.currentTrackId);
      if (track && (track.nativeContentUri || track.nativeDataPath)) {
        if (st.isPlaying) {
          nativePause();
          setIsPlaying(false);
        } else {
          const live = await getNativePlaybackState();
          if (live?.serviceActive && live.id === track.id) {
            nativeResume();
            setIsPlaying(true);
          } else {
            await nativePlayTrack({
              id: track.id,
              title: track.title,
              artist: track.artist,
              album: track.album,
              contentUri: track.nativeContentUri,
              dataPath: track.nativeDataPath,
              duration: track.duration || 0,
              favorite: Boolean(track.favorite),
              artwork: track.artwork || '',
              startPosition: st.currentTime || 0,
              autoPlay: true,
            });
            setIsPlaying(true);
          }
        }
        return;
      }
    }
    if (st.isPlaying) {
      audioEngine.pause();
    } else {
      // If audio element has no src loaded yet (after reload), load current track first
      if (audioEngine.getDuration() === 0) {
        const track = st.tracks.find((tr) => tr.id === st.currentTrackId);
        if (track) {
          if (track.nativeUrl) {
            await audioEngine.loadAndPlayUrl(track, track.nativeUrl, st.currentTime, true);
            return;
          }
          const file = await resolveMediaFile(track.id);
          if (file) {
            await audioEngine.loadAndPlay(track, file, st.currentTime, true);
            return;
          }
          notify(`"${track.title}" is no longer accessible on this device.`, 'error');
          return;
        }
      }
      await audioEngine.play();
    }
  }, [playTrackInternal, notify]);

  // Connect audioEngine callbacks once
  useEffect(() => {
    audioEngine.init({
      onTimeUpdate: (time) => setCurrentTime(time),
      onDurationChange: (dur) => {
        setDuration(dur);
        const id = stateRef.current.currentTrackId;
        if (id && dur > 0) {
          setTracks((prev) =>
            prev.map((tr) => {
              if (tr.id === id && Math.abs(tr.duration - dur) > 1) {
                const updated = { ...tr, duration: dur };
                putTrack(updated).catch(() => {});
                return updated;
              }
              return tr;
            })
          );
        }
      },
      onEnded: () => {
        playNextInternal(true);
      },
      onPlayStateChange: (playing) => setIsPlaying(playing),
      onEngineChange: (engine) => setEngineType(engine),
      onError: (msg) => notify(msg, 'error'),
      onMediaAction: (action, seekTime) => {
        if (action === 'play') togglePlay();
        else if (action === 'pause') audioEngine.pause();
        else if (action === 'next') playNextInternal(false);
        else if (action === 'prev') playPrevInternal();
        else if (action === 'seekbackward') audioEngine.seek(audioEngine.getCurrentTime() - 10);
        else if (action === 'seekforward') audioEngine.seek(audioEngine.getCurrentTime() + 10);
        else if (action === 'seekto' && seekTime !== undefined) audioEngine.seek(seekTime);
      },
    });
  }, [notify, playNextInternal, playPrevInternal, togglePlay]);

  const importEntries = useCallback(
    async (
      entries: ImportedFileEntry[],
      mode: 'auto' | 'audio' | 'video' = 'auto',
      skipExistingByNameSize = false
    ): Promise<ImportSummary> => {
      if (entries.length === 0) {
        return { addedTracks: 0, addedVideos: 0, duplicates: 0, skipped: 0, errors: [] };
      }
      setImportProgress({ active: true, current: 0, total: entries.length, fileName: '' });
      const res = await importMediaEntries(entries, {
        mode,
        cacheOffline: settings.cacheOfflineCopies,
        existingTracks: stateRef.current.tracks,
        existingVideos: videos,
        skipExistingByNameSize,
        onProgress: (current, total, fileName) =>
          setImportProgress({ active: true, current, total, fileName }),
      });
      setImportProgress({ active: false, current: 0, total: 0, fileName: '' });

      if (res.tracks.length > 0) {
        setTracks((prev) => [...res.tracks, ...prev]);
      }
      if (res.videos.length > 0) {
        setVideos((prev) => [...res.videos, ...prev]);
      }

      const parts: string[] = [];
      if (res.summary.addedTracks > 0) parts.push(`${res.summary.addedTracks} audio`);
      if (res.summary.addedVideos > 0) parts.push(`${res.summary.addedVideos} video`);
      if (res.summary.duplicates > 0) parts.push(`${res.summary.duplicates} duplicate(s) flagged`);
      if (parts.length > 0) {
        notify(`Imported ${parts.join(', ')}.`, 'success');
      } else if (!skipExistingByNameSize && res.summary.skipped > 0) {
        notify('No supported audio or video files found in selection.', 'info');
      }
      if (res.summary.errors.length > 0) {
        notify(res.summary.errors[0], 'error');
      }
      return res.summary;
    },
    [settings.cacheOfflineCopies, videos, notify]
  );

  const importFromFiles = useCallback(
    async (files: FileList | File[], mode: 'auto' | 'audio' | 'video' = 'auto') => {
      return await importEntries(entriesFromFileList(files), mode);
    },
    [importEntries]
  );

  const linkAndScanFolder = useCallback(
    async (mode: 'auto' | 'audio' | 'video' = 'auto') => {
      try {
        const { handle, entries } = await pickDirectoryViaFSAPIWithHandle();
        const id = `dir-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const record: SavedDirectoryRecord = {
          id,
          name: handle.name,
          addedAt: Date.now(),
          lastScannedAt: Date.now(),
          fileCount: entries.length,
          handle,
        };
        await saveDirectoryRecord(record);
        setLinkedFolders((prev) => [record, ...prev.filter((d) => d.name !== handle.name)]);
        setFoldersNeedingPermission((prev) => prev.filter((pid) => pid !== id));
        const summary = await importEntries(entries, mode, true);
        if (summary.addedTracks === 0 && summary.addedVideos === 0) {
          notify(`Linked "${handle.name}" — no new media files found.`, 'info');
        }
        return summary;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return null;
        notify(err instanceof Error ? err.message : 'Folder access failed.', 'error');
        return null;
      }
    },
    [importEntries, notify]
  );

  const importFromFolderFSAPI = useCallback(
    async (mode: 'auto' | 'audio' | 'video' = 'auto') => {
      return await linkAndScanFolder(mode);
    },
    [linkAndScanFolder]
  );

  const rescanLinkedFolders = useCallback(
    async (requestPermission = true) => {
      if (linkedFolders.length === 0) {
        notify('No linked folders yet. Grant folder access first.', 'info');
        return 0;
      }
      let totalAdded = 0;
      const stillNeeding: string[] = [];
      for (const rec of linkedFolders) {
        try {
          const scan = await scanDirectoryHandle(rec.handle, requestPermission);
          if (scan.permission === 'granted') {
            const summary = await importEntries(scan.entries, 'auto', true);
            totalAdded += summary.addedTracks + summary.addedVideos;
            const updated: SavedDirectoryRecord = {
              ...rec,
              lastScannedAt: Date.now(),
              fileCount: scan.entries.length,
            };
            await saveDirectoryRecord(updated);
            setLinkedFolders((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
          } else {
            stillNeeding.push(rec.id);
          }
        } catch {
          stillNeeding.push(rec.id);
        }
      }
      setFoldersNeedingPermission(stillNeeding);
      if (totalAdded === 0 && stillNeeding.length === 0) {
        notify('Library is up to date — no new files found.', 'success');
      } else if (stillNeeding.length > 0) {
        notify('Permission needed for one or more linked folders.', 'info');
      }
      return totalAdded;
    },
    [linkedFolders, importEntries, notify]
  );

  const removeLinkedFolder = useCallback(async (id: string) => {
    await deleteDirectoryRecord(id);
    setLinkedFolders((prev) => prev.filter((d) => d.id !== id));
    setFoldersNeedingPermission((prev) => prev.filter((pid) => pid !== id));
    notify('Linked folder removed.', 'info');
  }, [notify]);

  const dismissWelcome = useCallback(() => {
    setWelcomeOpen(false);
    saveMetaFlag('hasSeenWelcome', true).catch(() => {});
  }, []);

  const openWelcome = useCallback(() => {
    setWelcomeOpen(true);
  }, []);

  const toggleFavoriteTrack = useCallback(async (trackId: string) => {
    setTracks((prev) =>
      prev.map((tr) => {
        if (tr.id !== trackId) return tr;
        const updated = { ...tr, favorite: !tr.favorite };
        putTrack(updated).catch(() => {});
        return updated;
      })
    );
  }, []);

  const updateTrackInfo = useCallback(async (track: MediaTrack) => {
    setTracks((prev) => prev.map((tr) => (tr.id === track.id ? track : tr)));
    await putTrack(track);
    notify('Track metadata updated.', 'success');
  }, [notify]);

  const deleteTrack = useCallback(async (trackId: string) => {
    if (stateRef.current.currentTrackId === trackId) {
      audioEngine.stopAndClear();
      setCurrentTrackId(null);
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(false);
    }
    setTracks((prev) => prev.filter((tr) => tr.id !== trackId));
    setQueueIds((prev) => prev.filter((id) => id !== trackId));
    await dbDeleteTrack(trackId);
    notify('Track removed from library.', 'info');
  }, [notify]);

  const removeDuplicates = useCallback(async () => {
    const dups = stateRef.current.tracks.filter((tr) => tr.isDuplicateOf);
    for (const d of dups) {
      await dbDeleteTrack(d.id);
    }
    if (dups.length > 0) {
      const ids = new Set(dups.map((d) => d.id));
      setTracks((prev) => prev.filter((tr) => !ids.has(tr.id)));
      setQueueIds((prev) => prev.filter((id) => !ids.has(id)));
      notify(`Removed ${dups.length} duplicate track(s).`, 'success');
    } else {
      notify('No duplicates found.', 'info');
    }
    return dups.length;
  }, [notify]);

  const updateVideo = useCallback(async (video: VideoItem) => {
    setVideos((prev) => prev.map((v) => (v.id === video.id ? video : v)));
    await putVideo(video);
  }, []);

  const toggleFavoriteVideo = useCallback(async (videoId: string) => {
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== videoId) return v;
        const next = { ...v, favorite: !v.favorite };
        putVideo(next).catch(() => {});
        return next;
      })
    );
  }, []);

  const toggleHiddenVideo = useCallback(async (videoId: string) => {
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id !== videoId) return v;
        const next = { ...v, hidden: !v.hidden };
        putVideo(next).catch(() => {});
        notify(next.hidden ? 'Video hidden from main library.' : 'Video restored to library.', 'info');
        return next;
      })
    );
  }, [notify]);

  const deleteVideo = useCallback(async (videoId: string) => {
    if (activeVideo?.id === videoId) setActiveVideo(null);
    setVideos((prev) => prev.filter((v) => v.id !== videoId));
    await dbDeleteVideo(videoId);
    notify('Video removed.', 'info');
  }, [activeVideo, notify]);

  const getSmartTracks = useCallback(
    (rule: SmartPlaylistRule): MediaTrack[] => {
      switch (rule) {
        case 'favorites':
          return tracks.filter((tr) => tr.favorite);
        case 'most-played':
          return [...tracks].filter((tr) => tr.playCount > 0).sort((a, b) => b.playCount - a.playCount);
        case 'recently-added':
          return [...tracks].sort((a, b) => b.dateAdded - a.dateAdded).slice(0, 30);
        case 'recently-played':
          return [...tracks].filter((tr) => tr.lastPlayed).sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0));
        case 'opus-lossless':
          return tracks.filter((tr) => ['opus', 'flac', 'wav', 'alac', 'aiff', 'aif'].includes(tr.extension.toLowerCase()));
        case 'unplayed':
          return tracks.filter((tr) => tr.playCount === 0);
        default:
          return [];
      }
    },
    [tracks]
  );

  const allPlaylists = useMemo<Playlist[]>(() => {
    const smart = SMART_PLAYLISTS.map((sp) => ({
      ...sp,
      trackIds: sp.smartRule ? getSmartTracks(sp.smartRule).map((tr) => tr.id) : [],
    }));
    return [...smart, ...customPlaylists];
  }, [customPlaylists, getSmartTracks]);

  const createPlaylist = useCallback(async (name: string, description = ''): Promise<Playlist> => {
    const pl: Playlist = {
      id: `pl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim() || 'Untitled Playlist',
      description: description.trim(),
      trackIds: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setCustomPlaylists((prev) => [pl, ...prev]);
    await putPlaylist(pl);
    notify(`Created playlist "${pl.name}"`, 'success');
    return pl;
  }, [notify]);

  const renamePlaylist = useCallback(async (id: string, name: string, description?: string) => {
    setCustomPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, name: name.trim() || p.name, description: description ?? p.description, updatedAt: Date.now() };
        putPlaylist(next).catch(() => {});
        return next;
      })
    );
  }, []);

  const deletePlaylist = useCallback(async (id: string) => {
    setCustomPlaylists((prev) => prev.filter((p) => p.id !== id));
    await dbDeletePlaylist(id);
    notify('Playlist deleted.', 'info');
  }, [notify]);

  const addTrackToPlaylist = useCallback(async (playlistId: string, trackId: string) => {
    setCustomPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== playlistId) return p;
        if (p.trackIds.includes(trackId)) {
          notify('Already in this playlist.', 'info');
          return p;
        }
        const next = { ...p, trackIds: [...p.trackIds, trackId], updatedAt: Date.now() };
        putPlaylist(next).catch(() => {});
        notify(`Added to "${p.name}"`, 'success');
        return next;
      })
    );
  }, [notify]);

  const removeTrackFromPlaylist = useCallback(async (playlistId: string, trackId: string) => {
    setCustomPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== playlistId) return p;
        const next = { ...p, trackIds: p.trackIds.filter((id) => id !== trackId), updatedAt: Date.now() };
        putPlaylist(next).catch(() => {});
        return next;
      })
    );
  }, []);

  const addVideoToPlaylist = useCallback(async (playlistId: string, videoId: string) => {
    setCustomPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== playlistId) return p;
        const cur = p.videoIds || [];
        if (cur.includes(videoId)) {
          notify('Already in this playlist.', 'info');
          return p;
        }
        const next = { ...p, videoIds: [...cur, videoId], updatedAt: Date.now() };
        putPlaylist(next).catch(() => {});
        notify(`Added video to "${p.name}"`, 'success');
        return next;
      })
    );
  }, [notify]);

  const removeVideoFromPlaylist = useCallback(async (playlistId: string, videoId: string) => {
    setCustomPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== playlistId) return p;
        const next = {
          ...p,
          videoIds: (p.videoIds || []).filter((id) => id !== videoId),
          updatedAt: Date.now(),
        };
        putPlaylist(next).catch(() => {});
        return next;
      })
    );
  }, []);

  const reorderPlaylistTracks = useCallback(async (playlistId: string, trackIds: string[]) => {
    setCustomPlaylists((prev) =>
      prev.map((p) => {
        if (p.id !== playlistId) return p;
        const next = { ...p, trackIds, updatedAt: Date.now() };
        putPlaylist(next).catch(() => {});
        return next;
      })
    );
  }, []);

  const openVideo = useCallback((video: VideoItem) => {
    audioEngine.pause();
    setPlayerOpen(false);
    setActiveVideo(video);
  }, []);

  const closeVideo = useCallback(() => setActiveVideo(null), []);

  const setSleepTimer = useCallback((minutes: number | null, endOfTrack = false) => {
    if (endOfTrack) {
      setSleepTimerEndsAt(null);
      setSleepEndOfTrack(true);
      notify('Sleep timer set: end of current track.', 'info');
      return;
    }
    setSleepEndOfTrack(false);
    if (!minutes) {
      setSleepTimerEndsAt(null);
      notify('Sleep timer cleared.', 'info');
    } else {
      setSleepTimerEndsAt(Date.now() + minutes * 60 * 1000);
      notify(`Sleep timer set for ${minutes} min.`, 'info');
    }
  }, [notify]);

  const addSearchHistory = useCallback((q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setSearchHistory((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 12);
      saveSearchHistory(next).catch(() => {});
      return next;
    });
  }, []);

  const clearSearchHistory = useCallback(() => {
    setSearchHistory([]);
    saveSearchHistory([]).catch(() => {});
  }, []);

  const triggerInstall = useCallback(async () => {
    if (isStandaloneMode()) {
      setIsInstalled(true);
      notify('Aura is already running as an installed app.', 'info');
      return;
    }

    const promptEvent = deferredPromptRef.current || getDeferredPrompt();
    if (!promptEvent) {
      setInstallGuideOpen(true);
      return;
    }

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      // Clear prompt unconditionally — BeforeInstallPromptEvent can only be used once
      deferredPromptRef.current = null;
      clearDeferredPrompt();
      setInstallPrompt(null);

      if (choice.outcome !== 'accepted') {
        setInstallGuideOpen(true);
      }
    } catch {
      deferredPromptRef.current = null;
      clearDeferredPrompt();
      setInstallPrompt(null);
      setInstallGuideOpen(true);
    }
  }, [notify]);

  const rescanDeviceMedia = useCallback(
    async (silent = false) => {
      if (!isNativeAndroid()) {
        if (!silent) {
          notify('Automatic device scanning works inside the Aura Android App (APK).', 'info');
        }
        return;
      }
      const perm = await checkNativeAccess();
      setNativePermission(perm);
      if (!perm.granted) {
        if (!silent) {
          setWelcomeOpen(true);
        }
        return;
      }
      setScanningDevice(true);
      try {
        const scanned = await scanNativeDeviceMedia(stateRef.current.tracks, videos);
        setTracks(scanned.tracks);
        setVideos(scanned.videos);
        if (!silent) {
          notify(
            `Found ${scanned.tracks.length} audio & ${scanned.videos.length} video file(s).`,
            'success'
          );
        }
      } catch {
        if (!silent) notify('Could not scan device media.', 'error');
      } finally {
        setScanningDevice(false);
      }
    },
    [videos, notify]
  );

  const requestAndScanDeviceMedia = useCallback(async (): Promise<boolean> => {
    if (!isNativeAndroid()) {
      setInstallGuideOpen(true);
      return false;
    }
    const perm = await requestNativeAccess();
    setNativePermission(perm);
    if (!perm.granted) {
      notify(
        perm.audio === 'denied' || perm.video === 'denied'
          ? 'Storage permission denied. Open App Settings to enable Audio & Video access.'
          : 'Please allow media access so Aura can load your songs and videos automatically.',
        'error'
      );
      return false;
    }
    setScanningDevice(true);
    try {
      const scanned = await scanNativeDeviceMedia(stateRef.current.tracks, videos);
      setTracks(scanned.tracks);
      setVideos(scanned.videos);
      setWelcomeOpen(false);
      saveMetaFlag('hasSeenWelcome', true).catch(() => {});
      notify(
        `Loaded ${scanned.tracks.length} audio & ${scanned.videos.length} video file(s).`,
        'success'
      );
      return true;
    } catch {
      notify('Media scan failed. Please try again.', 'error');
      return false;
    } finally {
      setScanningDevice(false);
    }
  }, [videos, notify]);

  const hydrateTrackArtwork = useCallback(async (track: MediaTrack) => {
    if (!track.nativeMediaId || track.artwork) return;
    const url = await fetchNativeThumbnail(
      track.nativeMediaId,
      'audio',
      track.albumId,
      track.nativeContentUri,
      track.album,
      track.nativeDataPath
    );
    if (url) {
      setTracks((prev) =>
        prev.map((t) => (t.id === track.id && !t.artwork ? { ...t, artwork: url } : t))
      );
    }
  }, []);

  const requestDeleteTrack = useCallback((track: MediaTrack) => {
    setDeleteTarget({
      type: 'audio',
      id: track.id,
      title: track.title,
      fileName: track.fileName,
      isNative: Boolean(track.nativeMediaId),
    });
  }, []);

  const requestDeleteVideo = useCallback((video: VideoItem) => {
    setDeleteTarget({
      type: 'video',
      id: video.id,
      title: video.title,
      fileName: video.fileName,
      isNative: Boolean(video.nativeMediaId),
    });
  }, []);

  const cancelDeleteTarget = useCallback(() => {
    if (!deletingMedia) setDeleteTarget(null);
  }, [deletingMedia]);

  const confirmDeleteTarget = useCallback(async () => {
    if (!deleteTarget) return;
    setDeletingMedia(true);
    try {
      if (deleteTarget.type === 'audio') {
        const track = stateRef.current.tracks.find((t) => t.id === deleteTarget.id);
        if (track?.nativeMediaId) {
          const res = await deleteNativeMediaFile({
            id: track.nativeMediaId,
            type: 'audio',
            contentUri: track.nativeContentUri,
            dataPath: track.nativeDataPath,
          });
          if (!res.deleted) {
            if (res.needsPermission) {
              notify('Storage write permission is required to delete files. Enable it in Android Settings.', 'error');
            } else if (res.cancelled) {
              notify('Deletion cancelled.', 'info');
            } else {
              notify(res.error || 'Could not delete audio file from device.', 'error');
            }
            return;
          }
        }
        await deleteTrack(deleteTarget.id);
        // Also strip from custom playlists
        setCustomPlaylists((prev) =>
          prev.map((p) => {
            if (!p.trackIds.includes(deleteTarget.id)) return p;
            const next = { ...p, trackIds: p.trackIds.filter((id) => id !== deleteTarget.id), updatedAt: Date.now() };
            putPlaylist(next).catch(() => {});
            return next;
          })
        );
      } else {
        const video = videos.find((v) => v.id === deleteTarget.id);
        if (video?.nativeMediaId) {
          const res = await deleteNativeMediaFile({
            id: video.nativeMediaId,
            type: 'video',
            contentUri: video.nativeContentUri,
            dataPath: video.nativeDataPath,
          });
          if (!res.deleted) {
            if (res.needsPermission) {
              notify('Storage write permission is required to delete files. Enable it in Android Settings.', 'error');
            } else if (res.cancelled) {
              notify('Deletion cancelled.', 'info');
            } else {
              notify(res.error || 'Could not delete video file from device.', 'error');
            }
            return;
          }
        }
        await deleteVideo(deleteTarget.id);
        setCustomPlaylists((prev) =>
          prev.map((p) => {
            if (!(p.videoIds || []).includes(deleteTarget.id)) return p;
            const next = { ...p, videoIds: (p.videoIds || []).filter((id) => id !== deleteTarget.id), updatedAt: Date.now() };
            putPlaylist(next).catch(() => {});
            return next;
          })
        );
      }
    } finally {
      setDeletingMedia(false);
      setDeleteTarget(null);
    }
  }, [deleteTarget, deleteTrack, deleteVideo, videos, notify]);

  const hydrateVideoThumbnail = useCallback(async (video: VideoItem) => {
    if (!video.nativeMediaId || video.thumbnail) return;
    const url = await fetchNativeThumbnail(
      video.nativeMediaId,
      'video',
      undefined,
      video.nativeContentUri
    );
    if (url) {
      setVideos((prev) =>
        prev.map((v) => (v.id === video.id && !v.thumbnail ? { ...v, thumbnail: url } : v))
      );
    }
  }, []);

  // Automatically refresh device media when returning to the app on Android APK
  useEffect(() => {
    if (!isNativeAndroid()) return;
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        rescanDeviceMedia(true).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [rescanDeviceMedia]);

  // Global Back-Button base stack (handles modals, players, tabs BEFORE exiting app!)
  const uiRef = useRef({
    activeVideo,
    playerOpen,
    searchModalOpen,
    eqModalOpen,
    editingTrack,
    addToPlaylistTrack,
    installGuideOpen,
    welcomeOpen,
    activeTab,
  });
  useEffect(() => {
    uiRef.current = {
      activeVideo,
      playerOpen,
      searchModalOpen,
      eqModalOpen,
      editingTrack,
      addToPlaylistTrack,
      installGuideOpen,
      welcomeOpen,
      activeTab,
    };
  }, [activeVideo, playerOpen, searchModalOpen, eqModalOpen, editingTrack, addToPlaylistTrack, installGuideOpen, welcomeOpen, activeTab]);

  useEffect(() => {
    // Low-priority fallback handler (registered first, checked last after page-specific sub-handlers)
    const unregisterTab = registerBackHandler(() => {
      if (uiRef.current.activeTab !== 'home') {
        setActiveTab('home');
        return true;
      }
      return false;
    });
    return unregisterTab;
  }, []);

  // Highest-priority overlay back handler whenever any modal or fullscreen player is open
  useEffect(() => {
    const anyOpen =
      Boolean(activeVideo) ||
      playerOpen ||
      searchModalOpen ||
      eqModalOpen ||
      Boolean(editingTrack) ||
      Boolean(addToPlaylistTrack) ||
      installGuideOpen ||
      welcomeOpen;
    if (!anyOpen) return;

    return registerBackHandler(() => {
      const u = uiRef.current;
      if (u.activeVideo) {
        setActiveVideo(null);
        return true;
      }
      if (u.editingTrack) {
        setEditingTrack(null);
        return true;
      }
      if (u.addToPlaylistTrack) {
        setAddToPlaylistTrack(null);
        return true;
      }
      if (u.eqModalOpen) {
        setEqModalOpen(false);
        return true;
      }
      if (u.searchModalOpen) {
        setSearchModalOpen(false);
        return true;
      }
      if (u.installGuideOpen) {
        setInstallGuideOpen(false);
        return true;
      }
      if (u.playerOpen) {
        setPlayerOpen(false);
        return true;
      }
      if (u.welcomeOpen) {
        dismissWelcome();
        return true;
      }
      return false;
    });
  }, [activeVideo, playerOpen, searchModalOpen, eqModalOpen, editingTrack, addToPlaylistTrack, installGuideOpen, welcomeOpen, dismissWelcome]);

  // Also wire PWA browser History back button cleanly
  useEffect(() => {
    if (isNativeAndroid()) return;
    if (typeof window === 'undefined') return;
    window.history.replaceState({ auraRoot: true }, '');
    const onPopState = () => {
      const handled = window.__auraHandleBack?.() ?? false;
      if (handled) {
        window.history.pushState({ auraGuard: true }, '');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (isNativeAndroid()) return;
    const isSubState =
      activeTab !== 'home' ||
      Boolean(activeVideo) ||
      playerOpen ||
      searchModalOpen ||
      eqModalOpen ||
      Boolean(editingTrack) ||
      Boolean(addToPlaylistTrack) ||
      installGuideOpen;
    if (isSubState) {
      window.history.pushState({ auraSub: true }, '');
    }
  }, [activeTab, activeVideo, playerOpen, searchModalOpen, eqModalOpen, editingTrack, addToPlaylistTrack, installGuideOpen]);

  // Sync library & playlists to Android native Widget / Lock Screen storage
  useEffect(() => {
    if (!isNativeAndroid() || !ready) return;
    syncNativeLibrary(allPlaylists, tracks);
  }, [allPlaylists, tracks, ready]);

  // Poll real playback state from AuraMediaService on native Android so UI ALWAYS matches
  // the real MediaPlayer (including after swipe-away & reopen, lock screen & widget changes).
  useEffect(() => {
    if (!isNativeAndroid()) return;
    let active = true;
    const tick = async () => {
      const live = await getNativePlaybackState();
      if (!active || !live || !live.serviceActive) return;
      if (live.id && live.id !== stateRef.current.currentTrackId) {
        setCurrentTrackId(live.id);
      }
      setIsPlaying(live.isPlaying);
      if (Number.isFinite(live.position)) setCurrentTime(live.position);
      if (live.duration > 0) setDuration(live.duration);
    };
    const timer = window.setInterval(tick, 600);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  // Push artwork/favorite metadata updates to AuraMediaService (never override real playing state)
  useEffect(() => {
    if (!isNativeAndroid() || !currentTrack) return;
    syncNativePlayback({
      id: currentTrack.id,
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album,
      contentUri: currentTrack.nativeContentUri,
      dataPath: currentTrack.nativeDataPath,
      duration: duration || currentTrack.duration || 0,
      position: currentTime,
      isPlaying,
      favorite: Boolean(currentTrack.favorite),
      artwork: currentTrack.artwork || '',
    });
  }, [currentTrack?.id, currentTrack?.favorite, currentTrack?.artwork]);

  // Handle commands dispatched from Android Lock Screen / Notification / Widget / Quick Tile
  useEffect(() => {
    if (!isNativeAndroid()) return;
    window.__auraNativeCommand = (cmd: string, value?: number | string) => {
      if (cmd === 'sync') {
        getNativePlaybackState().then((live) => {
          if (!live) return;
          if (live.id) setCurrentTrackId(live.id);
          setIsPlaying(live.isPlaying);
          if (Number.isFinite(live.position)) setCurrentTime(live.position);
          if (live.duration > 0) setDuration(live.duration);
        });
      } else if (cmd === 'play') togglePlay();
      else if (cmd === 'pause') {
        nativePause();
        setIsPlaying(false);
      } else if (cmd === 'next') playNextInternal(false);
      else if (cmd === 'prev') playPrevInternal();
      else if (cmd === 'seekto' && typeof value === 'number') {
        nativeSeek(value);
        setCurrentTime(value);
      } else if (cmd === 'favorite' && stateRef.current.currentTrackId) {
        toggleFavoriteTrack(stateRef.current.currentTrackId);
      } else if (cmd === 'playlist' && typeof value === 'string') {
        getNativePlaybackState().then((live) => {
          if (live?.id) {
            setCurrentTrackId(live.id);
            setIsPlaying(live.isPlaying);
          }
        });
      }
    };
    return () => {
      delete window.__auraNativeCommand;
    };
  }, [playNextInternal, playPrevInternal, toggleFavoriteTrack, togglePlay]);

  const wipeAllData = useCallback(async () => {
    audioEngine.stopAndClear();
    await clearAllData();
    setTracks([]);
    setVideos([]);
    setCustomPlaylists([]);
    setLinkedFolders([]);
    setFoldersNeedingPermission([]);
    setCurrentTrackId(null);
    setQueueIds([]);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setSettings(DEFAULT_SETTINGS);
    notify('All library data cleared.', 'info');
  }, [notify]);

  const value: AppContextValue = {
    ready,
    settings,
    resolvedTheme,
    tracks,
    videos,
    customPlaylists,
    allPlaylists,
    activeTab,
    setActiveTab,
    musicSubTabHint,
    setMusicSubTabHint,
    playlistSelectHint,
    setPlaylistSelectHint,
    linkedFolders,
    foldersNeedingPermission,
    isNativeApp,
    nativePermission,
    scanningDevice,
    requestAndScanDeviceMedia,
    rescanDeviceMedia,
    hydrateTrackArtwork,
    hydrateVideoThumbnail,
    welcomeOpen,
    dismissWelcome,
    openWelcome,
    installGuideOpen,
    setInstallGuideOpen,
    searchQuery,
    setSearchQuery,
    searchHistory,
    addSearchHistory,
    clearSearchHistory,
    currentTrack,
    queueIds,
    isPlaying,
    currentTime,
    duration,
    shuffle,
    repeat,
    playbackRate,
    engineType,
    playerOpen,
    setPlayerOpen,
    sleepTimerEndsAt,
    sleepEndOfTrack,
    setSleepTimer,
    activeVideo,
    openVideo,
    closeVideo,
    importModalOpen,
    setImportModalOpen,
    importModeHint,
    openImportModal: (mode = 'auto') => {
      setImportModeHint(mode);
      setImportModalOpen(true);
    },
    importProgress,
    searchModalOpen,
    setSearchModalOpen,
    editingTrack,
    setEditingTrack,
    addToPlaylistTrack,
    setAddToPlaylistTrack,
    addToPlaylistVideo,
    setAddToPlaylistVideo,
    deleteTarget,
    deletingMedia,
    requestDeleteTrack,
    requestDeleteVideo,
    cancelDeleteTarget,
    confirmDeleteTarget,
    eqModalOpen,
    setEqModalOpen,
    playTrack: playTrackInternal,
    togglePlay,
    playNext: () => playNextInternal(false),
    playPrev: playPrevInternal,
    seekTo: (time) => {
      if (isNativeAndroid()) nativeSeek(time);
      else audioEngine.seek(time);
      setCurrentTime(time);
    },
    toggleShuffle: () => setShuffle((s) => !s),
    cycleRepeat: () => setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')),
    setPlaybackSpeed: (rate) => {
      setPlaybackRate(rate);
      if (isNativeAndroid()) nativeSetSpeed(rate);
      else audioEngine.setPlaybackRate(rate);
    },
    addToQueue: (track) => {
      setQueueIds((prev) => (prev.includes(track.id) ? prev : [...prev, track.id]));
      notify(`Queued "${track.title}"`, 'info');
    },
    playNextInQueue: (track) => {
      setQueueIds((prev) => {
        const filtered = prev.filter((id) => id !== track.id);
        const curIdx = currentTrackId ? filtered.indexOf(currentTrackId) : -1;
        if (curIdx >= 0) {
          const next = [...filtered];
          next.splice(curIdx + 1, 0, track.id);
          return next;
        }
        return [track.id, ...filtered];
      });
      notify(`Playing "${track.title}" next`, 'success');
    },
    removeFromQueue: (trackId) => setQueueIds((prev) => prev.filter((id) => id !== trackId)),
    moveInQueue: (fromIdx, toIdx) => {
      setQueueIds((prev) => {
        const copy = [...prev];
        const [moved] = copy.splice(fromIdx, 1);
        copy.splice(toIdx, 0, moved);
        return copy;
      });
    },
    clearQueue: () => setQueueIds(currentTrackId ? [currentTrackId] : []),
    importEntries,
    importFromFiles,
    importFromFolderFSAPI,
    linkAndScanFolder,
    rescanLinkedFolders,
    removeLinkedFolder,
    toggleFavoriteTrack,
    updateTrackInfo,
    deleteTrack,
    removeDuplicates,
    updateVideo,
    toggleFavoriteVideo,
    toggleHiddenVideo,
    deleteVideo,
    getSmartTracks,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    addVideoToPlaylist,
    removeVideoFromPlaylist,
    reorderPlaylistTracks,
    updateAppearance: (patch) =>
      setSettings((s) => ({ ...s, appearance: { ...s.appearance, ...patch } })),
    applyThemePreset: (presetId) => {
      const preset = THEME_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setSettings((s) => ({
        ...s,
        appearance: {
          ...s.appearance,
          themePreset: preset.id,
          theme: preset.isLight ? 'light' : 'dark',
          accentColor: preset.accentHex,
          ...(preset.playerStyle ? { playerStyle: preset.playerStyle } : {}),
        },
      }));
    },
    updateAudio: (patch) =>
      setSettings((s) => ({ ...s, audio: { ...s.audio, ...patch } })),
    updateVideoSettings: (patch) =>
      setSettings((s) => ({ ...s, video: { ...s.video, ...patch } })),
    updateLyricsSettings: (patch) =>
      setSettings((s) => ({ ...s, lyrics: { ...s.lyrics, ...patch } })),
    updateOnlineSettings: (patch) =>
      setSettings((s) => ({ ...s, online: { ...s.online, ...patch } })),
    setLanguage: (language) => setSettings((s) => ({ ...s, language })),
    setCacheOfflineCopies: (cacheOfflineCopies) => setSettings((s) => ({ ...s, cacheOfflineCopies })),
    wipeAllData,
    reloadFromDB,
    installPrompt,
    triggerInstall,
    isInstalled,
    isOnline,
    toasts,
    notify,
    tr: (key) => t(settings.language, key),
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
