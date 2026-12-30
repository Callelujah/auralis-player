import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Eye,
  EyeOff,
  Film,
  Heart,
  ListPlus,
  Play,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { registerBackHandler } from '../services/nativeMedia';
import { formatBytes, formatDuration } from '../services/formatSupport';

export const VideosPage: React.FC = () => {
  const {
    videos,
    openVideo,
    setActiveTab,
    toggleFavoriteVideo,
    toggleHiddenVideo,
    setAddToPlaylistVideo,
    requestDeleteVideo,
    setSearchModalOpen,
    isInstalled,
    isNativeApp,
    nativePermission,
    scanningDevice,
    requestAndScanDeviceMedia,
    rescanDeviceMedia,
    hydrateVideoThumbnail,
    triggerInstall,
    settings,
    updateVideoSettings,
    tr,
  } = useApp();

  const [filter, setFilter] = useState<'all' | 'recent' | 'favorites' | 'hidden'>('all');

  // Android Back Button: filter sub-tab -> 'all'
  useEffect(() => {
    if (filter === 'all') return;
    return registerBackHandler(() => {
      setFilter('all');
      return true;
    });
  }, [filter]);

  const visibleVideos = useMemo(() => {
    if (filter === 'hidden') return videos.filter((v) => v.hidden);
    const pool = settings.video.showHidden ? videos : videos.filter((v) => !v.hidden);
    if (filter === 'favorites') return pool.filter((v) => v.favorite);
    if (filter === 'recent') {
      return [...pool]
        .filter((v) => v.lastWatched)
        .sort((a, b) => (b.lastWatched || 0) - (a.lastWatched || 0));
    }
    return pool;
  }, [videos, filter, settings.video.showHidden]);

  const hiddenCount = videos.filter((v) => v.hidden).length;

  return (
    <div className="px-4 max-w-2xl mx-auto space-y-4 pb-6">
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
            <h1 className="text-[20px] font-bold text-[var(--text)] tracking-tight leading-none truncate">{tr('videos')}</h1>
            <p className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
              {videos.filter((v) => !v.hidden).length} visible
              {hiddenCount > 0 ? ` • ${hiddenCount} hidden` : ''}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {isNativeApp && (
            <button
              onClick={() => (nativePermission?.granted ? rescanDeviceMedia(false) : requestAndScanDeviceMedia())}
              aria-label="Scan videos"
              title="Scan device videos"
              className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              <RefreshCw className={`w-[18px] h-[18px] ${scanningDevice ? 'animate-spin text-accent' : ''}`} />
            </button>
          )}
          <button
            onClick={() => setSearchModalOpen(true)}
            aria-label="Search"
            className="w-10 h-10 rounded-full flex items-center justify-center text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Search className="w-[19px] h-[19px]" />
          </button>
          {!isInstalled && !isNativeApp && (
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

      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]">
        <div className="flex gap-5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'recent', label: tr('recentWatched') },
              { id: 'favorites', label: tr('favorites') },
              { id: 'hidden', label: `Hidden (${hiddenCount})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`pb-2.5 text-[13px] font-semibold shrink-0 cursor-pointer ${
                filter === f.id ? 'android-tab-active' : 'text-[var(--text-muted)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => updateVideoSettings({ showHidden: !settings.video.showHidden })}
          className="pb-2 text-[11px] font-medium text-[var(--text-muted)] hover:text-accent flex items-center gap-1 shrink-0 cursor-pointer"
        >
          {settings.video.showHidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{settings.video.showHidden ? 'Hide hidden' : tr('showHidden')}</span>
        </button>
      </div>

      {visibleVideos.length === 0 ? (
        <div className="py-7 px-4 rounded-2xl surface-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
              <Film className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-[var(--text)]">
                {filter === 'hidden'
                  ? 'No hidden videos'
                  : filter === 'recent'
                    ? 'No watched videos yet'
                    : 'No videos imported yet'}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                MP4, WebM, MKV, MOV, AVI, 3GP, M4V, OGV
              </p>
            </div>
          </div>
          {filter === 'all' && (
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
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {visibleVideos.map((v) => {
            if (v.nativeMediaId && !v.thumbnail) {
              hydrateVideoThumbnail(v);
            }
            const resumePct =
              v.duration > 0 && v.resumePosition > 2
                ? Math.min(100, (v.resumePosition / v.duration) * 100)
                : 0;
            return (
              <div
                key={v.id}
                className="rounded-3xl surface-card overflow-hidden group transition-transform hover:-translate-y-0.5"
              >
                <div
                  onClick={() => openVideo(v)}
                  className="relative aspect-video bg-zinc-900 cursor-pointer overflow-hidden"
                >
                  {v.thumbnail ? (
                    <img
                      src={v.thumbnail}
                      alt={v.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-900 to-zinc-950">
                      <Film className="w-10 h-10 text-white/35" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-black/20 group-hover:bg-black/35 flex items-center justify-center transition-colors">
                    <div className="w-11 h-11 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </div>
                  </div>
                  <span className="absolute bottom-2 end-2 px-1.5 py-0.5 rounded-md bg-black/75 text-[10px] font-semibold text-white tabular-nums">
                    {formatDuration(v.duration)}
                  </span>
                  <span className="absolute top-2 start-2 px-1.5 py-0.5 rounded-md bg-black/65 text-[9.5px] font-bold uppercase text-white tracking-wider">
                    {v.extension}
                  </span>
                  {resumePct > 0 && (
                    <div className="absolute bottom-0 inset-x-0 h-1 bg-white/25">
                      <div className="h-full" style={{ width: `${resumePct}%`, background: 'var(--accent)' }} />
                    </div>
                  )}
                </div>

                <div className="p-3.5 flex items-start justify-between gap-2">
                  <div onClick={() => openVideo(v)} className="min-w-0 flex-1 cursor-pointer">
                    <p className="text-sm font-bold text-[var(--text)] truncate">{v.title}</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                      {formatBytes(v.fileSize)}
                      {v.width && v.height ? ` • ${v.width}×${v.height}` : ''}
                      {v.resumePosition > 3 ? ` • Resume ${formatDuration(v.resumePosition)}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      onClick={() => setAddToPlaylistVideo(v)}
                      title="Add to playlist"
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-accent hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <ListPlus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => toggleFavoriteVideo(v.id)}
                      aria-label="Favorite video"
                      className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Heart
                        className="w-3.5 h-3.5"
                        style={{
                          color: v.favorite ? '#F43F5E' : 'var(--text-muted)',
                          fill: v.favorite ? '#F43F5E' : 'none',
                        }}
                      />
                    </button>
                    <button
                      onClick={() => toggleHiddenVideo(v.id)}
                      title={v.hidden ? tr('unhideVideo') : tr('hideVideo')}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      {v.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => requestDeleteVideo(v)}
                      title={v.nativeMediaId ? 'Delete from device' : 'Delete video'}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
