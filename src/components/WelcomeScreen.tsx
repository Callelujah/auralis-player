import React, { useRef } from 'react';
import { FolderOpen, FolderSync, Loader2, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { supportsFileSystemAccess } from '../services/mediaImporter';

export const WelcomeScreen: React.FC = () => {
  const {
    welcomeOpen,
    dismissWelcome,
    linkAndScanFolder,
    importFromFiles,
    importProgress,
    tr,
  } = useApp();
  const folderFallbackRef = useRef<HTMLInputElement>(null);
  const filesFallbackRef = useRef<HTMLInputElement>(null);

  if (!welcomeOpen) return null;

  const fsSupported = supportsFileSystemAccess();

  const handleGrantFSAPI = async () => {
    const res = await linkAndScanFolder('auto');
    if (res) {
      dismissWelcome();
    }
  };

  const handleFallbackChange = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await importFromFiles(files, 'auto');
    dismissWelcome();
  };

  return (
    <div className="fixed inset-0 z-[70] bg-[var(--bg)] flex flex-col justify-between px-6 py-8 animate-fade-in">
      <input
        ref={folderFallbackRef}
        type="file"
        multiple
        webkitdirectory=""
        accept="audio/*,video/*,.opus,.flac,.mkv,.mov,.ogg,.m4a,.wav,.mp3,.aac,.webm,.3gp,.m4v,.ogv"
        className="hidden"
        onChange={(e) => handleFallbackChange(e.target.files)}
      />
      <input
        ref={filesFallbackRef}
        type="file"
        multiple
        accept="audio/*,video/*,.opus,.flac,.mkv,.mov,.ogg,.m4a,.wav,.mp3,.aac,.webm,.3gp,.m4v,.ogv"
        className="hidden"
        onChange={(e) => handleFallbackChange(e.target.files)}
      />

      {/* Top Skip */}
      <div
        className="flex justify-end max-w-md mx-auto w-full"
        style={{ paddingTop: 'max(4px, var(--safe-top))' }}
      >
        <button
          onClick={dismissWelcome}
          className="px-3 py-1.5 rounded-full text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text)] hover:bg-[var(--bg-subtle)] cursor-pointer"
        >
          {tr('skipForNow')}
        </button>
      </div>

      {/* Center Content */}
      <div className="max-w-md mx-auto w-full text-center space-y-6">
        <img
          src="/icons/icon.svg"
          alt="Aura"
          className="w-20 h-20 rounded-[24px] mx-auto shadow-2xl"
        />

        <div className="space-y-2">
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text)]">
            {tr('welcomeTitle')}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            {tr('welcomeSubtitle')}. Grant access to your Music or Videos folder once so Aura can scan, organize, and automatically keep your library ready.
          </p>
        </div>

        {/* Supported Formats Strip */}
        <div className="flex flex-wrap justify-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
          {['OPUS', 'MP3', 'FLAC', 'WAV', 'M4A', 'OGG', 'AAC', 'MP4', 'MKV', 'WebM', 'MOV'].map((fmt) => (
            <span
              key={fmt}
              className={`px-2 py-0.5 rounded-md ${
                fmt === 'OPUS'
                  ? 'bg-emerald-500/15 text-emerald-500'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {fmt}
            </span>
          ))}
        </div>

        {/* Privacy explanation */}
        <div className="p-3.5 rounded-2xl bg-[var(--bg-subtle)] text-left flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
          <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
            <strong className="text-[var(--text)]">Private & Browser-Safe:</strong> Web apps cannot silently read your entire Android storage. Aura only scans the folder you choose and remembers it when your browser supports persistent folder handles.
          </p>
        </div>
      </div>

      {/* Bottom Actions */}
      <div
        className="max-w-md mx-auto w-full space-y-2.5"
        style={{ paddingBottom: 'max(8px, var(--safe-bottom))' }}
      >
        {importProgress.active ? (
          <div className="p-4 rounded-2xl surface-card flex items-center justify-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-accent" />
            <div className="text-left min-w-0">
              <p className="text-xs font-bold text-[var(--text)]">
                Scanning {importProgress.current} / {importProgress.total}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] truncate max-w-[220px]">
                {importProgress.fileName}
              </p>
            </div>
          </div>
        ) : (
          <>
            {fsSupported ? (
              <>
                <button
                  onClick={handleGrantFSAPI}
                  className="w-full h-12 rounded-2xl text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-transform cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  <FolderSync className="w-4 h-4" />
                  {tr('grantAccess')}
                </button>
                <button
                  onClick={() => folderFallbackRef.current?.click()}
                  className="w-full h-11 rounded-2xl bg-[var(--bg-subtle)] text-[var(--text)] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4" />
                  Select Folder (Android Fallback)
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => filesFallbackRef.current?.click()}
                  className="w-full h-12 rounded-2xl text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-transform cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  <FolderOpen className="w-4 h-4" />
                  Select Music & Video Files
                </button>
                <button
                  onClick={() => folderFallbackRef.current?.click()}
                  className="w-full h-11 rounded-2xl bg-[var(--bg-subtle)] text-[var(--text)] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4" />
                  Select Folder (if supported)
                </button>
              </>
            )}
          </>
        )}
        <p className="text-center text-[10.5px] text-[var(--text-muted)] pt-2">
          {tr('developedBy')}
        </p>
      </div>
    </div>
  );
};
