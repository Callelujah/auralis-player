import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Download,
  Edit3,
  Film,
  GripVertical,
  Heart,
  ListMusic,
  Music2,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { registerBackHandler } from '../services/nativeMedia';
import type { Playlist } from '../types/media';
import { TrackRow } from '../components/TrackRow';
import { formatDuration } from '../services/formatSupport';

export const PlaylistsPage: React.FC = () => {
  const {
    allPlaylists,
    customPlaylists,
    tracks,
    videos,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
    addTrackToPlaylist,
    addVideoToPlaylist,
    removeVideoFromPlaylist,
    reorderPlaylistTracks,
    playTrack,
    openVideo,
    setActiveTab,
    playlistSelectHint,
    setPlaylistSelectHint,
    isInstalled,
    isNativeApp,
    triggerInstall,
    settings,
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
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerTab, setPickerTab] = useState<'audio' | 'video'>('audio');
  const importRef = useRef<HTMLInputElement>(null);

  const isAr = settings.language === 'ar';

  useEffect(() => {
    if (playlistSelectHint) {
      setSelectedId(playlistSelectHint);
      setPlaylistSelectHint(null);
    }
  }, [playlistSelectHint, setPlaylistSelectHint]);

  // Android Back Button: picker -> rename/create -> playlist detail -> playlists list
  useEffect(() => {
    if (!selectedId && !creating && !editingName && !pickerOpen) return;
    return registerBackHandler(() => {
      if (pickerOpen) {
        setPickerOpen(false);
        return true;
      }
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
  }, [selectedId, creating, editingName, pickerOpen]);

  const selected = allPlaylists.find((p) => p.id === selectedId) || null;
  const smartLists = allPlaylists.filter((p) => p.isSmart);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const pl = await createPlaylist(newName, newDesc);
    setNewName('');
    setNewDesc('');
    setCreating(false);
    setSelectedId(pl.id);
  };

  const handleExport = (pl: Playlist) => {
    const data = {
      app: 'AuraPlaylist',
      version: 3,
      name: pl.name,
      description: pl.description,
      tracks: pl.trackIds
        .map((id) => tracks.find((t) => t.id === id))
        .filter(Boolean)
        .map((t) => ({ title: t!.title, artist: t!.artist, fileName: t!.fileName, fingerprint: t!.fingerprint })),
      videos: (pl.videoIds || [])
        .map((id) => videos.find((v) => v.id === id))
        .filter(Boolean)
        .map((v) => ({ title: v!.title, fileName: v!.fileName, fingerprint: v!.fingerprint })),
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
        tracks?: { fingerprint?: string; fileName?: string }[];
        videos?: { fingerprint?: string; fileName?: string }[];
      };
      const pl = await createPlaylist(
        json.name || file.name.replace(/\.json$/i, ''),
        json.description || 'Imported playlist'
      );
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
      for (const ref of json.videos || []) {
        const found = videos.find(
          (v) =>
            (ref.fingerprint && v.fingerprint === ref.fingerprint) ||
            (ref.fileName && v.fileName === ref.fileName)
        );
        if (found) {
          await addVideoToPlaylist(pl.id, found.id);
          matched++;
        }
      }
      notify(`Imported playlist with ${matched} matched item(s).`, 'success');
    } catch {
      notify('Invalid playlist JSON file.', 'error');
    }
  };

  // ===================================
  // PLAYLIST DETAIL VIEW (Audio + Video)
  // ===================================
  if (selected) {
    const plTracks = selected.trackIds
      .map((id) => tracks.find((t) => t.id === id))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
    const plVideos = (selected.videoIds || [])
      .map((id) => videos.find((v) => v.id === id))
      .filter((v): v is NonNullable<typeof v> => Boolean(v));
    const totalCount = plTracks.length + plVideos.length;

    const handleDrop = async (targetIdx: number) => {
      if (dragIdx === null || dragIdx === targetIdx || selected.isSmart) return;
      const next = [...selected.trackIds];
      const [moved] = next.splice(dragIdx, 1);
      next.splice(targetIdx, 0, moved);
      await reorderPlaylistTracks(selected.id, next);
      setDragIdx(null);
    };

    return (
      <div className="px-4 max-w-2xl mx-auto space-y-4 pb-6">
        <div
          className="flex items-center justify-between gap-2"
          style={{ paddingTop: 'max(14px, var(--safe-top))' }}
        >
          <button
            onClick={() => {
              setSelectedId(null);
              setEditingName(false);
            }}
            className="flex items-center gap-1.5 text-xs font-semibold text-accent cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {tr('back')}
          </button>

          <div className="flex items-center gap-1.5">
            {!selected.isSmart && (
              <button
                onClick={() => {
                  setPickerTab('audio');
                  setPickerOpen(true);
                }}
                className="h-8 px-3 rounded-full text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                <Plus className="w-3.5 h-3.5" /> {isAr ? 'إضافة وسائط' : 'Add Media'}
              </button>
            )}
            <button
              onClick={() => handleExport(selected)}
              className="h-8 px-2.5 rounded-full bg-[var(--bg-subtle)] text-[11px] font-semibold text-[var(--text)] flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
            </button>
            {!selected.isSmart && (
              <>
                <button
                  onClick={() => {
                    setRenameText(selected.name);
                    setEditingName(true);
                  }}
                  className="w-8 h-8 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text)] cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={async () => {
                    await deletePlaylist(selected.id);
                    setSelectedId(null);
                  }}
                  className="w-8 h-8 rounded-full bg-rose-500/15 flex items-center justify-center text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="p-4 rounded-2xl surface-card flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-accent-soft text-accent mb-1.5">
              {selected.isSmart ? <Sparkles className="w-2.5 h-2.5" /> : <ListMusic className="w-2.5 h-2.5" />}
              {selected.isSmart ? (isAr ? 'قائمة ذكية' : 'Smart Playlist') : (isAr ? 'قائمة مخصصة' : 'Custom Playlist')}
            </div>
            {editingName ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await renamePlaylist(selected.id, renameText);
                  setEditingName(false);
                }}
                className="flex gap-2 mt-1"
              >
                <input
                  autoFocus
                  value={renameText}
                  onChange={(e) => setRenameText(e.target.value)}
                  className="flex-1 h-8 px-2.5 rounded-xl bg-[var(--bg-subtle)] text-xs font-bold text-[var(--text)]"
                />
                <button
                  type="submit"
                  className="px-3 h-8 rounded-xl text-white text-[11px] font-semibold cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  {isAr ? 'حفظ' : 'Save'}
                </button>
              </form>
            ) : (
              <h1 className="text-lg font-bold text-[var(--text)] truncate">{selected.name}</h1>
            )}
            <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 tabular-nums">
              {plTracks.length} {isAr ? 'صوت' : 'audio'} • {plVideos.length} {isAr ? 'فيديو' : 'video'}
            </p>
          </div>

          {plTracks.length > 0 && (
            <button
              onClick={() => playTrack(plTracks[0], plTracks, true)}
              className="w-10 h-10 rounded-full text-white flex items-center justify-center shrink-0 shadow-lg cursor-pointer"
              style={{ background: 'var(--accent)' }}
              aria-label="Play all"
            >
              <Play className="w-4 h-4 fill-current ms-0.5" />
            </button>
          )}
        </div>

        {totalCount === 0 ? (
          <div className="py-10 px-4 text-center text-xs text-[var(--text-muted)] rounded-2xl surface-card space-y-3">
            <p>
              {isAr
                ? 'لا توجد ملفات في هذه القائمة بعد.'
                : 'No audio or video items in this playlist yet.'}
            </p>
            {!selected.isSmart && (
              <button
                onClick={() => {
                  setPickerTab('audio');
                  setPickerOpen(true);
                }}
                className="h-9 px-4 rounded-full text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                <Plus className="w-3.5 h-3.5" /> {isAr ? 'إضافة صوتيات أو فيديوهات' : 'Add Audio or Videos'}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {plTracks.length > 0 && (
              <section className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-1 flex items-center gap-1.5">
                  <Music2 className="w-3 h-3" /> {tr('songs')} ({plTracks.length})
                </p>
                <div className="surface-card rounded-2xl p-1.5 space-y-0.5">
                  {plTracks.map((track, idx) => (
                    <div
                      key={track.id}
                      draggable={!selected.isSmart}
                      onDragStart={() => setDragIdx(idx)}
                      onDragOver={(e) => {
                        if (!selected.isSmart) e.preventDefault();
                      }}
                      onDrop={() => handleDrop(idx)}
                      className={`flex items-center gap-0.5 rounded-2xl ${dragIdx === idx ? 'opacity-50' : ''}`}
                    >
                      {!selected.isSmart && (
                        <span className="ps-1 text-[var(--text-muted)] cursor-grab shrink-0">
                          <GripVertical className="w-3.5 h-3.5" />
                        </span>
                      )}
                      <div className="flex-1 min-w-0">
                        <TrackRow
                          track={track}
                          minimal
                          onPlay={() => playTrack(track, plTracks, true)}
                          extraAction={
                            !selected.isSmart ? (
                              <button
                                onClick={() => removeTrackFromPlaylist(selected.id, track.id)}
                                title={isAr ? 'إزالة من القائمة' : 'Remove from playlist'}
                                className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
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
              </section>
            )}

            {plVideos.length > 0 && (
              <section className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-1 flex items-center gap-1.5">
                  <Film className="w-3 h-3" /> {tr('videos')} ({plVideos.length})
                </p>
                <div className="surface-card rounded-2xl p-1.5 space-y-1">
                  {plVideos.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[var(--bg-subtle)]"
                    >
                      <div
                        onClick={() => openVideo(v)}
                        className="relative w-16 h-10 rounded-lg overflow-hidden bg-zinc-900 shrink-0 cursor-pointer flex items-center justify-center"
                      >
                        {v.thumbnail ? (
                          <img src={v.thumbnail} alt={v.title} className="w-full h-full object-cover" />
                        ) : (
                          <Film className="w-4 h-4 text-white/40" />
                        )}
                      </div>
                      <div onClick={() => openVideo(v)} className="min-w-0 flex-1 cursor-pointer">
                        <p className="text-xs font-semibold text-[var(--text)] truncate">{v.title}</p>
                        <p className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                          {v.extension.toUpperCase()} • {formatDuration(v.duration)}
                        </p>
                      </div>
                      {!selected.isSmart && (
                        <button
                          onClick={() => removeVideoFromPlaylist(selected.id, v.id)}
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Multi-Select Add Audio / Video Modal */}
        {pickerOpen && !selected.isSmart && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in"
            onClick={() => setPickerOpen(false)}
          >
            <div
              className="w-full max-w-md max-h-[82dvh] flex flex-col glass rounded-t-3xl sm:rounded-3xl p-4 animate-sheet-up"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-[var(--text)]">
                  {isAr ? `إضافة إلى "${selected.name}"` : `Add to "${selected.name}"`}
                </h2>
                <button
                  onClick={() => setPickerOpen(false)}
                  className="w-7 h-7 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text)] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex gap-2 mb-3">
                <button
                  onClick={() => setPickerTab('audio')}
                  className={`flex-1 h-8 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    pickerTab === 'audio' ? 'text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                  style={pickerTab === 'audio' ? { background: 'var(--accent)' } : undefined}
                >
                  <Music2 className="w-3.5 h-3.5" /> {tr('songs')} ({tracks.length})
                </button>
                <button
                  onClick={() => setPickerTab('video')}
                  className={`flex-1 h-8 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    pickerTab === 'video' ? 'text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                  style={pickerTab === 'video' ? { background: 'var(--accent)' } : undefined}
                >
                  <Film className="w-3.5 h-3.5" /> {tr('videos')} ({videos.length})
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-1">
                {pickerTab === 'audio' ? (
                  tracks.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[var(--text-muted)]">No audio files found.</p>
                  ) : (
                    tracks.map((trItem) => {
                      const inPl = selected.trackIds.includes(trItem.id);
                      return (
                        <button
                          key={trItem.id}
                          onClick={() =>
                            inPl
                              ? removeTrackFromPlaylist(selected.id, trItem.id)
                              : addTrackToPlaylist(selected.id, trItem.id)
                          }
                          className={`w-full p-2 rounded-xl flex items-center gap-2.5 text-start cursor-pointer ${
                            inPl ? 'bg-accent-soft' : 'hover:bg-[var(--bg-subtle)]'
                          }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                              inPl ? 'border-transparent text-white' : 'border-[var(--border-strong)]'
                            }`}
                            style={inPl ? { background: 'var(--accent)' } : undefined}
                          >
                            {inPl && <Check className="w-3 h-3" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[var(--text)] truncate">{trItem.title}</p>
                            <p className="text-[10.5px] text-[var(--text-muted)] truncate">{trItem.artist}</p>
                          </div>
                        </button>
                      );
                    })
                  )
                ) : videos.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[var(--text-muted)]">No videos found.</p>
                ) : (
                  videos.map((vItem) => {
                    const inPl = (selected.videoIds || []).includes(vItem.id);
                    return (
                      <button
                        key={vItem.id}
                        onClick={() =>
                          inPl
                            ? removeVideoFromPlaylist(selected.id, vItem.id)
                            : addVideoToPlaylist(selected.id, vItem.id)
                        }
                        className={`w-full p-2 rounded-xl flex items-center gap-2.5 text-start cursor-pointer ${
                          inPl ? 'bg-accent-soft' : 'hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                            inPl ? 'border-transparent text-white' : 'border-[var(--border-strong)]'
                          }`}
                          style={inPl ? { background: 'var(--accent)' } : undefined}
                        >
                          {inPl && <Check className="w-3 h-3" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[var(--text)] truncate">{vItem.title}</p>
                          <p className="text-[10.5px] text-[var(--text-muted)] truncate">
                            {vItem.extension.toUpperCase()} • {formatDuration(vItem.duration)}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <button
                onClick={() => setPickerOpen(false)}
                className="mt-3 w-full h-9 rounded-xl text-white text-xs font-semibold cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                {isAr ? 'تم' : 'Done'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ===================================
  // PLAYLISTS HUB
  // ===================================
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
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setActiveTab('home')}
            aria-label={tr('back')}
            className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[19px] font-bold text-[var(--text)] tracking-tight leading-none truncate">
              {tr('playlists')}
            </h1>
            <p className="text-[10.5px] text-[var(--text-muted)] mt-0.5 tabular-nums">
              {smartLists.length} smart • {customPlaylists.length} custom
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => importRef.current?.click()}
            title="Import playlist JSON"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Upload className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCreating((c) => !c)}
            aria-label="New playlist"
            className="h-8 px-3 rounded-full text-white text-[11.5px] font-semibold flex items-center gap-1 cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            <Plus className="w-3.5 h-3.5" /> {isAr ? 'جديدة' : 'New'}
          </button>
          {!isInstalled && !isNativeApp && (
            <button
              onClick={triggerInstall}
              aria-label="Install app"
              className="w-8 h-8 rounded-full flex items-center justify-center text-accent hover:bg-accent-soft cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {creating && (
        <form onSubmit={handleCreate} className="p-3.5 rounded-2xl surface-card space-y-2.5 animate-slide-up">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={isAr ? 'اسم القائمة (مثال: سهرة هادئة)' : 'Playlist name (e.g. Late Night)'}
            className="w-full h-9 px-3 rounded-xl bg-[var(--bg-subtle)] text-xs text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
          <input
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder={isAr ? 'وصف اختياري' : 'Optional description'}
            className="w-full h-9 px-3 rounded-xl bg-[var(--bg-subtle)] text-xs text-[var(--text)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-3 h-8 rounded-full text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-4 h-8 rounded-full text-white text-xs font-semibold cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              {isAr ? 'إنشاء وإضافة' : 'Create'}
            </button>
          </div>
        </form>
      )}

      {/* Smart Playlists */}
      <section className="space-y-2.5">
        <h2 className="text-[11.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {tr('smartPlaylists')}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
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
                className="p-3 rounded-2xl surface-card text-start hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-xl bg-accent-soft text-accent flex items-center justify-center mb-2">
                  <Icon className="w-4 h-4" />
                </div>
                <p className="text-xs font-bold text-[var(--text)] truncate">{pl.name}</p>
                <p className="text-[10.5px] text-[var(--text-muted)] truncate mt-0.5 tabular-nums">
                  {pl.trackIds.length} tracks
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Custom Playlists (Audio + Video) */}
      <section className="space-y-2.5">
        <h2 className="text-[11.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          {tr('customPlaylists')}
        </h2>
        {customPlaylists.length === 0 ? (
          <div className="py-8 px-4 rounded-2xl surface-card text-center text-xs text-[var(--text-muted)] space-y-2">
            <p>
              {isAr
                ? 'لا توجد قوائم مخصصة بعد. أنشئ قائمة تجمع الصوتيات والفيديوهات التي تحبها!'
                : 'No custom playlists yet. Create one for your favorite audio & videos!'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {customPlaylists.map((pl) => {
              const vc = pl.videoIds?.length || 0;
              return (
                <button
                  key={pl.id}
                  onClick={() => setSelectedId(pl.id)}
                  className="p-3 rounded-2xl surface-card flex items-center gap-3 text-start hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0"
                    style={{ background: 'linear-gradient(135deg, var(--accent), #6366F1)' }}
                  >
                    <ListMusic className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-[var(--text)] truncate">{pl.name}</p>
                    <p className="text-[10.5px] text-[var(--text-muted)] tabular-nums">
                      {pl.trackIds.length} audio{vc > 0 ? ` • ${vc} video` : ''}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
