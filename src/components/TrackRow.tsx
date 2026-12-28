import React, { useState } from 'react';
import {
  CloudOff,
  Copy,
  Edit3,
  Heart,
  ListPlus,
  MoreVertical,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import type { MediaTrack } from '../types/media';
import { formatDuration } from '../services/formatSupport';
import { useApp } from '../context/AppContext';
import { Artwork } from './Artwork';

interface TrackRowProps {
  track: MediaTrack;
  index?: number;
  showIndex?: boolean;
  onPlay: () => void;
  extraAction?: React.ReactNode;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  showIndex = false,
  onPlay,
  extraAction,
}) => {
  const {
    currentTrack,
    isPlaying,
    toggleFavoriteTrack,
    addToQueue,
    setAddToPlaylistTrack,
    setEditingTrack,
    deleteTrack,
    settings,
  } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  const active = currentTrack?.id === track.id;
  const isOpus = track.extension.toLowerCase() === 'opus';
  const isLossless = ['flac', 'wav', 'alac', 'aiff', 'aif'].includes(track.extension.toLowerCase());

  return (
    <div
      className={`group relative flex items-center gap-3 px-2.5 py-2 rounded-2xl transition-colors ${
        active ? 'bg-accent-soft' : 'hover:bg-[var(--bg-subtle)]'
      }`}
    >
      <div
        onClick={onPlay}
        className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer"
      >
        {showIndex && (
          <span
            className="w-6 text-center text-xs font-medium shrink-0 tabular-nums"
            style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            {active && isPlaying ? (
              <span className="inline-flex items-end gap-[2px] h-3">
                {[0, 0.2, 0.38].map((d, i) => (
                  <span
                    key={i}
                    className="w-[2px] h-full rounded-full animate-eq-bar"
                    style={{ background: 'var(--accent)', animationDelay: `${d}s` }}
                  />
                ))}
              </span>
            ) : (
              (index ?? 0) + 1
            )}
          </span>
        )}

        <div className="relative shrink-0">
          <Artwork
            src={track.artwork}
            alt={track.title}
            colors={track.dominantColors}
            shape={settings.appearance.artworkShape === 'circle' ? 'circle' : 'rounded'}
            size="sm"
          />
          {active && (
            <div className="absolute inset-0 rounded-2xl bg-black/35 flex items-center justify-center">
              <Play className="w-4 h-4 text-white fill-white" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p
            className="text-[14px] font-semibold truncate"
            style={{ color: active ? 'var(--accent)' : 'var(--text)' }}
          >
            {track.title}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5 text-[12px] text-[var(--text-secondary)] truncate">
            <span className="truncate">{track.artist}</span>
            <span className="opacity-35">•</span>
            <span
              className={`shrink-0 uppercase text-[9.5px] font-bold px-1.5 py-[1px] rounded-md tracking-wider ${
                isOpus
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : isLossless
                    ? 'bg-sky-500/15 text-sky-500'
                    : track.playbackSupport === 'unsupported'
                      ? 'bg-rose-500/15 text-rose-500'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
              }`}
            >
              {track.extension}
            </span>
            {track.isDuplicateOf && (
              <span
                title="Duplicate detected"
                className="inline-flex items-center gap-0.5 shrink-0 text-[9.5px] font-semibold px-1.5 py-[1px] rounded-md bg-amber-500/15 text-amber-500"
              >
                <Copy className="w-2.5 h-2.5" /> DUP
              </span>
            )}
            {!track.hasOfflineCopy && track.sourceType === 'session' && (
              <span title="Session only (not cached offline)" className="shrink-0 text-[var(--text-muted)]">
                <CloudOff className="w-3 h-3" />
              </span>
            )}
          </div>
        </div>
      </div>

      <span className="hidden sm:inline text-xs tabular-nums text-[var(--text-muted)] shrink-0">
        {formatDuration(track.duration)}
      </span>

      <button
        onClick={() => toggleFavoriteTrack(track.id)}
        aria-label={track.favorite ? 'Remove from favorites' : 'Add to favorites'}
        className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[var(--bg-hover)] transition-colors shrink-0 cursor-pointer"
      >
        <Heart
          className="w-4 h-4 transition-colors"
          style={{
            color: track.favorite ? '#F43F5E' : 'var(--text-muted)',
            fill: track.favorite ? '#F43F5E' : 'none',
          }}
        />
      </button>

      {extraAction}

      <div className="relative shrink-0">
        <button
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Track options"
          className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
        >
          <MoreVertical className="w-4 h-4" />
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
            <div className="absolute end-0 top-9 z-50 w-48 glass rounded-2xl shadow-[var(--shadow-float)] py-1.5 animate-fade-in">
              <button
                onClick={() => {
                  addToQueue(track);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add to Queue
              </button>
              <button
                onClick={() => {
                  setAddToPlaylistTrack(track);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <ListPlus className="w-3.5 h-3.5" /> Add to Playlist
              </button>
              <button
                onClick={() => {
                  setEditingTrack(track);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit Info & Lyrics
              </button>
              <div className="my-1 border-t border-[var(--border)]" />
              <button
                onClick={() => {
                  deleteTrack(track.id);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove from Library
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
