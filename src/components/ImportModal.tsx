import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileAudio,
  Film,
  FolderOpen,
  HardDrive,
  Info,
  Loader2,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  AUDIO_ACCEPT_STRING,
  VIDEO_ACCEPT_STRING,
  formatBytes,
  getAudioFormatMatrix,
} from '../services/formatSupport';
import { supportsFileSystemAccess } from '../services/mediaImporter';
import { getStorageInfo } from '../services/db';

export const ImportModal: React.FC = () => {
  const {
    importModalOpen,
    setImportModalOpen,
    importModeHint,
    importFromFiles,
    importFromFolderFSAPI,
    importProgress,
    settings,
    setCacheOfflineCopies,
  } = useApp();

  const audioInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [showFormats, setShowFormats] = useState(false);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);

  const fsSupported = supportsFileSystemAccess();
  const formatMatrix = useMemo(() => getAudioFormatMatrix(), []);

  useEffect(() => {
    if (importModalOpen) {
      getStorageInfo().then((s) => setStorage({ usage: s.usage, quota: s.quota })).catch(() => {});
    }
  }, [importModalOpen]);

  if (!importModalOpen) return null;

  const handleFiles = async (files: FileList | null, mode: 'auto' | 'audio' | 'video') => {
    if (!files || files.length === 0) return;
    await importFromFiles(files, mode);
    setImportModalOpen(false);
  };

  const handleFSAPIFolder = async () => {
    const res = await importFromFolderFSAPI(importModeHint);
    if (res) setImportModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto glass rounded-t-3xl sm:rounded-3xl shadow-[var(--shadow-float)] p-5 animate-sheet-up">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--text)]">Import Local Media</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Add music & videos directly from your device storage
            </p>
          </div>
          <button
            onClick={() => setImportModalOpen(false)}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {importProgress.active ? (
          <div className="py-10 text-center space-y-3">
            <Loader2 className="w-9 h-9 mx-auto animate-spin text-accent" />
            <p className="text-sm font-semibold text-[var(--text)]">
              Indexing {importProgress.current} of {importProgress.total}
            </p>
            <p className="text-xs text-[var(--text-secondary)] truncate px-4">
              {importProgress.fileName}
            </p>
            <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden mx-6">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${(importProgress.current / Math.max(1, importProgress.total)) * 100}%`,
                  background: 'var(--accent)',
                }}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Hidden file inputs */}
            <input
              ref={audioInputRef}
              type="file"
              multiple
              accept={AUDIO_ACCEPT_STRING}
              className="hidden"
              onChange={(e) => handleFiles(e.target.files, 'audio')}
            />
            <input
              ref={videoInputRef}
              type="file"
              multiple
              accept={VIDEO_ACCEPT_STRING}
              className="hidden"
              onChange={(e) => handleFiles(e.target.files, 'video')}
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              accept="audio/*,video/*,.opus,.flac,.mkv,.mov,.ogg,.m4a,.wav,.mp3,.aac,.webm,.3gp,.m4v,.ogv"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files, importModeHint)}
            />

            {/* Primary Actions */}
            <button
              onClick={() => audioInputRef.current?.click()}
              className="w-full p-4 rounded-2xl surface-card flex items-center gap-3.5 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0"
                style={{ background: 'var(--accent)' }}
              >
                <FileAudio className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--text)]">Select Audio Files</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  MP3, OPUS, OGG, FLAC, WAV, AAC, M4A, ALAC, AIFF & more
                </p>
              </div>
            </button>

            <button
              onClick={() => videoInputRef.current?.click()}
              className="w-full p-4 rounded-2xl surface-card flex items-center gap-3.5 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              <div className="w-11 h-11 rounded-2xl flex items-center justify-center bg-indigo-500 text-white shrink-0">
                <Film className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--text)]">Select Video Files</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  MP4, WebM, MKV, MOV, AVI, 3GP, M4V, OGV
                </p>
              </div>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {fsSupported && (
                <button
                  onClick={handleFSAPIFolder}
                  className="p-3.5 rounded-2xl surface-card flex items-center gap-3 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-emerald-500/15 text-emerald-500 shrink-0">
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[var(--text)]">Pick Folder (Live)</p>
                    <p className="text-[11px] text-[var(--text-muted)]">File System Access API</p>
                  </div>
                </button>
              )}

              <button
                onClick={() => folderInputRef.current?.click()}
                className={`p-3.5 rounded-2xl surface-card flex items-center gap-3 text-left hover:bg-[var(--bg-hover)] transition-colors cursor-pointer ${
                  fsSupported ? '' : 'sm:col-span-2'
                }`}
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-amber-500/15 text-amber-500 shrink-0">
                  <FolderOpen className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[var(--text)]">
                    {fsSupported ? 'Select Folder (Compat)' : 'Select Folder'}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">Best fallback for Android Chrome</p>
                </div>
              </button>
            </div>

            {/* Offline caching toggle */}
            <div className="p-3.5 rounded-2xl bg-[var(--bg-subtle)] flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <HardDrive className="w-4 h-4 text-accent mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-[var(--text)]">Save Offline Copy in IndexedDB</p>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    Keeps files (&lt;150 MB) playable after reopening the PWA offline.
                    {storage && storage.quota > 0 && (
                      <span className="block mt-0.5 opacity-80">
                        Browser storage: {formatBytes(storage.usage)} / {formatBytes(storage.quota)}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <button
                role="switch"
                aria-checked={settings.cacheOfflineCopies}
                onClick={() => setCacheOfflineCopies(!settings.cacheOfflineCopies)}
                className="w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer"
                style={{
                  background: settings.cacheOfflineCopies ? 'var(--accent)' : 'var(--bg-hover)',
                }}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    settings.cacheOfflineCopies ? 'translate-x-5 rtl:-translate-x-5' : ''
                  }`}
                />
              </button>
            </div>

            {/* Honest Android limitation notice */}
            <div className="p-3.5 rounded-2xl border border-amber-500/25 bg-amber-500/8 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
              <div className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                <strong className="text-[var(--text)]">Android & Browser Privacy Note:</strong> Web apps
                cannot silently scan your entire phone storage without permission. Use{' '}
                <strong>Select Folder</strong> or <strong>Select Audio Files</strong> to grant access to
                your Music / Download folders. Enable offline caching above for persistent playback across restarts.
              </div>
            </div>

            {/* Format Matrix Toggle */}
            <button
              onClick={() => setShowFormats((s) => !s)}
              className="w-full py-2 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
              {showFormats ? 'Hide' : 'View'} live browser codec compatibility
            </button>

            {showFormats && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1">
                {formatMatrix.map((f) => (
                  <div
                    key={f.ext}
                    title={f.note}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[var(--bg-subtle)] text-[11px]"
                  >
                    <span className="font-semibold text-[var(--text)]">{f.label}</span>
                    <span
                      className={`inline-flex items-center gap-0.5 text-[10px] font-medium ${
                        f.support === 'full'
                          ? 'text-emerald-500'
                          : f.support === 'fallback'
                            ? 'text-sky-500'
                            : f.support === 'partial'
                              ? 'text-amber-500'
                              : 'text-rose-400'
                      }`}
                    >
                      {f.support === 'full' && <CheckCircle2 className="w-3 h-3" />}
                      {f.support}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
