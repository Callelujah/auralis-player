import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Copy,
  Disc3,
  Download,
  Folder,
  Play,
  RefreshCw,
  Search,
  Shuffle,
  Trash2,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { registerBackHandler } from '../services/nativeMedia';
import { useHorizontalSwipe } from '../hooks/useHorizontalSwipe';
import { TrackRow } from '../components/TrackRow';
import { Artwork } from '../components/Artwork';
import { formatBytes } from '../services/formatSupport';

type SubTab = 'songs' | 'albums' | 'artists' | 'folders' | 'genres' | 'duplicates';
type SortKey = 'title' | 'artist' | 'album' | 'duration' | 'dateAdded' | 'fileSize';

export const MusicLibraryPage: React.FC = () => {
  const {
    tracks,
    playTrack,
    removeDuplicates,
    toggleShuffle,
    setActiveTab,
    musicSubTabHint,
    setSearchModalOpen,
    isInstalled,
    isNativeApp,
    nativePermission,
    scanningDevice,
    requestAndScanDeviceMedia,
    rescanDeviceMedia,
    triggerInstall,
    tr,
  } = useApp();
  const [subTab, setSubTab] = useState<SubTab>(musicSubTabHint || 'songs');
  const [sortBy, setSortBy] = useState<SortKey>('dateAdded');
  const [sortAsc, setSortAsc] = useState(false);
  const [localQuery, setLocalQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);

  const MUSIC_TABS: SubTab[] = ['songs', 'albums', 'artists', 'folders', 'genres', 'duplicates'];
  const libSwipe = useHorizontalSwipe({
    threshold: 64,
    edgeGuardPx: 30,
    onSwipeLeft: () => {
      if (selectedGroup) return;
      const idx = MUSIC_TABS.indexOf(subTab);
      const isRtl = document.documentElement.dir === 'rtl';
      const next = isRtl ? idx - 1 : idx + 1;
      if (next >= 0 && next < MUSIC_TABS.length) setSubTab(MUSIC_TABS[next]);
    },
    onSwipeRight: () => {
      if (selectedGroup) return;
      const idx = MUSIC_TABS.indexOf(subTab);
      const isRtl = document.documentElement.dir === 'rtl';
      const next = isRtl ? idx + 1 : idx - 1;
      if (next >= 0 && next < MUSIC_TABS.length) setSubTab(MUSIC_TABS[next]);
    },
  });

  useEffect(() => {
    setSubTab(musicSubTabHint);
    setSelectedGroup(null);
  }, [musicSubTabHint]);

  // Android Back Button: group detail -> groups list
  useEffect(() => {
    if (!selectedGroup) return;
    return registerBackHandler(() => {
      setSelectedGroup(null);
      return true;
    });
  }, [selectedGroup]);

  const duplicateCount = useMemo(() => tracks.filter((t) => t.isDuplicateOf).length, [tracks]);

  const filteredSongs = useMemo(() => {
    const q = localQuery.trim().toLowerCase();
    const list = tracks.filter((t) => {
      if (subTab === 'duplicates' && !t.isDuplicateOf) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q) ||
        t.extension.toLowerCase().includes(q)
      );
    });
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
  }, [tracks, localQuery, sortBy, sortAsc, subTab]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof tracks>();
    if (subTab === 'albums') {
      tracks.forEach((t) => map.set(t.album, [...(map.get(t.album) || []), t]));
    } else if (subTab === 'artists') {
      tracks.forEach((t) => map.set(t.artist, [...(map.get(t.artist) || []), t]));
    } else if (subTab === 'folders') {
      tracks.forEach((t) => map.set(t.folderPath, [...(map.get(t.folderPath) || []), t]));
    } else if (subTab === 'genres') {
      tracks.forEach((t) => map.set(t.genre || 'Music', [...(map.get(t.genre || 'Music') || []), t]));
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [tracks, subTab]);

  const subTabs: { id: SubTab; label: string }[] = [
    { id: 'songs', label: `Songs (${tracks.length})` },
    { id: 'albums', label: tr('albums') },
    { id: 'artists', label: tr('artists') },
    { id: 'folders', label: tr('folders') },
    { id: 'genres', label: tr('genres') },
    { id: 'duplicates', label: `${tr('duplicates')}${duplicateCount ? ` (${duplicateCount})` : ''}` },
  ];

  const handleSortClick = (key: SortKey) => {
    if (sortBy === key) setSortAsc((a) => !a);
    else {
      setSortBy(key);
      setSortAsc(key === 'title' || key === 'artist' || key === 'album');
    }
  };

  return (
    <div {...libSwipe.handlers} className="px-4 max-w-2xl mx-auto space-y-3.5 pb-6">
      <header
        className="flex items-center justify-between gap-2"
        style={{ paddingTop: 'max(14px, var(--safe-top))' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setActiveTab('home')}
            aria-label={tr('back')}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[20px] font-bold text-[var(--text)] tracking-tight leading-none truncate">{tr('music')}</h1>
            <p className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
              {tracks.length} tracks • {formatBytes(tracks.reduce((s, t) => s + t.fileSize, 0))}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {isNativeApp && (
            <button
              onClick={() => (nativePermission?.granted ? rescanDeviceMedia(false) : requestAndScanDeviceMedia())}
              aria-label="Scan device media"
              title="Scan device media"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <RefreshCw className={`w-[17px] h-[17px] ${scanningDevice ? 'animate-spin text-accent' : ''}`} />
            </button>
          )}
          <button
            onClick={() => setSearchModalOpen(true)}
            aria-label="Search"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Search className="w-[17px] h-[17px]" />
          </button>
          {!isInstalled && !isNativeApp && (
            <button
              onClick={triggerInstall}
              aria-label="Install app"
              title={tr('downloadApp')}
              className="w-9 h-9 rounded-full flex items-center justify-center text-accent hover:bg-accent-soft cursor-pointer"
            >
              <Download className="w-[17px] h-[17px]" />
            </button>
          )}
        </div>
      </header>

      {/* Xiaomi-style Underline Sub-tabs */}
      <div className="flex gap-5 overflow-x-auto no-scrollbar border-b border-[var(--border)]">
        {subTabs.map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setSubTab(tab.id);
                setSelectedGroup(null);
              }}
              className={`pb-2.5 text-[13px] font-semibold shrink-0 transition-colors cursor-pointer ${
                active ? 'android-tab-active' : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {tracks.length === 0 ? (
        <div className="py-6 px-4 rounded-2xl surface-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <Disc3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-[var(--text)]">
                {isNativeApp ? 'No audio files yet' : 'Auto-scan requires Aura APK'}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                OPUS, MP3, FLAC, WAV, OGG, AAC, M4A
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
            className="h-9 px-3.5 rounded-full text-white text-xs font-semibold shrink-0 cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            {isNativeApp ? (nativePermission?.granted ? 'Scan' : 'Allow') : tr('installApp')}
          </button>
        </div>
      ) : (
        <>
          {/* Songs & Duplicates View */}
          {(subTab === 'songs' || subTab === 'duplicates') && (
            <div className="space-y-3">
              {/* Search & Sort Row */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-44">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={localQuery}
                    onChange={(e) => setLocalQuery(e.target.value)}
                    placeholder="Filter title, artist, album, filename..."
                    className="w-full h-10 rounded-2xl bg-[var(--bg-subtle)] ps-9 pe-3 text-xs text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    value={sortBy}
                    onChange={(e) => handleSortClick(e.target.value as SortKey)}
                    className="h-10 px-3 rounded-2xl bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text)] focus:outline-none"
                  >
                    <option value="dateAdded">Date Added</option>
                    <option value="title">Title</option>
                    <option value="artist">Artist</option>
                    <option value="album">Album</option>
                    <option value="duration">Duration</option>
                    <option value="fileSize">File Size</option>
                  </select>
                  <button
                    onClick={() => setSortAsc((a) => !a)}
                    title="Toggle sort direction"
                    className="w-10 h-10 rounded-2xl bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text)] cursor-pointer"
                  >
                    <ArrowUpDown className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Action Bar */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {filteredSongs.length > 0 && (
                    <>
                      <button
                        onClick={() => playTrack(filteredSongs[0], filteredSongs, true)}
                        className="h-9 px-4 rounded-full text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        style={{ background: 'var(--accent)' }}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" /> {tr('playAll')}
                      </button>
                      <button
                        onClick={() => {
                          toggleShuffle();
                          const rand = filteredSongs[Math.floor(Math.random() * filteredSongs.length)];
                          playTrack(rand, filteredSongs, true);
                        }}
                        className="h-9 px-3.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Shuffle className="w-3.5 h-3.5" /> {tr('shuffle')}
                      </button>
                    </>
                  )}
                </div>

                {subTab === 'duplicates' && duplicateCount > 0 && (
                  <button
                    onClick={() => removeDuplicates()}
                    className="h-9 px-3.5 rounded-full bg-rose-500/15 text-rose-500 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove All Duplicates
                  </button>
                )}
              </div>

              {filteredSongs.length === 0 ? (
                <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                  {subTab === 'duplicates' ? (
                    <div className="space-y-2">
                      <Copy className="w-8 h-8 mx-auto opacity-35" />
                      <p>No duplicate tracks detected in your library.</p>
                    </div>
                  ) : (
                    'No songs match your filter.'
                  )}
                </div>
              ) : (
                <div className="surface-card rounded-3xl p-2 space-y-0.5">
                  {filteredSongs.map((track, idx) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      index={idx}
                      showIndex
                      onPlay={() => playTrack(track, filteredSongs, true)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Grouped View: Albums / Artists / Folders / Genres */}
          {['albums', 'artists', 'folders', 'genres'].includes(subTab) && (
            <div className="space-y-3">
              {selectedGroup ? (
                <>
                  <button
                    onClick={() => setSelectedGroup(null)}
                    className="text-xs font-semibold text-accent cursor-pointer"
                  >
                    ← Back to all {subTab}
                  </button>
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[var(--text)] truncate">{selectedGroup}</h2>
                    <button
                      onClick={() => {
                        const list = grouped.find(([k]) => k === selectedGroup)?.[1] || [];
                        if (list.length > 0) playTrack(list[0], list, true);
                      }}
                      className="h-9 px-4 rounded-full text-white text-xs font-semibold cursor-pointer"
                      style={{ background: 'var(--accent)' }}
                    >
                      Play All
                    </button>
                  </div>
                  <div className="surface-card rounded-3xl p-2 space-y-0.5">
                    {(grouped.find(([k]) => k === selectedGroup)?.[1] || []).map((track, i, arr) => (
                      <TrackRow
                        key={track.id}
                        track={track}
                        index={i}
                        showIndex
                        onPlay={() => playTrack(track, arr, true)}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {grouped.map(([name, list]) => {
                    const artTrack = list.find((t) => t.artwork) || list[0];
                    return (
                      <button
                        key={name}
                        onClick={() => setSelectedGroup(name)}
                        className="p-3 rounded-3xl surface-card text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                      >
                        {subTab === 'folders' ? (
                          <div className="aspect-square rounded-2xl bg-amber-500/12 flex items-center justify-center mb-2.5">
                            <Folder className="w-10 h-10 text-amber-500" />
                          </div>
                        ) : subTab === 'artists' ? (
                          <div className="aspect-square mb-2.5 flex items-center justify-center">
                            {artTrack?.artwork ? (
                              <Artwork src={artTrack.artwork} alt={name} shape="circle" size="full" />
                            ) : (
                              <div className="w-full h-full rounded-full bg-accent-soft flex items-center justify-center">
                                <User className="w-10 h-10 text-accent" />
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="aspect-square mb-2.5">
                            <Artwork
                              src={artTrack?.artwork}
                              alt={name}
                              colors={artTrack?.dominantColors}
                              shape="rounded"
                              size="full"
                            />
                          </div>
                        )}
                        <p className="text-xs font-bold text-[var(--text)] truncate">{name}</p>
                        <p className="text-[11px] text-[var(--text-muted)]">{list.length} track(s)</p>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
