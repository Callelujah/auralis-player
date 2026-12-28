import React, { useMemo, useState } from 'react';
import { Clock, Film, Folder, ListMusic, Music2, Search, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TrackRow } from './TrackRow';
import { formatDuration } from '../services/formatSupport';

type FilterKind = 'all' | 'songs' | 'artists' | 'albums' | 'videos' | 'playlists' | 'folders';

export const SearchModal: React.FC = () => {
  const {
    searchModalOpen,
    setSearchModalOpen,
    tracks,
    videos,
    allPlaylists,
    searchHistory,
    addSearchHistory,
    clearSearchHistory,
    playTrack,
    openVideo,
    setActiveTab,
    tr,
  } = useApp();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKind>('all');

  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!q) {
      return {
        songs: [],
        artists: [],
        albums: [],
        videos: [],
        playlists: [],
        folders: [],
      };
    }

    const songs = tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        t.fileName.toLowerCase().includes(q) ||
        t.folderPath.toLowerCase().includes(q) ||
        t.extension.toLowerCase().includes(q)
    );

    const artistMap = new Map<string, number>();
    const albumMap = new Map<string, number>();
    const folderMap = new Map<string, number>();
    for (const t of tracks) {
      if (t.artist.toLowerCase().includes(q)) artistMap.set(t.artist, (artistMap.get(t.artist) || 0) + 1);
      if (t.album.toLowerCase().includes(q)) albumMap.set(t.album, (albumMap.get(t.album) || 0) + 1);
      if (t.folderPath.toLowerCase().includes(q)) folderMap.set(t.folderPath, (folderMap.get(t.folderPath) || 0) + 1);
    }

    const matchedVideos = videos.filter(
      (v) =>
        v.title.toLowerCase().includes(q) ||
        v.fileName.toLowerCase().includes(q) ||
        v.folderPath.toLowerCase().includes(q)
    );

    const matchedPlaylists = allPlaylists.filter((p) => p.name.toLowerCase().includes(q));

    return {
      songs,
      artists: Array.from(artistMap.entries()),
      albums: Array.from(albumMap.entries()),
      videos: matchedVideos,
      playlists: matchedPlaylists,
      folders: Array.from(folderMap.entries()),
    };
  }, [q, tracks, videos, allPlaylists]);

  if (!searchModalOpen) return null;

  const filters: { id: FilterKind; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'songs', label: 'Songs' },
    { id: 'artists', label: 'Artists' },
    { id: 'albums', label: 'Albums' },
    { id: 'videos', label: 'Videos' },
    { id: 'playlists', label: 'Playlists' },
    { id: 'folders', label: 'Folders' },
  ];

  const hasAny =
    results.songs.length +
      results.artists.length +
      results.albums.length +
      results.videos.length +
      results.playlists.length +
      results.folders.length >
    0;

  return (
    <div className="fixed inset-0 z-50 bg-[var(--bg)] flex flex-col animate-fade-in">
      {/* Header */}
      <div
        className="px-4 pb-3 border-b border-[var(--border)] flex items-center gap-2.5"
        style={{ paddingTop: 'max(14px, var(--safe-top))' }}
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute start-3.5 top-1/2 -translate-y-1/2" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && query.trim()) addSearchHistory(query);
            }}
            placeholder={tr('searchPlaceholder')}
            className="w-full h-11 rounded-2xl bg-[var(--bg-subtle)] ps-10 pe-9 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center hover:bg-[var(--bg-hover)] text-[var(--text-muted)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          onClick={() => setSearchModalOpen(false)}
          className="px-3 h-11 rounded-2xl text-sm font-medium text-accent hover:bg-accent-soft cursor-pointer"
        >
          Cancel
        </button>
      </div>

      {/* Filters */}
      <div className="px-4 py-2.5 flex gap-2 overflow-x-auto no-scrollbar border-b border-[var(--border)]">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
              filter === f.id
                ? 'text-white'
                : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            }`}
            style={filter === f.id ? { background: 'var(--accent)' } : undefined}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 max-w-2xl mx-auto w-full space-y-6">
        {!q ? (
          <div className="space-y-5">
            {searchHistory.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Recent Searches
                  </h3>
                  <button
                    onClick={clearSearchHistory}
                    className="text-xs font-medium text-accent cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {searchHistory.map((item) => (
                    <button
                      key={item}
                      onClick={() => setQuery(item)}
                      className="px-3 py-1.5 rounded-full bg-[var(--bg-subtle)] text-xs font-medium text-[var(--text)] flex items-center gap-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Clock className="w-3 h-3 text-[var(--text-muted)]" />
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tracks.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                  Quick Suggestions
                </h3>
                <div className="flex flex-wrap gap-2">
                  {Array.from(new Set(tracks.map((t) => t.artist))).slice(0, 6).map((artist) => (
                    <button
                      key={artist}
                      onClick={() => setQuery(artist)}
                      className="px-3 py-1.5 rounded-full surface-card text-xs font-medium text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      {artist}
                    </button>
                  ))}
                  <button
                    onClick={() => setQuery('opus')}
                    className="px-3 py-1.5 rounded-full bg-emerald-500/15 text-emerald-500 text-xs font-semibold cursor-pointer"
                  >
                    OPUS
                  </button>
                  <button
                    onClick={() => setQuery('flac')}
                    className="px-3 py-1.5 rounded-full bg-sky-500/15 text-sky-500 text-xs font-semibold cursor-pointer"
                  >
                    FLAC
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : !hasAny ? (
          <div className="py-16 text-center text-[var(--text-secondary)]">
            <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-medium">{tr('noResults')}</p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Try searching by title, artist, album, format (mp3/opus), filename or folder.
            </p>
          </div>
        ) : (
          <>
            {(filter === 'all' || filter === 'songs') && results.songs.length > 0 && (
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Songs ({results.songs.length})
                </h3>
                <div className="space-y-1">
                  {results.songs.map((track) => (
                    <TrackRow
                      key={track.id}
                      track={track}
                      onPlay={() => {
                        addSearchHistory(query);
                        playTrack(track, results.songs, true);
                        setSearchModalOpen(false);
                      }}
                    />
                  ))}
                </div>
              </section>
            )}

            {(filter === 'all' || filter === 'videos') && results.videos.length > 0 && (
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Videos ({results.videos.length})
                </h3>
                <div className="space-y-2">
                  {results.videos.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => {
                        addSearchHistory(query);
                        openVideo(v);
                        setSearchModalOpen(false);
                      }}
                      className="w-full flex items-center gap-3 p-2.5 rounded-2xl surface-card text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <div className="w-16 h-10 rounded-xl overflow-hidden bg-[var(--bg-subtle)] flex items-center justify-center shrink-0">
                        {v.thumbnail ? (
                          <img src={v.thumbnail} alt={v.title} className="w-full h-full object-cover" />
                        ) : (
                          <Film className="w-4 h-4 text-[var(--text-muted)]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--text)] truncate">{v.title}</p>
                        <p className="text-xs text-[var(--text-secondary)]">{formatDuration(v.duration)} • {v.extension.toUpperCase()}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {(filter === 'all' || filter === 'artists') && results.artists.length > 0 && (
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Artists
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {results.artists.map(([name, count]) => (
                    <button
                      key={name}
                      onClick={() => setQuery(name)}
                      className="flex items-center gap-3 p-3 rounded-2xl surface-card text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Music2 className="w-4 h-4 text-accent" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--text)] truncate">{name}</p>
                        <p className="text-xs text-[var(--text-muted)]">{count} song(s)</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {(filter === 'all' || filter === 'albums') && results.albums.length > 0 && (
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Albums
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {results.albums.map(([name, count]) => (
                    <button
                      key={name}
                      onClick={() => setQuery(name)}
                      className="flex items-center gap-3 p-3 rounded-2xl surface-card text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Music2 className="w-4 h-4 text-indigo-500" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--text)] truncate">{name}</p>
                        <p className="text-xs text-[var(--text-muted)]">{count} song(s)</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {(filter === 'all' || filter === 'playlists') && results.playlists.length > 0 && (
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Playlists
                </h3>
                <div className="space-y-2">
                  {results.playlists.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setActiveTab('playlists');
                        setSearchModalOpen(false);
                      }}
                      className="w-full flex items-center gap-3 p-3 rounded-2xl surface-card text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <ListMusic className="w-4 h-4 text-accent" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--text)] truncate">{p.name}</p>
                        <p className="text-xs text-[var(--text-muted)]">{p.trackIds.length} tracks</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {(filter === 'all' || filter === 'folders') && results.folders.length > 0 && (
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Folders
                </h3>
                <div className="space-y-2">
                  {results.folders.map(([name, count]) => (
                    <button
                      key={name}
                      onClick={() => setQuery(name)}
                      className="w-full flex items-center gap-3 p-3 rounded-2xl surface-card text-left hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Folder className="w-4 h-4 text-amber-500" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--text)] truncate">{name}</p>
                        <p className="text-xs text-[var(--text-muted)]">{count} file(s)</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
};
