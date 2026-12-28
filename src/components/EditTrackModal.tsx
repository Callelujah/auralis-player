import React, { useEffect, useState } from 'react';
import { Save, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const EditTrackModal: React.FC = () => {
  const { editingTrack, setEditingTrack, updateTrackInfo } = useApp();
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [genre, setGenre] = useState('');
  const [year, setYear] = useState('');
  const [lyrics, setLyrics] = useState('');

  useEffect(() => {
    if (editingTrack) {
      setTitle(editingTrack.title);
      setArtist(editingTrack.artist);
      setAlbum(editingTrack.album);
      setGenre(editingTrack.genre);
      setYear(editingTrack.year || '');
      setLyrics(editingTrack.lyrics || '');
    }
  }, [editingTrack]);

  if (!editingTrack) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateTrackInfo({
      ...editingTrack,
      title: title.trim() || editingTrack.title,
      artist: artist.trim() || 'Unknown Artist',
      album: album.trim() || 'Unknown Album',
      genre: genre.trim() || 'Music',
      year: year.trim() || undefined,
      lyrics: lyrics.trim() || undefined,
    });
    setEditingTrack(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
      <form
        onSubmit={handleSave}
        className="w-full max-w-md max-h-[88dvh] overflow-y-auto glass rounded-t-3xl sm:rounded-3xl p-5 space-y-4 animate-sheet-up"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[var(--text)]">Edit Track Info</h2>
          <button
            type="button"
            onClick={() => setEditingTrack(null)}
            className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] truncate">
          File: {editingTrack.fileName}
        </p>

        <div className="space-y-3">
          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Artist</span>
            <input
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              className="mt-1 w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </label>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block col-span-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Album</span>
              <input
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                className="mt-1 w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[var(--text-secondary)]">Year</span>
              <input
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="2026"
                className="mt-1 w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Genre</span>
            <input
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="mt-1 w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Lyrics</span>
            <textarea
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
              rows={4}
              placeholder="Paste song lyrics here..."
              className="mt-1 w-full p-3 rounded-xl bg-[var(--bg-subtle)] text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] resize-none"
            />
          </label>
        </div>

        <button
          type="submit"
          className="w-full h-11 rounded-2xl text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg cursor-pointer"
          style={{ background: 'var(--accent)' }}
        >
          <Save className="w-4 h-4" /> Save Changes
        </button>
      </form>
    </div>
  );
};
