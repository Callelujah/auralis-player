import React, { useMemo } from 'react';
import {
  ChevronRight,
  Clock,
  Compass,
  Disc3,
  Download,
  Film,
  Folder,
  FolderPlus,
  FolderSync,
  Heart,
  ListMusic,
  Music2,
  Play,
  Search,
  Sliders,
  Sparkles,
  User,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Artwork } from '../components/Artwork';
import { TrackRow } from '../components/TrackRow';

export const HomePage: React.FC = () => {
  const {
    tracks,
    videos,
    allPlaylists,
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
    setPlayerOpen,
    setActiveTab,
    setMusicSubTabHint,
    openImportModal,
    setSearchModalOpen,
    setEqModalOpen,
    isInstalled,
    triggerInstall,
    isOnline,
    foldersNeedingPermission,
    rescanLinkedFolders,
    settings,
    tr,
  } = useApp();

  const recentPlayed = useMemo(
    () => [...tracks].filter((t) => t.lastPlayed).sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0)).slice(0, 12),
    [tracks]
  );
  const recentAdded = useMemo(
    () => [...tracks].sort((a, b) => b.dateAdded - a.dateAdded).slice(0, 12),
    [tracks]
  );
  const favoriteSongs = useMemo(() => tracks.filter((t) => t.favorite).slice(0, 8), [tracks]);
  const opusLosslessCount = useMemo(
    () => tracks.filter((t) => ['opus', 'flac', 'wav', 'alac', 'aiff'].includes(t.extension.toLowerCase())).length,
    [tracks]
  );

  const albums = useMemo(() => {
    const map = new Map<string, { name: string; artist: string; artwork?: string; colors?: [string, string, string]; tracks: typeof tracks }>();
    for (const t of tracks) {
      const key = `${t.album}::${t.artist}`;
      const existing = map.get(key);
      if (existing) {
        existing.tracks.push(t);
        if (!existing.artwork && t.artwork) existing.artwork = t.artwork;
      } else {
        map.set(key, { name: t.album, artist: t.artist, artwork: t.artwork, colors: t.dominantColors, tracks: [t] });
      }
    }
    return Array.from(map.values()).slice(0, 10);
  }, [tracks]);

  const artists = useMemo(() => {
    const map = new Map<string, { name: string; artwork?: string; colors?: [string, string, string]; tracks: typeof tracks }>();
    for (const t of tracks) {
      const existing = map.get(t.artist);
      if (existing) {
        existing.tracks.push(t);
        if (!existing.artwork && t.artwork) existing.artwork = t.artwork;
      } else {
        map.set(t.artist, { name: t.artist, artwork: t.artwork, colors: t.dominantColors, tracks: [t] });
      }
    }
    return Array.from(map.values()).slice(0, 10);
  }, [tracks]);

  const jumpToMusic = (subTab: 'songs' | 'albums' | 'artists' | 'folders' | 'genres') => {
    setMusicSubTabHint(subTab);
    setActiveTab('music');
  };

  const quickShortcuts = [
    { id: 'songs', label: tr('songs'), count: tracks.length, icon: Music2, color: '#FF6A3D', onClick: () => jumpToMusic('songs') },
    { id: 'favorites', label: tr('favorites'), count: tracks.filter((t) => t.favorite).length, icon: Heart, color: '#F43F5E', onClick: () => setActiveTab('playlists') },
    { id: 'recent', label: 'Recent', count: recentPlayed.length, icon: Clock, color: '#0EA5E9', onClick: () => jumpToMusic('songs') },
    { id: 'playlists', label: tr('playlists'), count: allPlaylists.length, icon: ListMusic, color: '#8B5CF6', onClick: () => setActiveTab('playlists') },
    { id: 'albums', label: tr('albums'), count: albums.length, icon: Disc3, color: '#10B981', onClick: () => jumpToMusic('albums') },
    { id: 'artists', label: tr('artists'), count: artists.length, icon: User, color: '#F59E0B', onClick: () => jumpToMusic('artists') },
    { id: 'folders', label: tr('folders'), count: new Set(tracks.map((t) => t.folderPath)).size, icon: Folder, color: '#14B8A6', onClick: () => jumpToMusic('folders') },
    { id: 'videos', label: tr('videos'), count: videos.filter((v) => !v.hidden).length, icon: Film, color: '#6366F1', onClick: () => setActiveTab('videos') },
  ];

  const hasMedia = tracks.length > 0 || videos.length > 0;

  return (
    <div className="px-4 max-w-2xl mx-auto space-y-5 pb-4">
      {/* Android-Style Top App Bar */}
      <header
        className="flex items-center justify-between gap-2 pb-1"
        style={{ paddingTop: 'max(14px, var(--safe-top))' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <img src="/icons/icon.svg" alt="Auralis" className="w-7 h-7 rounded-lg shrink-0" />
          <h1 className="text-[22px] font-bold tracking-tight text-[var(--text)] leading-none">
            {tr('listenNow')}
          </h1>
          {!isOnline && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-500 text-[9.5px] font-semibold">
              <WifiOff className="w-2.5 h-2.5" /> Offline
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={() => setSearchModalOpen(true)}
            aria-label="Search"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--text)] hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Search className="w-[19px] h-[19px]" strokeWidth={2} />
          </button>
          <button
            onClick={() => openImportModal('auto')}
            aria-label="Import media"
            title={tr('importMedia')}
            className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--text)] hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-hover)] cursor-pointer"
          >
            <FolderPlus className="w-[19px] h-[19px]" strokeWidth={2} />
          </button>
          {!isInstalled && (
            <button
              onClick={triggerInstall}
              aria-label="Install app"
              title={tr('downloadApp')}
              className="w-10 h-10 rounded-full flex items-center justify-center text-accent hover:bg-accent-soft cursor-pointer"
            >
              <Download className="w-[19px] h-[19px]" strokeWidth={2.2} />
            </button>
          )}
        </div>
      </header>

      {/* Search Pill Trigger (Xiaomi Music style) */}
      <button
        onClick={() => setSearchModalOpen(true)}
        className="w-full h-10 px-3.5 rounded-full bg-[var(--bg-subtle)] flex items-center gap-2.5 text-left text-[13px] text-[var(--text-muted)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
      >
        <Search className="w-4 h-4 shrink-0" />
        <span className="truncate">{tr('searchPlaceholder')}</span>
      </button>

      {/* Reconnect Linked Folder Banner (when saved folder handle needs re-permission) */}
      {foldersNeedingPermission.length > 0 && (
        <button
          onClick={() => rescanLinkedFolders(true)}
          className="w-full px-3.5 py-2.5 rounded-2xl bg-accent-soft border border-[rgba(var(--accent-rgb),0.25)] flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <FolderSync className="w-4 h-4 text-accent shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--text)] truncate">
                Tap to refresh linked folder(s)
              </p>
              <p className="text-[10.5px] text-[var(--text-secondary)]">
                Browser asks permission once per session to auto-sync new files
              </p>
            </div>
          </div>
          <span className="text-[11px] font-bold text-accent shrink-0">Sync</span>
        </button>
      )}

      {/* Compact Empty State Strip (never an oversized website hero) */}
      {!hasMedia && (
        <div className="px-4 py-3.5 rounded-2xl surface-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <Music2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-[var(--text)] truncate">No local media yet</p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                Grant folder access for OPUS, MP3, FLAC, MP4 & more
              </p>
            </div>
          </div>
          <button
            onClick={() => openImportModal('auto')}
            className="h-8 px-3.5 rounded-full text-white text-[11.5px] font-semibold shrink-0 active:scale-95 transition-transform cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            {tr('importMedia')}
          </button>
        </div>
      )}

      {/* Compact Now Playing Strip */}
      {currentTrack && (
        <button
          onClick={() => setPlayerOpen(true)}
          className="w-full p-2.5 rounded-2xl surface-card flex items-center gap-3 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
        >
          <Artwork
            src={currentTrack.artwork}
            alt={currentTrack.title}
            colors={currentTrack.dominantColors}
            shape="rounded"
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-accent">
              {isPlaying ? 'Playing now' : 'Paused'}
            </p>
            <p className="text-[13.5px] font-semibold text-[var(--text)] truncate">
              {currentTrack.title}
            </p>
            <p className="text-[11.5px] text-[var(--text-secondary)] truncate">
              {currentTrack.artist} • {currentTrack.extension.toUpperCase()}
            </p>
          </div>
          <span
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            className="w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0"
            style={{ background: 'var(--accent)' }}
          >
            {isPlaying ? (
              <span className="inline-flex items-end gap-[2px] h-3.5">
                {[0, 0.2, 0.4].map((d, i) => (
                  <span
                    key={i}
                    className="w-[2.5px] h-full rounded-full bg-white animate-eq-bar"
                    style={{ animationDelay: `${d}s` }}
                  />
                ))}
              </span>
            ) : (
              <Play className="w-4 h-4 fill-white ml-0.5" />
            )}
          </span>
        </button>
      )}

      {/* Xiaomi Music Style 4×2 Library Shortcut Grid */}
      <section className="grid grid-cols-4 gap-y-3 gap-x-2 py-1">
        {quickShortcuts.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={item.onClick}
              className="flex flex-col items-center gap-1.5 py-2 rounded-2xl active:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
            >
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center"
                style={{ background: `${item.color}1A`, color: item.color }}
              >
                <Icon className="w-5 h-5" strokeWidth={2} />
              </div>
              <span className="text-[11.5px] font-medium text-[var(--text)] leading-none truncate max-w-full">
                {item.label}
              </span>
              {item.count > 0 && (
                <span className="text-[9.5px] text-[var(--text-muted)] leading-none tabular-nums">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </section>

      {/* Recently Played Shelf */}
      {recentPlayed.length > 0 && (
        <Shelf title={tr('recentlyPlayed')} onSeeAll={() => jumpToMusic('songs')}>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
            {recentPlayed.map((track) => (
              <button
                key={track.id}
                onClick={() => playTrack(track, recentPlayed, true)}
                className="w-[104px] shrink-0 text-left cursor-pointer"
              >
                <Artwork
                  src={track.artwork}
                  alt={track.title}
                  colors={track.dominantColors}
                  shape={settings.appearance.artworkShape === 'circle' ? 'circle' : 'rounded'}
                  size="full"
                  className="aspect-square shadow-sm"
                />
                <p className="text-[12px] font-semibold text-[var(--text)] truncate mt-1.5 leading-snug">
                  {track.title}
                </p>
                <p className="text-[10.5px] text-[var(--text-muted)] truncate">{track.artist}</p>
              </button>
            ))}
          </div>
        </Shelf>
      )}

      {/* Recently Added Shelf */}
      {recentAdded.length > 0 && (
        <Shelf title={tr('recentlyAdded')} onSeeAll={() => jumpToMusic('songs')}>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
            {recentAdded.map((track) => (
              <button
                key={track.id}
                onClick={() => playTrack(track, recentAdded, true)}
                className="w-[104px] shrink-0 text-left cursor-pointer"
              >
                <Artwork
                  src={track.artwork}
                  alt={track.title}
                  colors={track.dominantColors}
                  shape="rounded"
                  size="full"
                  className="aspect-square shadow-sm"
                />
                <p className="text-[12px] font-semibold text-[var(--text)] truncate mt-1.5 leading-snug">
                  {track.title}
                </p>
                <p className="text-[10.5px] text-[var(--text-muted)] truncate">{track.extension.toUpperCase()} • {track.artist}</p>
              </button>
            ))}
          </div>
        </Shelf>
      )}

      {/* Albums Shelf */}
      {albums.length > 0 && (
        <Shelf title={tr('albums')} onSeeAll={() => jumpToMusic('albums')}>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
            {albums.map((alb) => (
              <button
                key={`${alb.name}-${alb.artist}`}
                onClick={() => playTrack(alb.tracks[0], alb.tracks, true)}
                className="w-[110px] shrink-0 text-left cursor-pointer"
              >
                <Artwork
                  src={alb.artwork}
                  alt={alb.name}
                  colors={alb.colors}
                  shape="rounded"
                  size="full"
                  className="aspect-square shadow-sm"
                />
                <p className="text-[12px] font-semibold text-[var(--text)] truncate mt-1.5">{alb.name}</p>
                <p className="text-[10.5px] text-[var(--text-muted)] truncate">{alb.artist}</p>
              </button>
            ))}
          </div>
        </Shelf>
      )}

      {/* Artists Shelf */}
      {artists.length > 0 && (
        <Shelf title={tr('artists')} onSeeAll={() => jumpToMusic('artists')}>
          <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
            {artists.map((art) => (
              <button
                key={art.name}
                onClick={() => playTrack(art.tracks[0], art.tracks, true)}
                className="w-[74px] shrink-0 text-center cursor-pointer"
              >
                <Artwork
                  src={art.artwork}
                  alt={art.name}
                  colors={art.colors}
                  shape="circle"
                  size="full"
                  className="aspect-square mx-auto shadow-sm"
                />
                <p className="text-[11.5px] font-medium text-[var(--text)] truncate mt-1.5">{art.name}</p>
              </button>
            ))}
          </div>
        </Shelf>
      )}

      {/* Playlists Shelf */}
      <Shelf title={tr('playlists')} onSeeAll={() => setActiveTab('playlists')}>
        <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
          {allPlaylists.slice(0, 6).map((pl) => (
            <button
              key={pl.id}
              onClick={() => setActiveTab('playlists')}
              className="w-[144px] p-3 rounded-2xl surface-card shrink-0 text-left active:bg-[var(--bg-hover)] cursor-pointer"
            >
              <div className="w-8 h-8 rounded-xl bg-accent-soft text-accent flex items-center justify-center mb-2">
                {pl.isSmart ? <Sparkles className="w-4 h-4" /> : <ListMusic className="w-4 h-4" />}
              </div>
              <p className="text-[12.5px] font-bold text-[var(--text)] truncate">{pl.name}</p>
              <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                {pl.trackIds.length} tracks
              </p>
            </button>
          ))}
        </div>
      </Shelf>

      {/* Favorite Tracks */}
      {favoriteSongs.length > 0 && (
        <Shelf title={tr('favoriteSongs')} onSeeAll={() => setActiveTab('playlists')}>
          <div className="surface-card rounded-2xl px-1.5 py-1 android-list-divider">
            {favoriteSongs.slice(0, 5).map((track) => (
              <TrackRow
                key={track.id}
                track={track}
                onPlay={() => playTrack(track, favoriteSongs, true)}
              />
            ))}
          </div>
        </Shelf>
      )}

      {/* Music Discovery & Quick Tools */}
      <Shelf title={tr('discover')}>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => setEqModalOpen(true)}
            className="p-3 rounded-2xl surface-card flex items-center gap-2.5 text-left active:bg-[var(--bg-hover)] cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
              <Sliders className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-bold text-[var(--text)] truncate">Sound FX & EQ</p>
              <p className="text-[10px] text-[var(--text-muted)] truncate">10-band • Bass</p>
            </div>
          </button>

          <button
            onClick={() => setActiveTab('playlists')}
            className="p-3 rounded-2xl surface-card flex items-center gap-2.5 text-left active:bg-[var(--bg-hover)] cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-500 flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-bold text-[var(--text)] truncate">OPUS & Hi-Res</p>
              <p className="text-[10px] text-[var(--text-muted)] truncate tabular-nums">
                {opusLosslessCount} lossless/opus
              </p>
            </div>
          </button>
        </div>
      </Shelf>
    </div>
  );
};

const Shelf: React.FC<{ title: string; onSeeAll?: () => void; children: React.ReactNode }> = ({
  title,
  onSeeAll,
  children,
}) => (
  <section className="space-y-2.5">
    <div className="flex items-center justify-between">
      <h2 className="text-[15.5px] font-bold text-[var(--text)] tracking-tight">{title}</h2>
      {onSeeAll && (
        <button
          onClick={onSeeAll}
          className="text-[11.5px] font-medium text-[var(--text-muted)] hover:text-accent flex items-center gap-0.5 cursor-pointer"
        >
          {`More`} <ChevronRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
    {children}
  </section>
);
