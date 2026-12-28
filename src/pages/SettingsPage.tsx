import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Database,
  Download,
  Film,
  Folder,
  FolderSync,
  Globe,
  HardDrive,
  Info,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ACCENT_PRESETS, PLAYER_STYLES } from '../services/defaults';
import {
  clearOfflineBlobCache,
  exportBackup,
  getStorageInfo,
  importBackup,
  type BackupPayload,
} from '../services/db';
import {
  formatBytes,
  getAudioFormatMatrix,
  getVideoFormatMatrix,
} from '../services/formatSupport';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    updateAppearance,
    updateAudio,
    updateVideoSettings,
    setLanguage,
    setCacheOfflineCopies,
    setEqModalOpen,
    removeDuplicates,
    wipeAllData,
    reloadFromDB,
    triggerInstall,
    isInstalled,
    installPrompt,
    linkedFolders,
    linkAndScanFolder,
    rescanLinkedFolders,
    removeLinkedFolder,
    openWelcome,
    notify,
    tr,
  } = useApp();

  const [storageInfo, setStorageInfo] = useState<{
    usage: number;
    quota: number;
    cachedBlobCount: number;
    trackCount: number;
    videoCount: number;
    playlistCount: number;
  } | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const audioMatrix = useMemo(() => getAudioFormatMatrix(), []);
  const videoMatrix = useMemo(() => getVideoFormatMatrix(), []);

  const refreshStorage = () => {
    getStorageInfo().then(setStorageInfo).catch(() => {});
  };

  useEffect(() => {
    refreshStorage();
  }, []);

  const app = settings.appearance;

  const handleExportBackup = async () => {
    const payload = await exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `auralis-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Backup exported.', 'success');
  };

  const handleImportBackup = async (file?: File | null) => {
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text()) as BackupPayload;
      const res = await importBackup(payload);
      await reloadFromDB();
      refreshStorage();
      notify(`Restored ${res.playlistsRestored} playlist(s) and updated ${res.tracksUpdated} track(s).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Backup restore failed.', 'error');
    }
  };

  return (
    <div className="px-4 max-w-2xl mx-auto space-y-5 pb-8">
      <input
        ref={backupInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => handleImportBackup(e.target.files?.[0])}
      />

      <header style={{ paddingTop: 'max(14px, var(--safe-top))' }}>
        <h1 className="text-[22px] font-bold text-[var(--text)] tracking-tight leading-none">{tr('settings')}</h1>
        <p className="text-[11px] text-[var(--text-muted)] mt-1">
          Themes, player styles, audio engine, folders & offline PWA
        </p>
      </header>

      {/* Permanent Install App (PWA Download) Card */}
      <section className="p-4 rounded-2xl surface-card flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-accent-soft text-accent flex items-center justify-center shrink-0">
            {isInstalled ? <CheckCircle2 className="w-5 h-5 text-emerald-500" /> : <Download className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <p className="text-[13.5px] font-bold text-[var(--text)]">
              {isInstalled ? tr('appInstalled') : tr('downloadApp')}
            </p>
            <p className="text-[11px] text-[var(--text-secondary)] truncate">
              {isInstalled
                ? 'Running in standalone app mode'
                : installPrompt
                  ? 'Tap to install Auralis on your home screen'
                  : 'Install as a fullscreen offline PWA'}
            </p>
          </div>
        </div>
        {isInstalled ? (
          <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-[11px] font-bold shrink-0">
            Installed
          </span>
        ) : (
          <button
            onClick={triggerInstall}
            className="h-9 px-4 rounded-full text-white text-xs font-semibold shrink-0 active:scale-95 transition-transform cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            {tr('installApp')}
          </button>
        )}
      </section>

      {/* Linked Media Folders (Persistent File System Access API) */}
      <section className="p-4 rounded-2xl surface-card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
              <FolderSync className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[var(--text)]">{tr('linkedFolders')}</h2>
              <p className="text-[10.5px] text-[var(--text-secondary)]">Auto-scan local folders on launch</p>
            </div>
          </div>
          <button
            onClick={() => linkAndScanFolder('auto')}
            className="h-8 px-3 rounded-full bg-[var(--bg-subtle)] text-[var(--text)] text-[11px] font-semibold hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            + Link
          </button>
        </div>

        {linkedFolders.length === 0 ? (
          <p className="text-[11px] text-[var(--text-muted)]">
            No persistent folders linked yet. Link your Music or Videos folder to auto-refresh newly added files.
          </p>
        ) : (
          <div className="space-y-2">
            {linkedFolders.map((dir) => (
              <div
                key={dir.id}
                className="px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text)] truncate">{dir.name}</p>
                    <p className="text-[10px] text-[var(--text-muted)]">
                      {dir.fileCount} media file(s) • Last scanned {new Date(dir.lastScannedAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => removeLinkedFolder(dir.id)}
                  aria-label="Remove linked folder"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {linkedFolders.length > 0 && (
            <button
              onClick={() => rescanLinkedFolders(true)}
              className="h-8 px-3 rounded-full text-white text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              <RefreshCw className="w-3 h-3" /> {tr('rescanFolders')}
            </button>
          )}
          <button
            onClick={openWelcome}
            className="h-8 px-3 rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)] text-[11px] font-semibold cursor-pointer"
          >
            Folder Welcome Guide
          </button>
        </div>
      </section>

      {/* Appearance & Themes Studio */}
      <section className="p-4 rounded-2xl surface-card space-y-5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-accent-soft text-accent flex items-center justify-center">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[var(--text)]">{tr('appearance')}</h2>
            <p className="text-[11px] text-[var(--text-secondary)]">Personalize themes, colors, layout & animations</p>
          </div>
        </div>

        {/* Theme Mode */}
        <div>
          <span className="text-xs font-semibold text-[var(--text-secondary)] block mb-2">App Theme</span>
          <div className="grid grid-cols-4 gap-2">
            {(
              [
                { id: 'dark', label: tr('dark'), icon: Moon },
                { id: 'amoled', label: tr('amoled'), icon: Sparkles },
                { id: 'light', label: tr('light'), icon: Sun },
                { id: 'auto', label: tr('auto'), icon: Monitor },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => updateAppearance({ theme: id })}
                className={`h-11 rounded-2xl text-[11px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 border transition-all cursor-pointer ${
                  app.theme === id
                    ? 'text-white border-transparent shadow-md'
                    : 'bg-[var(--bg-subtle)] text-[var(--text)] border-transparent hover:bg-[var(--bg-hover)]'
                }`}
                style={app.theme === id ? { background: 'var(--accent)' } : undefined}
              >
                <Icon className="w-3.5 h-3.5" /> <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Accent Color */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">Accent Color</span>
            <label className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] cursor-pointer">
              Custom
              <input
                type="color"
                value={app.accentColor}
                onChange={(e) => updateAppearance({ accentColor: e.target.value })}
                className="w-6 h-6 rounded-full border-0 bg-transparent cursor-pointer"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {ACCENT_PRESETS.map((preset) => {
              const active = app.accentColor.toLowerCase() === preset.hex.toLowerCase();
              return (
                <button
                  key={preset.id}
                  onClick={() => updateAppearance({ accentColor: preset.hex })}
                  title={preset.name}
                  className="w-9 h-9 rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer ring-2 ring-offset-2 ring-offset-transparent"
                  style={{
                    background: preset.hex,
                    borderColor: active ? '#fff' : 'transparent',
                    boxShadow: active ? `0 0 0 2px ${preset.hex}` : undefined,
                  }}
                >
                  {active && <Check className="w-4 h-4 text-white" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Album Artwork Color */}
        <ToggleRow
          title="Dynamic Album Artwork Colors"
          desc="Adapts accent glow and gradients to the currently playing track cover"
          checked={app.dynamicArtworkColors}
          onChange={(v) => updateAppearance({ dynamicArtworkColors: v })}
        />

        {/* Background Style */}
        <div>
          <span className="text-xs font-semibold text-[var(--text-secondary)] block mb-2">Background Style</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['solid', 'gradient', 'blur', 'aurora'] as const).map((bg) => (
              <button
                key={bg}
                onClick={() => updateAppearance({ backgroundStyle: bg })}
                className={`py-2 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                  app.backgroundStyle === bg
                    ? 'text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
                style={app.backgroundStyle === bg ? { background: 'var(--accent)' } : undefined}
              >
                {bg}
              </button>
            ))}
          </div>
        </div>

        {/* Player Interface Style */}
        <div>
          <span className="text-xs font-semibold text-[var(--text-secondary)] block mb-2">{tr('playerStyle')}</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PLAYER_STYLES.map((ps) => {
              const active = app.playerStyle === ps.id;
              return (
                <button
                  key={ps.id}
                  onClick={() => updateAppearance({ playerStyle: ps.id })}
                  className={`p-3 rounded-2xl text-left border transition-all cursor-pointer ${
                    active
                      ? 'border-accent bg-accent-soft'
                      : 'border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-[var(--text)]">{ps.name}</p>
                    {active && <Check className="w-3.5 h-3.5 text-accent" />}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{ps.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Artwork Presentation */}
        <div>
          <span className="text-xs font-semibold text-[var(--text-secondary)] block mb-2">Artwork Presentation</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['rounded', 'square', 'circle', 'elevated'] as const).map((shape) => (
              <button
                key={shape}
                onClick={() => updateAppearance({ artworkShape: shape })}
                className={`py-2 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                  app.artworkShape === shape
                    ? 'text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
                style={app.artworkShape === shape ? { background: 'var(--accent)' } : undefined}
              >
                {shape}
              </button>
            ))}
          </div>
        </div>

        {/* Animation Intensity */}
        <div>
          <span className="text-xs font-semibold text-[var(--text-secondary)] block mb-2">Animation Intensity</span>
          <div className="grid grid-cols-3 gap-2">
            {(['full', 'subtle', 'off'] as const).map((anim) => (
              <button
                key={anim}
                onClick={() => updateAppearance({ animationIntensity: anim })}
                className={`py-2 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                  app.animationIntensity === anim
                    ? 'text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
                style={app.animationIntensity === anim ? { background: 'var(--accent)' } : undefined}
              >
                {anim === 'off' ? 'Reduced (Off)' : anim}
              </button>
            ))}
          </div>
        </div>

        {/* Navigation Layout */}
        <div>
          <span className="text-xs font-semibold text-[var(--text-secondary)] block mb-2">Navigation Layout</span>
          <div className="grid grid-cols-3 gap-2">
            {(['pill', 'docked', 'compact'] as const).map((nav) => (
              <button
                key={nav}
                onClick={() => updateAppearance({ navLayout: nav })}
                className={`py-2 rounded-xl text-xs font-semibold capitalize cursor-pointer ${
                  app.navLayout === nav
                    ? 'text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
                style={app.navLayout === nav ? { background: 'var(--accent)' } : undefined}
              >
                {nav === 'pill' ? 'Floating Pill' : nav === 'docked' ? 'Docked Bar' : 'Compact Icons'}
              </button>
            ))}
          </div>
        </div>

        {/* Font Size */}
        <div>
          <span className="text-xs font-semibold text-[var(--text-secondary)] block mb-2">Font Size</span>
          <div className="grid grid-cols-4 gap-2">
            {([
              { id: 'sm', label: 'Small' },
              { id: 'md', label: 'Medium' },
              { id: 'lg', label: 'Large' },
              { id: 'xl', label: 'XL' },
            ] as const).map((f) => (
              <button
                key={f.id}
                onClick={() => updateAppearance({ fontSize: f.id })}
                className={`py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  app.fontSize === f.id
                    ? 'text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
                style={app.fontSize === f.id ? { background: 'var(--accent)' } : undefined}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Audio & Equalizer */}
      <section className="p-5 rounded-3xl surface-card space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text)]">{tr('equalizer')}</h2>
              <p className="text-[11px] text-[var(--text-secondary)]">10-band EQ, Bass Boost, Virtualizer & Normalization</p>
            </div>
          </div>
          <button
            onClick={() => setEqModalOpen(true)}
            className="px-4 h-9 rounded-full text-white text-xs font-semibold cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            Open EQ
          </button>
        </div>

        <ToggleRow
          title="Resume Previous Session"
          desc="Restore last played track, position, queue, and shuffle/repeat on launch"
          checked={settings.audio.resumeOnLoad}
          onChange={(v) => updateAudio({ resumeOnLoad: v })}
        />
        <ToggleRow
          title="Show Audio Visualizer Bars"
          desc="Subtle real-time spectrum bars when Web Audio FX is enabled"
          checked={settings.audio.showVisualizer}
          onChange={(v) => updateAudio({ showVisualizer: v })}
        />
      </section>

      {/* Video Settings */}
      <section className="p-5 rounded-3xl surface-card space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
            <Film className="w-4 h-4" />
          </div>
          <h2 className="text-base font-bold text-[var(--text)]">Video Settings</h2>
        </div>

        <ToggleRow
          title="Auto-Resume Videos"
          desc="Continue watching from your last saved position"
          checked={settings.video.autoResume}
          onChange={(v) => updateVideoSettings({ autoResume: v })}
        />
        <ToggleRow
          title="Gesture Controls"
          desc="Vertical drag for brightness overlay (left) & volume (right)"
          checked={settings.video.gestureControls}
          onChange={(v) => updateVideoSettings({ gestureControls: v })}
        />
        <ToggleRow
          title="Auto Landscape in Fullscreen"
          desc="Requests screen orientation lock when supported by the browser"
          checked={settings.video.autoLandscape}
          onChange={(v) => updateVideoSettings({ autoLandscape: v })}
        />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[var(--text)]">Subtitle Size</span>
          <div className="flex gap-1.5">
            {(['sm', 'md', 'lg'] as const).map((sz) => (
              <button
                key={sz}
                onClick={() => updateVideoSettings({ subtitleFontSize: sz })}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold uppercase cursor-pointer ${
                  settings.video.subtitleFontSize === sz
                    ? 'text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
                style={settings.video.subtitleFontSize === sz ? { background: 'var(--accent)' } : undefined}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Language */}
      <section className="p-4 rounded-2xl surface-card space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-accent" />
            <div>
              <p className="text-sm font-bold text-[var(--text)]">{tr('language')}</p>
              <p className="text-[11px] text-[var(--text-secondary)]">Switch between English & العربية (RTL)</p>
            </div>
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => setLanguage('en')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                settings.language === 'en' ? 'text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
              }`}
              style={settings.language === 'en' ? { background: 'var(--accent)' } : undefined}
            >
              EN
            </button>
            <button
              onClick={() => setLanguage('ar')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                settings.language === 'ar' ? 'text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
              }`}
              style={settings.language === 'ar' ? { background: 'var(--accent)' } : undefined}
            >
              العربية
            </button>
          </div>
        </div>
      </section>

      {/* Storage & Backup */}
      <section className="p-5 rounded-3xl surface-card space-y-4">
        <div className="flex items-center gap-2.5">
          <HardDrive className="w-5 h-5 text-accent" />
          <h2 className="text-base font-bold text-[var(--text)]">{tr('storage')} & {tr('backup')}</h2>
        </div>

        <ToggleRow
          title="Cache Offline Media Copies"
          desc="Store imported files (<150 MB) inside IndexedDB for offline playback"
          checked={settings.cacheOfflineCopies}
          onChange={setCacheOfflineCopies}
        />

        {storageInfo && (
          <div className="p-3.5 rounded-2xl bg-[var(--bg-subtle)] space-y-2 text-xs">
            <div className="flex justify-between text-[var(--text)] font-semibold">
              <span>IndexedDB Usage</span>
              <span className="tabular-nums">
                {formatBytes(storageInfo.usage)} / {formatBytes(storageInfo.quota)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--bg-hover)] overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, (storageInfo.usage / Math.max(1, storageInfo.quota)) * 100)}%`,
                  background: 'var(--accent)',
                }}
              />
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              {storageInfo.trackCount} tracks • {storageInfo.videoCount} videos • {storageInfo.playlistCount} playlists • {storageInfo.cachedBlobCount} cached offline files
            </p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleExportBackup}
            className="h-9 px-3.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Backup
          </button>
          <button
            onClick={() => backupInputRef.current?.click()}
            className="h-9 px-3.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Restore Backup
          </button>
          <button
            onClick={async () => {
              await removeDuplicates();
              refreshStorage();
            }}
            className="h-9 px-3.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text)] text-xs font-semibold cursor-pointer"
          >
            Clean Duplicates
          </button>
          <button
            onClick={async () => {
              await clearOfflineBlobCache();
              refreshStorage();
              notify('Offline media cache cleared (metadata kept).', 'info');
            }}
            className="h-9 px-3.5 rounded-full bg-amber-500/15 text-amber-500 text-xs font-semibold cursor-pointer"
          >
            Clear Offline Cache
          </button>
          <button
            onClick={async () => {
              if (!confirmWipe) {
                setConfirmWipe(true);
                window.setTimeout(() => setConfirmWipe(false), 4000);
                return;
              }
              await wipeAllData();
              setConfirmWipe(false);
              refreshStorage();
            }}
            className="h-9 px-3.5 rounded-full bg-rose-500/15 text-rose-500 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> {confirmWipe ? 'Tap again to wipe all' : 'Reset Library'}
          </button>
        </div>
      </section>

      {/* Codec Compatibility Matrix */}
      <section className="p-5 rounded-3xl surface-card space-y-4">
        <div className="flex items-center gap-2.5">
          <Database className="w-5 h-5 text-accent" />
          <h2 className="text-base font-bold text-[var(--text)]">Live Browser Codec Support</h2>
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">Audio</p>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
            {audioMatrix.map((f) => (
              <div
                key={f.ext}
                title={f.note}
                className="px-2.5 py-2 rounded-xl bg-[var(--bg-subtle)] text-center"
              >
                <p className="text-[11px] font-bold text-[var(--text)]">{f.label}</p>
                <p
                  className={`text-[9.5px] font-semibold capitalize ${
                    f.support === 'full'
                      ? 'text-emerald-500'
                      : f.support === 'fallback'
                        ? 'text-sky-500'
                        : f.support === 'partial'
                          ? 'text-amber-500'
                          : 'text-rose-400'
                  }`}
                >
                  {f.support}
                </p>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">Video</p>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
            {videoMatrix.map((f) => (
              <div
                key={f.ext}
                title={f.note}
                className="px-2 py-2 rounded-xl bg-[var(--bg-subtle)] text-center"
              >
                <p className="text-[11px] font-bold text-[var(--text)]">{f.label}</p>
                <p
                  className={`text-[9.5px] font-semibold capitalize ${
                    f.support === 'full'
                      ? 'text-emerald-500'
                      : f.support === 'partial'
                        ? 'text-amber-500'
                        : 'text-rose-400'
                  }`}
                >
                  {f.support}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About */}
      <section className="p-5 rounded-3xl surface-card flex items-start gap-3">
        <Info className="w-5 h-5 text-accent shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h2 className="text-sm font-bold text-[var(--text)]">{tr('about')} — v1.0.0</h2>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            Auralis is a privacy-first Progressive Web App for local music & video playback. All media metadata, playlists, and optional offline copies stay strictly on your device inside IndexedDB. Built with React, TypeScript, Tailwind CSS, Web Audio API, and Media Session API.
          </p>
        </div>
      </section>
    </div>
  );
};

const ToggleRow: React.FC<{
  title: string;
  desc: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}> = ({ title, desc, checked, onChange }) => (
  <div className="flex items-center justify-between gap-3">
    <div className="min-w-0">
      <p className="text-xs font-semibold text-[var(--text)]">{title}</p>
      <p className="text-[11px] text-[var(--text-secondary)]">{desc}</p>
    </div>
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 cursor-pointer"
      style={{ background: checked ? 'var(--accent)' : 'var(--bg-hover)' }}
    >
      <span
        className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5 rtl:-translate-x-5' : ''
        }`}
      />
    </button>
  </div>
);
