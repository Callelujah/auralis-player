import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Download,
  Edit3,
  GripVertical,
  Heart,
  ListMusic,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { registerBackHandler } from '../services/nativeMedia';
import type { Playlist } from '../types/media';
import { TrackRow } from '../components/TrackRow';

export const PlaylistsPage: React.FC = () => {
  const {
    allPlaylists,
    customPlaylists,
    tracks,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
    reorderPlaylistTracks,
    playTrack,
    setActiveTab,
    addTrackToPlaylist,
    playlistSelectHint,
    setPlaylistSelectHint,
    isInstalled,
    triggerInstall,
    notify,
    tr,
  } = useApp();

  const [selectedId, setSelectedId] = useState<string | null>(playlistSelectHint);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [renameText, setRenameText] = useState('');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (playlistSelectHint) {
      setSelectedId(playlistSelectHint);
      setPlaylistSelectHint(null);
    }
  }, [playlistSelectHint, setPlaylistSelectHint]);

  // Android Back Button: rename/create -> playlist detail -> playlists list
  useEffect(() => {
    if (!selectedId && !creating && !editingName) return;
    return registerBackHandler(() => {
      if (editingName) {
        setEditingName(false);
        return true;
      }
      if (creating) {
        setCreating(false);
        return true;
      }
      if (selectedId) {
        setSelectedId(null);
        return true;
      }
      return false;
    });
  }, [selectedId, creating, editingName]);

  const selected = allPlaylists.find((p) => p.id === selectedId) || null;
  const smartLists = allPlaylists.filter((p) => p.isSmart);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    await createPlaylist(newName, newDesc);
    setNewName('');
    setNewDesc('');
    setCreating(false);
  };

  const handleExport = (pl: Playlist) => {
    const data = {
      app: 'AuraPlaylist',
      version: 2,
      name: pl.name,
      description: pl.description,
      tracks: pl.trackIds
        .map((id) => tracks.find((t) => t.id === id))
        .filter(Boolean)
        .map((t) => ({ title: t!.title, artist: t!.artist, fileName: t!.fileName, fingerprint: t!.fingerprint })),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pl.name.replace(/[^\w\-]+/g, '_')}.aura.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported "${pl.name}"`, 'success');
  };

  const handleImport = async (file?: File | null) => {
    if (!file) return;
    try {
      const json = JSON.parse(await file.text()) as {
        name?: string;
        description?: string;
        tracks?: { fingerprint?: string; fileName?: string; title?: string }[];
      };
      const pl = await createPlaylist(json.name || file.name.replace(/\.json$/i, ''), json.description || 'Imported playlist');
      let matched = 0;
      for (const ref of json.tracks || []) {
        const found = tracks.find(
          (t) =>
            (ref.fingerprint && t.fingerprint === ref.fingerprint) ||
            (ref.fileName && t.fileName === ref.fileName)
        );
        if (found) {
          await addTrackToPlaylist(pl.id, found.id);
          matched++;
        }
      }
      notify(`Imported playlist with ${matched} matched local track(s).`, 'success');
    } catch {
      notify('Invalid playlist JSON file.', 'error');
    }
  };

  if (selected) {
    const plTracks = selected.trackIds
      .map((id) => tracks.find((t) => t.id === id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));

    const handleDrop = async (targetIdx: number) => {
      if (dragIdx === null || dragIdx === targetIdx || selected.isSmart) return;
      const next = [...selected.trackIds];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(targetIdx, 0, moved);
      await reorderPlaylistTracks(selected.id, next);
      setDragIdx(null);
    };

    return (
      <div className="px-4 sm:px-6 max-w-4xl mx-auto space-y-5 pb-6">
        <div
          className="flex items-center justify-between gap-2"
          style={{ paddingTop: 'max(18px, var(--safe-top))' }}
        >
          <button
            onClick={() => {
              setSelectedId(null);
              setEditingName(false);
            }}
            className="flex items-center gap-1.5 text-sm font-semibold text-accent cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Back
          </button>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handleExport(selected)}
              className="h-9 px-3 rounded-full bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text)] flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export
            </button>
            {!selected.isSmart && (
              <>
                <button
                  onClick={() => {
                    setRenameText(selected.name);
                    setEditingName(true);
                  }}
                  className="w-9 h-9 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text)] cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  onClick={async () => {
                    await deletePlaylist(selected.id);
                    setSelectedId(null);
                  }}
                  className="w-9 h-9 rounded-full bg-rose-500/15 flex items-center justify-center text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="p-5 rounded-3xl surface-card flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent-soft text-accent mb-2">
              {selected.isSmart ? <Sparkles className="w-3 h-3" /> : <ListMusic className="w-3 h-3" />}
              {selected.isSmart ? 'Smart Playlist' : 'Custom Playlist'}
            </div>
            {editingName ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await renamePlaylist(selected.id, renameText);
                  setEditingName(false);
                }}
                className="flex gap-2"
              >
                <input
                  autoFocus
                  value={renameText}
                  onChange={(e) => setRenameText(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-[var(--bg-subtle)] text-sm font-bold text-[var(--text)]"
                />
                <button
                  type="submit"
                  className="px-3 h-9 rounded-xl text-white text-xs font-semibold cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  Save
                </button>
              </form>
            ) : (
              <h1 className="text-2xl font-extrabold text-[var(--text)] truncate">{selected.name}</h1>
            )}
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              {selected.description || 'Local playlist'} • {plTracks.length} track(s)
              {!selected.isSmart && plTracks.length > 1 && ' • Drag handle to reorder'}
            </p>
          </div>

          {plTracks.length > 0 && (
            <button
              onClick={() => playTrack(plTracks[0], plTracks, true)}
              className="h-11 px-5 rounded-full text-white text-sm font-semibold flex items-center gap-2 shrink-0 shadow-lg cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              <Play className="w-4 h-4 fill-current" /> Play All
            </button>
          )}
        </div>

        {plTracks.length === 0 ? (
          <div className="py-12 text-center text-xs text-[var(--text-muted)] rounded-3xl surface-card">
            No tracks in this playlist yet. Use the menu on any song in Music Library to add it.
          </div>
        ) : (
          <div className="surface-card rounded-3xl p-2 space-y-0.5">
            {plTracks.map((track, idx) => (
              <div
                key={track.id}
                draggable={!selected.isSmart}
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => {
                  if (!selected.isSmart) e.preventDefault();
                }}
                onDrop={() => handleDrop(idx)}
                className={`flex items-center gap-1 rounded-2xl ${dragIdx === idx ? 'opacity-50' : ''}`}
              >
                {!selected.isSmart && (
                  <span
                    className="pl-1.5 text-[var(--text-muted)] cursor-grab active:cursor-grabbing shrink-0"
                    title="Drag to reorder"
                  >
                    <GripVertical className="w-4 h-4" />
                  </span>
                )}
                <div className="flex-1 min-w-0">
                  <TrackRow
                    track={track}
                    index={idx}
                    showIndex={selected.isSmart}
                    onPlay={() => playTrack(track, plTracks, true)}
                    extraAction={
                      !selected.isSmart ? (
                        <button
                          onClick={() => removeTrackFromPlaylist(selected.id, track.id)}
                          title="Remove from playlist"
                          className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : undefined
                    }
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="px-4 max-w-2xl mx-auto space-y-5 pb-6">
      <input
        ref={importRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => handleImport(e.target.files?.[0])}
      />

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
            <h1 className="text-[20px] font-bold text-[var(--text)] tracking-tight leading-none truncate">{tr('playlists')}</h1>
            <p className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
              {smartLists.length} smart • {customPlaylists.length} custom
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => importRef.current?.click()}
            title="Import playlist JSON"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Upload className="w-[18px] h-[18px]" />
          </button>
          <button
            onClick={() => setCreating((c) => !c)}
            aria-label="New playlist"
            className="h-9 px-3 rounded-full text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            <Plus className="w-4 h-4" /> New
          </button>
          {!isInstalled && (
            <button
              onClick={triggerInstall}
              aria-label="Install app"
              title={tr('downloadApp')}
              className="w-10 h-10 rounded-full flex items-center justify-center text-accent hover:bg-accent-soft cursor-pointer"
            >
              <Download className="w-[19px] h-[19px]" />
            </button>
          )}
        </div>
      </header>

      {creating && (
        <form onSubmit={handleCreate} className="p-4 rounded-3xl surface-card space-y-3 animate-slide-up">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Playlist name (e.g. Late Night Drive)"
            className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-subtle)] text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
          <input
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Optional description"
            className="w-full h-10 px-3.5 rounded-xl bg-[var(--bg-subtle)] text-xs text-[var(--text)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-4 h-9 rounded-full text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 h-9 rounded-full text-white text-xs font-semibold cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              Create
            </button>
          </div>
        </form>
      )}

      {/* Smart Playlists */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {tr('smartPlaylists')}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {smartLists.map((pl) => {
            const Icon =
              pl.smartRule === 'favorites'
                ? Heart
                : pl.smartRule === 'recently-played' || pl.smartRule === 'recently-added'
                  ? Clock
                  : Sparkles;
            return (
              <button
                key={pl.id}
                onClick={() => setSelectedId(pl.id)}
                className="p-4 rounded-3xl surface-card text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-2xl bg-accent-soft text-accent flex items-center justify-center mb-3">
                  <Icon className="w-5 h-5" />
                </div>
                <p className="text-sm font-bold text-[var(--text)] truncate">{pl.name}</p>
                <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">{pl.description}</p>
                <p className="text-[11px] font-semibold text-accent mt-2">{pl.trackIds.length} tracks</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Custom Playlists */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {tr('customPlaylists')}
        </h2>
        {customPlaylists.length === 0 ? (
          <div className="py-10 rounded-3xl surface-card text-center text-xs text-[var(--text-muted)]">
            No custom playlists yet. Create one above to organize your music.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {customPlaylists.map((pl) => (
              <button
                key={pl.id}
                onClick={() => setSelectedId(pl.id)}
                className="p-4 rounded-3xl surface-card flex items-center gap-3.5 text-left hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0"
                  style={{ background: 'linear-gradient(135deg, var(--accent), #6366F1)' }}
                >
                  <ListMusic className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[var(--text)] truncate">{pl.name}</p>
                  <p className="text-xs text-[var(--text-muted)]">{pl.trackIds.length} tracks</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
