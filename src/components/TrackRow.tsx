import React, { useEffect, useState } from 'react';
import {
  CloudOff,
  Copy,
  Edit3,
  Heart,
  Info,
  ListEnd,
  ListPlus,
  MoreVertical,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import type { MediaTrack } from '../types/media';
import { formatBytes, formatDuration } from '../services/formatSupport';
import { registerBackHandler } from '../services/nativeMedia';
import { useApp } from '../context/AppContext';
import { Artwork } from './Artwork';

interface TrackRowProps {
  track: MediaTrack;
  index?: number;
  showIndex?: boolean;
  minimal?: boolean;
  onPlay: () => void;
  extraAction?: React.ReactNode;
}

export const TrackRow: React.FC<TrackRowProps> = ({
  track,
  index,
  showIndex = false,
  minimal = false,
  onPlay,
  extraAction,
}) => {
  const {
    currentTrack,
    isPlaying,
    toggleFavoriteTrack,
    addToQueue,
    playNextInQueue,
    setAddToPlaylistTrack,
    setEditingTrack,
    requestDeleteTrack,
    hydrateTrackArtwork,
    notify,
    tr,
  } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);

  // Lazy load embedded/MediaStore album art on Android APK
  useEffect(() => {
    if (track.nativeMediaId && !track.artwork) {
      hydrateTrackArtwork(track);
    }
  }, [track.id, track.nativeMediaId, track.artwork, hydrateTrackArtwork]);

  // Close 3-dot menu on hardware Back press
  useEffect(() => {
    if (!menuOpen) return;
    return registerBackHandler(() => {
      setMenuOpen(false);
      return true;
    });
  }, [menuOpen]);

  const active = currentTrack?.id === track.id;
  const extUpper = track.extension.toUpperCase();
  const isOpus = track.extension.toLowerCase() === 'opus';
  const isLossless = ['flac', 'wav', 'alac', 'aiff', 'aif'].includes(track.extension.toLowerCase());
  const albumLabel =
    track.album && track.album !== 'Single / Unknown Album'
      ? track.album
      : tr('unknownAlbum');

  const handleShareStatus = async () => {
    const text = `🎧 Now listening on Aura\n${track.title}\n${track.artist} • ${albumLabel} (${extUpper})\n— Developed by Mohannad Gamal`;
    try {
      if (navigator.share) {
        await navigator.share({ title: track.title, text });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        notify('Status card text copied to clipboard!', 'success');
      }
    } catch {
      // cancelled share
    }
    setMenuOpen(false);
  };

  const handleShowInfo = () => {
    notify(
      `${extUpper} • ${formatDuration(track.duration)} • ${formatBytes(track.fileSize)} • ${track.folderPath}`,
      'info'
    );
    setMenuOpen(false);
  };

  return (
    <div
      className={`group relative flex items-center gap-2.5 px-1.5 py-2 rounded-2xl transition-colors ${
        active && !minimal ? 'bg-accent-soft' : 'hover:bg-[var(--bg-subtle)]'
      }`}
    >
      <div
        onClick={onPlay}
        className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer"
      >
        {showIndex && (
          <span
            className="w-5 text-center text-xs font-medium shrink-0 tabular-nums"
            style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            {(index ?? 0) + 1}
          </span>
        )}

        <div className="relative shrink-0">
          <Artwork
            src={track.artwork}
            alt={track.title}
            colors={track.dominantColors}
            shape="rounded"
            size="sm"
            monogram
            cornerNote
            className="ring-1 ring-white/8"
          />
        </div>

        <div className="min-w-0 flex-1">
          <p
            className="text-[14.5px] font-medium truncate leading-snug"
            style={{ color: active ? 'var(--accent)' : 'var(--text)' }}
          >
            {track.title}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5 text-[12px] text-[var(--text-muted)] truncate">
            <span
              className={`shrink-0 inline-flex items-center justify-center rounded-[4px] border px-1 text-[8.5px] font-bold uppercase leading-[13px] ${
                isOpus
                  ? 'border-emerald-500/45 text-emerald-500'
                  : isLossless
                    ? 'border-sky-500/45 text-sky-400'
                    : track.playbackSupport === 'unsupported'
                      ? 'border-rose-500/45 text-rose-400'
                      : 'border-[var(--border-strong)] text-[var(--text-muted)]'
              }`}
            >
              {isOpus || isLossless || track.playbackSupport === 'unsupported' ? extUpper : '—'}
            </span>
            <span className="truncate">
              {track.artist} | {albumLabel}
            </span>
            {track.isDuplicateOf && (
              <span
                title="Duplicate detected"
                className="inline-flex items-center gap-0.5 shrink-0 text-[9px] font-semibold px-1 rounded bg-amber-500/15 text-amber-500"
              >
                <Copy className="w-2.5 h-2.5" />
              </span>
            )}
            {!track.hasOfflineCopy && track.sourceType === 'session' && (
              <CloudOff className="w-3 h-3 shrink-0 opacity-60" />
            )}
          </div>
        </div>
      </div>

      {/* Animated Equalizer Bars on the currently playing row (matches reference) */}
      {active && (
        <span
          className="inline-flex items-end gap-[2.5px] h-4 px-1 shrink-0"
          aria-label={isPlaying ? 'Playing' : 'Paused'}
        >
          {[0, 0.25, 0.12, 0.35].map((delay, i) => (
            <span
              key={i}
              className={`w-[2.5px] rounded-full ${isPlaying ? 'animate-eq-bar' : 'h-1.5 opacity-60'}`}
              style={{
                background: 'var(--accent)',
                height: isPlaying ? '100%' : undefined,
                animationDelay: `${delay}s`,
              }}
            />
          ))}
        </span>
      )}

      {!minimal && (
        <button
          onClick={() => toggleFavoriteTrack(track.id)}
          aria-label={track.favorite ? 'Remove from favorites' : 'Add to favorites'}
          className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[var(--bg-hover)] transition-colors shrink-0 cursor-pointer"
        >
          <Heart
            className="w-3.5 h-3.5 transition-colors"
            style={{
              color: track.favorite ? '#F43F5E' : 'var(--text-muted)',
              fill: track.favorite ? '#F43F5E' : 'none',
            }}
          />
        </button>
      )}

      {extraAction}

      <div className="relative shrink-0">
        <button
          onClick={() => setMenuOpen((o) => !o)}
          aria-label="Track options"
          className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
        >
          <MoreVertical className="w-3.5 h-3.5" />
        </button>
        {menuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
            <div className="absolute end-0 top-9 z-50 w-52 glass rounded-2xl shadow-[var(--shadow-float)] py-1.5 animate-fade-in">
              <button
                onClick={() => {
                  playNextInQueue(track);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-start text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <ListEnd className="w-3.5 h-3.5" /> {tr('playNext')}
              </button>
              <button
                onClick={() => {
                  addToQueue(track);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-start text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add to Queue
              </button>
              <button
                onClick={() => {
                  setAddToPlaylistTrack(track);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-start text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <ListPlus className="w-3.5 h-3.5" /> Add to Playlist
              </button>
              <button
                onClick={() => {
                  toggleFavoriteTrack(track.id);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-start text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Heart
                  className="w-3.5 h-3.5"
                  style={{
                    color: track.favorite ? '#F43F5E' : undefined,
                    fill: track.favorite ? '#F43F5E' : 'none',
                  }}
                />
                {track.favorite ? 'Remove Favorite' : 'Add to Favourites'}
              </button>
              <button
                onClick={handleShareStatus}
                className="w-full px-3.5 py-2 text-start text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" /> {tr('shareStatus')}
              </button>
              <button
                onClick={() => {
                  setEditingTrack(track);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-start text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" /> Edit Info & Lyrics
              </button>
              <button
                onClick={handleShowInfo}
                className="w-full px-3.5 py-2 text-start text-xs font-medium flex items-center gap-2.5 text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" /> {tr('trackInfo')}
              </button>
              <div className="my-1 border-t border-[var(--border)]" />
              <button
                onClick={() => {
                  requestDeleteTrack(track);
                  setMenuOpen(false);
                }}
                className="w-full px-3.5 py-2 text-start text-xs font-medium flex items-center gap-2.5 text-rose-500 hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> {track.nativeMediaId ? 'Delete from Device' : 'Remove from Library'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
