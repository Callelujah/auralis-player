import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Clock,
  Disc3,
  Download,
  Film,
  Heart,
  ListChecks,
  ListPlus,
  Loader2,
  Mic,
  Music2,
  Play,
  RefreshCw,
  Search,
  Settings,
  Sliders,
  SlidersHorizontal,
  Trash2,
  User,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { registerBackHandler } from '../services/nativeMedia';
import { useHorizontalSwipe } from '../hooks/useHorizontalSwipe';
import { Artwork } from '../components/Artwork';
import { TrackRow } from '../components/TrackRow';
import { formatBytes, formatDuration } from '../services/formatSupport';

type HomeTab = 'songs' | 'videos' | 'artists' | 'albums';
type SortKey = 'dateAdded' | 'title' | 'artist' | 'album' | 'duration' | 'fileSize';

export const HomePage: React.FC = () => {
  const {
    tracks,
    videos,
    playTrack,
    openVideo,
    setActiveTab,
    setMusicSubTabHint,
    setPlaylistSelectHint,
    setSearchModalOpen,
    setEqModalOpen,
    setAddToPlaylistVideo,
    requestDeleteVideo,
    toggleShuffle,
    isInstalled,
    isNativeApp,
    nativePermission,
    scanningDevice,
    requestAndScanDeviceMedia,
    rescanDeviceMedia,
    hydrateVideoThumbnail,
    installPrompt,
    triggerInstall,
    isOnline,
    notify,
    tr,
  } = useApp();

  const [homeTab, setHomeTab] = useState<HomeTab>('songs');
  const [sortBy, setSortBy] = useState<SortKey>('dateAdded');
  const [sortAsc, setSortAsc] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);

  const HOME_TABS: HomeTab[] = ['songs', 'videos', 'artists', 'albums'];
  const homeSwipe = useHorizontalSwipe({
    threshold: 64,
    edgeGuardPx: 30,
    onSwipeLeft: () => {
      const idx = HOME_TABS.indexOf(homeTab);
      const isRtl = document.documentElement.dir === 'rtl';
      const next = isRtl ? idx - 1 : idx + 1;
      if (next >= 0 && next < HOME_TABS.length) setHomeTab(HOME_TABS[next]);
    },
    onSwipeRight: () => {
      const idx = HOME_TABS.indexOf(homeTab);
      const isRtl = document.documentElement.dir === 'rtl';
      const next = isRtl ? idx + 1 : idx - 1;
      if (next >= 0 && next < HOME_TABS.length) setHomeTab(HOME_TABS[next]);
    },
  });

  // Android Back Button: close open menus -> return to Songs tab -> then let app minimize
  useEffect(() => {
    if (!quickMenuOpen && !sortMenuOpen && homeTab === 'songs') return;
    return registerBackHandler(() => {
      if (quickMenuOpen) {
        setQuickMenuOpen(false);
        return true;
      }
      if (sortMenuOpen) {
        setSortMenuOpen(false);
        return true;
      }
      if (homeTab !== 'songs') {
        setHomeTab('songs');
        return true;
      }
      return false;
    });
  }, [quickMenuOpen, sortMenuOpen, homeTab]);

  const sortedTracks = useMemo(() => {
    const list = [...tracks];
    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'title') cmp = a.title.localeCompare(b.title);
      else if (sortBy === 'artist') cmp = a.artist.localeCompare(b.artist);
      else if (sortBy === 'album') cmp = a.album.localeCompare(b.album);
      else if (sortBy === 'duration') cmp = a.duration - b.duration;
      else if (sortBy === 'fileSize') cmp = a.fileSize - b.fileSize;
      else cmp = a.dateAdded - b.dateAdded;
      return sortAsc ? cmp : -cmp;
    });
    return list;
  }, [tracks, sortBy, sortAsc]);

  const visibleVideos = useMemo(() => videos.filter((v) => !v.hidden), [videos]);

  const artists = useMemo(() => {
    const map = new Map<
      string,
      { name: string; artwork?: string; colors?: [string, string, string]; tracks: typeof tracks }
    >();
    for (const t of tracks) {
      const existing = map.get(t.artist);
      if (existing) {
        existing.tracks.push(t);
        if (!existing.artwork && t.artwork) existing.artwork = t.artwork;
      } else {
        map.set(t.artist, {
          name: t.artist,
          artwork: t.artwork,
          colors: t.dominantColors,
          tracks: [t],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  const albums = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        artist: string;
        artwork?: string;
        colors?: [string, string, string];
        tracks: typeof tracks;
      }
    >();
    for (const t of tracks) {
      const key = `${t.album}::${t.artist}`;
      const existing = map.get(key);
      if (existing) {
        existing.tracks.push(t);
        if (!existing.artwork && t.artwork) existing.artwork = t.artwork;
      } else {
        map.set(key, {
          name: t.album,
          artist: t.artist,
          artwork: t.artwork,
          colors: t.dominantColors,
          tracks: [t],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [tracks]);

  const hasRecentlyPlayed = useMemo(() => tracks.some((t) => Boolean(t.lastPlayed)), [tracks]);

  const handleShuffleAll = () => {
    if (sortedTracks.length === 0) {
      if (isNativeApp) {
        requestAndScanDeviceMedia();
      } else {
        triggerInstall();
      }
      return;
    }
    toggleShuffle();
    const randomTrack = sortedTracks[Math.floor(Math.random() * sortedTracks.length)];
    playTrack(randomTrack, sortedTracks, false);
  };

  const handleSortPick = (key: SortKey) => {
    if (sortBy === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortBy(key);
      setSortAsc(key === 'title' || key === 'artist' || key === 'album');
    }
    setSortMenuOpen(false);
  };

  const handleVoiceOrSearch = (e: React.MouseEvent) => {
    e.stopPropagation();
    const w = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        start: () => void;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        start: () => void;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
      };
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setSearchModalOpen(true);
      return;
    }
    try {
      const rec = new SR();
      rec.lang = document.documentElement.lang === 'ar' ? 'ar-SA' : 'en-US';
      notify('Listening…', 'info');
      rec.onresult = () => {
        setSearchModalOpen(true);
      };
      rec.onerror = () => setSearchModalOpen(true);
      rec.start();
    } catch {
      setSearchModalOpen(true);
    }
  };

  const openFavourites = () => {
    setPlaylistSelectHint('smart-favorites');
    setActiveTab('playlists');
  };

  const openPlaylists = () => {
    setPlaylistSelectHint(null);
    setActiveTab('playlists');
  };

  const openRecent = () => {
    setPlaylistSelectHint(hasRecentlyPlayed ? 'smart-recent-played' : 'smart-recent-added');
    setActiveTab('playlists');
  };

  const tabs: { id: HomeTab; label: string }[] = [
    { id: 'songs', label: tr('songs') },
    { id: 'videos', label: tr('videos') },
    { id: 'artists', label: tr('artists') },
    { id: 'albums', label: tr('albums') },
  ];

  const sortOptions: { id: SortKey; label: string }[] = [
    { id: 'dateAdded', label: 'Date added' },
    { id: 'title', label: 'Title' },
    { id: 'artist', label: 'Artist' },
    { id: 'album', label: 'Album' },
    { id: 'duration', label: 'Duration' },
    { id: 'fileSize', label: 'File size' },
  ];

  return (
    <div {...homeSwipe.handlers} className="px-4 max-w-2xl mx-auto space-y-4 pb-6">
      {/* 1. Top Search & Quick Controls Bar */}
      <header
        className="relative flex items-center gap-2"
        style={{ paddingTop: 'max(14px, var(--safe-top))' }}
      >
        <div className="relative shrink-0">
          <button
            onClick={() => setQuickMenuOpen((v) => !v)}
            aria-label="Quick controls"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text)] hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-hover)] transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-[17px] h-[17px]" strokeWidth={1.9} />
            {!isInstalled && !isNativeApp && installPrompt && (
              <span
                className="w-1.5 h-1.5 rounded-full absolute top-2 end-2"
                style={{ background: 'var(--accent)' }}
              />
            )}
          </button>

          {quickMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setQuickMenuOpen(false)} />
              <div className="absolute start-0 top-11 z-50 w-56 glass rounded-2xl shadow-[var(--shadow-float)] py-1.5 animate-fade-in">
                {isNativeApp && (
                  <button
                    onClick={() => {
                      setQuickMenuOpen(false);
                      if (nativePermission?.granted) rescanDeviceMedia(false);
                      else requestAndScanDeviceMedia();
                    }}
                    className="w-full px-3.5 py-2.5 text-start text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 text-accent ${scanningDevice ? 'animate-spin' : ''}`} />
                    {nativePermission?.granted ? 'Scan Device Media' : tr('grantAccess')}
                  </button>
                )}
                <button
                  onClick={() => {
                    setQuickMenuOpen(false);
                    setEqModalOpen(true);
                  }}
                  className="w-full px-3.5 py-2.5 text-start text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <Sliders className="w-4 h-4 text-emerald-500" /> {tr('equalizer')}
                </button>
                {!isInstalled && !isNativeApp && (
                  <button
                    onClick={() => {
                      setQuickMenuOpen(false);
                      triggerInstall();
                    }}
                    className="w-full px-3.5 py-2.5 text-start text-xs font-semibold flex items-center gap-2.5 text-accent hover:bg-accent-soft cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> {tr('downloadApp')}
                  </button>
                )}
                <div className="my-1 border-t border-[var(--border)]" />
                <button
                  onClick={() => {
                    setQuickMenuOpen(false);
                    setActiveTab('settings');
                  }}
                  className="w-full px-3.5 py-2.5 text-start text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-[var(--text-secondary)]" /> {tr('settings')}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Full-width Rounded Pill Search Bar */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => setSearchModalOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setSearchModalOpen(true);
          }}
          className="flex-1 min-w-0 h-[42px] px-3.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border)] flex items-center gap-2.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
        >
          <Search className="w-4 h-4 shrink-0" />
          <span className="flex-1 truncate text-[13px]">{tr('searchHomePlaceholder')}</span>
          {!isOnline && <WifiOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
          <span className="w-px h-4 bg-[var(--border-strong)] shrink-0" />
          <button
            type="button"
            onClick={handleVoiceOrSearch}
            aria-label="Voice search"
            className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] shrink-0 cursor-pointer"
          >
            <Mic className="w-4 h-4" />
          </button>
        </div>

        {/* Subtle permanent Install App button (web only — hidden inside native APK) */}
        {!isInstalled && !isNativeApp && (
          <button
            onClick={triggerInstall}
            aria-label={tr('downloadApp')}
            title={tr('downloadApp')}
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-accent hover:bg-accent-soft transition-colors shrink-0 cursor-pointer"
          >
            <Download className="w-[18px] h-[18px]" strokeWidth={2} />
          </button>
        )}
        {isNativeApp && (
          <button
            onClick={() => (nativePermission?.granted ? rescanDeviceMedia(false) : requestAndScanDeviceMedia())}
            aria-label="Scan device media"
            title="Scan device media"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-accent hover:bg-accent-soft transition-colors shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-[17px] h-[17px] ${scanningDevice ? 'animate-spin text-accent' : ''}`} />
          </button>
        )}
      </header>

      {/* 2. 3 Gradient Shortcut Cards Row */}
      <section className="grid grid-cols-3 gap-2.5">
        <button
          onClick={openFavourites}
          className="h-[80px] p-2.5 rounded-[18px] flex flex-col justify-between text-start text-white shadow-md active:scale-[0.97] transition-transform cursor-pointer relative overflow-hidden"
          style={{
            background:
              'linear-gradient(145deg, #D94F7B 0%, #9E2F54 52%, #4B1D31 100%)',
          }}
        >
          <span className="w-6 h-6 rounded-full bg-white text-[#9E2F54] flex items-center justify-center shadow-sm">
            <Heart className="w-3.5 h-3.5 fill-current" />
          </span>
          <span className="text-[12px] font-semibold tracking-tight leading-none truncate w-full">
            {tr('favouritesShort')}
          </span>
        </button>

        <button
          onClick={openPlaylists}
          className="h-[80px] p-2.5 rounded-[18px] flex flex-col justify-between text-start text-white shadow-md active:scale-[0.97] transition-transform cursor-pointer relative overflow-hidden"
          style={{
            background:
              'linear-gradient(145deg, #4B9EB1 0%, #275A6A 54%, #152D37 100%)',
          }}
        >
          <span className="w-6 h-6 rounded-full bg-white text-[#1E4F5E] flex items-center justify-center shadow-sm">
            <Disc3 className="w-3.5 h-3.5" strokeWidth={2.2} />
          </span>
          <span className="text-[12px] font-semibold tracking-tight leading-none truncate w-full">
            {tr('playlists')}
          </span>
        </button>

        <button
          onClick={openRecent}
          className="h-[80px] p-2.5 rounded-[18px] flex flex-col justify-between text-start text-white shadow-md active:scale-[0.97] transition-transform cursor-pointer relative overflow-hidden"
          style={{
            background:
              'linear-gradient(145deg, #8B76F6 0%, #5B42B9 52%, #2B2064 100%)',
          }}
        >
          <span className="w-6 h-6 rounded-full bg-white text-[#4A32A3] flex items-center justify-center shadow-sm">
            <Clock className="w-3.5 h-3.5" strokeWidth={2.3} />
          </span>
          <span className="text-[12px] font-semibold tracking-tight leading-none truncate w-full">
            {tr('recentShort')}
          </span>
        </button>
      </section>

      {/* 3. Pill Tab Strip */}
      <nav
        aria-label="Home media categories"
        className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5"
      >
        {tabs.map((tab) => {
          const active = homeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setHomeTab(tab.id)}
              className={`h-9 px-5 rounded-full text-[13.5px] font-semibold shrink-0 transition-all cursor-pointer ${
                active
                  ? 'bg-[var(--text)] text-[var(--bg)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* ============================
          SONGS TAB
          ============================ */}
      {homeTab === 'songs' && (
        <section key="home-songs" className="space-y-1.5 animate-tab-slide">
          {/* 4. Playback Action Strip */}
          <div className="flex items-center justify-between py-1">
            <button
              onClick={handleShuffleAll}
              className="flex items-center gap-2 text-[var(--text)] active:opacity-75 transition-opacity cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full bg-[var(--text)] text-[var(--bg)] flex items-center justify-center shadow-sm">
                <Play className="w-3 h-3 fill-current ms-0.5" />
              </span>
              <span className="text-[13px] font-semibold">{tr('shufflePlayback')}</span>
            </button>

            <div className="flex items-center gap-0.5 relative">
              <button
                onClick={() => setSortMenuOpen((v) => !v)}
                aria-label={tr('sortBy')}
                title={tr('sortBy')}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <ArrowUpDown className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setMusicSubTabHint('songs');
                  setActiveTab('music');
                }}
                aria-label="Manage library"
                title="Open Music Library"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer"
              >
                <ListChecks className="w-4 h-4" />
              </button>

              {sortMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setSortMenuOpen(false)} />
                  <div className="absolute end-0 top-10 z-50 w-44 glass rounded-2xl shadow-[var(--shadow-float)] py-1.5 animate-fade-in">
                    {sortOptions.map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => handleSortPick(opt.id)}
                        className="w-full px-3.5 py-2 text-start text-xs font-medium flex items-center justify-between hover:bg-[var(--bg-hover)] cursor-pointer"
                        style={{
                          color: sortBy === opt.id ? 'var(--accent)' : 'var(--text)',
                        }}
                      >
                        <span>{opt.label}</span>
                        {sortBy === opt.id && (
                          <span className="text-[10px] font-bold">{sortAsc ? '↑' : '↓'}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 5. Clean Track List Rows or Compact Empty State */}
          {sortedTracks.length === 0 ? (
            <div className="mt-3 px-4 py-3.5 rounded-2xl surface-card flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
                  {scanningDevice ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Music2 className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[var(--text)] truncate">
                    {scanningDevice
                      ? 'Scanning device media…'
                      : isNativeApp
                        ? nativePermission?.granted
                          ? 'No audio files found'
                          : 'Media permission needed'
                        : 'Use Aura Android App'}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {isNativeApp
                      ? 'Auto-scans OPUS, MP3, FLAC, WAV & more'
                      : 'Auto file scanning runs inside the APK'}
                  </p>
                </div>
              </div>
              <button
                onClick={() =>
                  isNativeApp
                    ? nativePermission?.granted
                      ? rescanDeviceMedia(false)
                      : requestAndScanDeviceMedia()
                    : triggerInstall()
                }
                className="h-8 px-3.5 rounded-full text-white text-[11.5px] font-semibold shrink-0 active:scale-95 transition-transform cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                {isNativeApp
                  ? nativePermission?.granted
                    ? 'Scan'
                    : 'Allow'
                  : tr('installApp')}
              </button>
            </div>
          ) : (
            <div className="space-y-0.5">
              {sortedTracks.map((track) => (
                <TrackRow
                  key={track.id}
                  track={track}
                  minimal
                  onPlay={() => playTrack(track, sortedTracks, false)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ============================
          VIDEOS TAB
          ============================ */}
      {homeTab === 'videos' && (
        <section key="home-videos" className="space-y-2.5 pt-1 animate-tab-slide">
          {visibleVideos.length === 0 ? (
            <div className="px-4 py-3.5 rounded-2xl surface-card flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center shrink-0">
                  <Film className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[var(--text)] truncate">
                    {isNativeApp
                      ? nativePermission?.granted
                        ? 'No videos found'
                        : 'Video permission needed'
                      : 'Use Aura Android App'}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    MP4, WebM, MKV, MOV & subtitles
                  </p>
                </div>
              </div>
              <button
                onClick={() =>
                  isNativeApp
                    ? nativePermission?.granted
                      ? rescanDeviceMedia(false)
                      : requestAndScanDeviceMedia()
                    : triggerInstall()
                }
                className="h-8 px-3.5 rounded-full text-white text-[11.5px] font-semibold shrink-0 cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                {isNativeApp ? (nativePermission?.granted ? 'Scan' : 'Allow') : tr('installApp')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {visibleVideos.map((v) => {
                if (v.nativeMediaId && !v.thumbnail) {
                  hydrateVideoThumbnail(v);
                }
                return (
                <div
                  key={v.id}
                  className="rounded-2xl surface-card overflow-hidden text-start flex flex-col"
                >
                  <button
                    onClick={() => openVideo(v)}
                    className="relative aspect-video bg-zinc-900 w-full cursor-pointer active:scale-[0.98] transition-transform"
                  >
                    {v.thumbnail ? (
                      <img
                        src={v.thumbnail}
                        alt={v.title}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Film className="w-6 h-6 text-white/30" />
                      </div>
                    )}
                    <span className="absolute bottom-1.5 end-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[9.5px] font-semibold text-white tabular-nums">
                      {formatDuration(v.duration)}
                    </span>
                  </button>
                  <div className="p-2 flex items-center gap-1.5">
                    <button
                      onClick={() => openVideo(v)}
                      className="min-w-0 flex-1 text-start cursor-pointer"
                    >
                      <p className="text-[11.5px] font-semibold text-[var(--text)] truncate">{v.title}</p>
                      <p className="text-[10px] text-[var(--text-muted)] mt-0.5 truncate">
                        {v.extension.toUpperCase()} • {formatBytes(v.fileSize)}
                      </p>
                    </button>
                    <button
                      onClick={() => setAddToPlaylistVideo(v)}
                      aria-label="Add video to playlist"
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-accent hover:bg-accent-soft shrink-0 cursor-pointer"
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => requestDeleteVideo(v)}
                      aria-label="Delete video"
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ============================
          ARTISTS TAB
          ============================ */}
      {homeTab === 'artists' && (
        <section key="home-artists" className="space-y-1 pt-1 animate-tab-slide">
          {artists.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">
              Import music to browse artists.
            </p>
          ) : (
            artists.map((art) => (
              <button
                key={art.name}
                onClick={() => playTrack(art.tracks[0], art.tracks, false)}
                className="w-full flex items-center gap-3 px-1.5 py-2.5 rounded-2xl hover:bg-[var(--bg-subtle)] text-start cursor-pointer"
              >
                {art.artwork ? (
                  <Artwork src={art.artwork} alt={art.name} shape="circle" size="sm" />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-accent-soft text-accent flex items-center justify-center shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-medium text-[var(--text)] truncate">{art.name}</p>
                  <p className="text-[12px] text-[var(--text-muted)]">
                    {art.tracks.length} song(s)
                  </p>
                </div>
                <Play className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
              </button>
            ))
          )}
        </section>
      )}

      {/* ============================
          ALBUMS TAB
          ============================ */}
      {homeTab === 'albums' && (
        <section key="home-albums" className="pt-1 animate-tab-slide">
          {albums.length === 0 ? (
            <p className="py-8 text-center text-xs text-[var(--text-muted)]">
              Import music to browse albums.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {albums.map((alb) => (
                <button
                  key={`${alb.name}-${alb.artist}`}
                  onClick={() => playTrack(alb.tracks[0], alb.tracks, false)}
                  className="p-2.5 rounded-2xl surface-card text-start active:scale-[0.98] transition-transform cursor-pointer"
                >
                  <Artwork
                    src={alb.artwork}
                    alt={alb.name}
                    colors={alb.colors}
                    shape="rounded"
                    size="full"
                    monogram
                    cornerNote
                    className="aspect-square mb-2"
                  />
                  <p className="text-[13px] font-semibold text-[var(--text)] truncate">
                    {alb.name}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {alb.artist} • {alb.tracks.length}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
