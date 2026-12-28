import React, { useState } from 'react';
import { Check, ListMusic, Plus, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const AddToPlaylistModal: React.FC = () => {
  const {
    addToPlaylistTrack,
    setAddToPlaylistTrack,
    customPlaylists,
    createPlaylist,
    addTrackToPlaylist,
  } = useApp();
  const [newName, setNewName] = useState('');

  if (!addToPlaylistTrack) return null;

  const handleCreateAndAdd = async () => {
    if (!newName.trim()) return;
    const pl = await createPlaylist(newName.trim());
    await addTrackToPlaylist(pl.id, addToPlaylistTrack.id);
    setNewName('');
    setAddToPlaylistTrack(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md glass rounded-t-3xl sm:rounded-3xl p-5 space-y-4 animate-sheet-up">
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[var(--text)]">Add to Playlist</h2>
            <p className="text-xs text-[var(--text-secondary)] truncate">{addToPlaylistTrack.title}</p>
          </div>
          <button
            onClick={() => setAddToPlaylistTrack(null)}
            className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New playlist name..."
            onKeyDown={(e) => e.key === 'Enter' && handleCreateAndAdd()}
            className="flex-1 h-10 px-3 rounded-xl bg-[var(--bg-subtle)] text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
          <button
            onClick={handleCreateAndAdd}
            className="px-3.5 h-10 rounded-xl text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            <Plus className="w-4 h-4" /> Create
          </button>
        </div>

        <div className="max-h-64 overflow-y-auto space-y-1.5">
          {customPlaylists.length === 0 ? (
            <p className="text-xs text-center text-[var(--text-muted)] py-6">
              No custom playlists yet. Create one above!
            </p>
          ) : (
            customPlaylists.map((pl) => {
              const has = pl.trackIds.includes(addToPlaylistTrack.id);
              return (
                <button
                  key={pl.id}
                  onClick={async () => {
                    if (!has) await addTrackToPlaylist(pl.id, addToPlaylistTrack.id);
                    setAddToPlaylistTrack(null);
                  }}
                  className="w-full p-3 rounded-2xl surface-card flex items-center justify-between gap-3 hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ListMusic className="w-4 h-4 text-accent shrink-0" />
                    <div className="text-left min-w-0">
                      <p className="text-sm font-semibold text-[var(--text)] truncate">{pl.name}</p>
                      <p className="text-[11px] text-[var(--text-muted)]">{pl.trackIds.length} tracks</p>
                    </div>
                  </div>
                  {has && <Check className="w-4 h-4 text-emerald-500 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
