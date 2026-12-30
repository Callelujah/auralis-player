import React, { useEffect, useState } from 'react';
import { Check, ListMusic, Plus, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { registerBackHandler } from '../services/nativeMedia';

export const AddToPlaylistModal: React.FC = () => {
  const {
    addToPlaylistTrack,
    setAddToPlaylistTrack,
    addToPlaylistVideo,
    setAddToPlaylistVideo,
    customPlaylists,
    createPlaylist,
    addTrackToPlaylist,
    addVideoToPlaylist,
    settings,
  } = useApp();
  const [newName, setNewName] = useState('');

  const isOpen = Boolean(addToPlaylistTrack || addToPlaylistVideo);
  const isAr = settings.language === 'ar';

  const close = () => {
    setAddToPlaylistTrack(null);
    setAddToPlaylistVideo(null);
  };

  useEffect(() => {
    if (!isOpen) return;
    return registerBackHandler(() => {
      close();
      return true;
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const targetTitle = addToPlaylistTrack?.title || addToPlaylistVideo?.title || '';

  const handleCreateAndAdd = async () => {
    if (!newName.trim()) return;
    const pl = await createPlaylist(newName.trim());
    if (addToPlaylistTrack) {
      await addTrackToPlaylist(pl.id, addToPlaylistTrack.id);
    } else if (addToPlaylistVideo) {
      await addVideoToPlaylist(pl.id, addToPlaylistVideo.id);
    }
    setNewName('');
    close();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm animate-fade-in"
      onClick={close}
    >
      <div
        className="w-full max-w-md glass rounded-t-3xl sm:rounded-3xl p-4 space-y-3.5 animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--text)]">
              {isAr ? 'إضافة إلى قائمة تشغيل' : 'Add to Playlist'}
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)] truncate">{targetTitle}</p>
          </div>
          <button
            onClick={close}
            className="w-7 h-7 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text)] cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={isAr ? 'اسم قائمة جديدة...' : 'New playlist name...'}
            onKeyDown={(e) => e.key === 'Enter' && handleCreateAndAdd()}
            className="flex-1 h-9 px-3 rounded-xl bg-[var(--bg-subtle)] text-xs text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
          <button
            onClick={handleCreateAndAdd}
            className="px-3 h-9 rounded-xl text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
            style={{ background: 'var(--accent)' }}
          >
            <Plus className="w-3.5 h-3.5" /> {isAr ? 'إنشاء' : 'Create'}
          </button>
        </div>

        <div className="max-h-60 overflow-y-auto space-y-1.5">
          {customPlaylists.length === 0 ? (
            <p className="text-[11px] text-center text-[var(--text-muted)] py-5">
              {isAr ? 'لا توجد قوائم بعد. أنشئ قائمة أعلاه!' : 'No custom playlists yet. Create one above!'}
            </p>
          ) : (
            customPlaylists.map((pl) => {
              const has = addToPlaylistTrack
                ? pl.trackIds.includes(addToPlaylistTrack.id)
                : addToPlaylistVideo
                  ? (pl.videoIds || []).includes(addToPlaylistVideo.id)
                  : false;
              const total = pl.trackIds.length + (pl.videoIds?.length || 0);
              return (
                <button
                  key={pl.id}
                  onClick={async () => {
                    if (!has) {
                      if (addToPlaylistTrack) await addTrackToPlaylist(pl.id, addToPlaylistTrack.id);
                      else if (addToPlaylistVideo) await addVideoToPlaylist(pl.id, addToPlaylistVideo.id);
                    }
                    close();
                  }}
                  className="w-full p-2.5 rounded-2xl surface-card flex items-center justify-between gap-2.5 hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ListMusic className="w-4 h-4 text-accent shrink-0" />
                    <div className="text-start min-w-0">
                      <p className="text-xs font-semibold text-[var(--text)] truncate">{pl.name}</p>
                      <p className="text-[10.5px] text-[var(--text-muted)]">{total} items</p>
                    </div>
                  </div>
                  {has && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
