import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  Download,
  Film,
  FolderSync,
  Globe,
  HardDrive,
  Info,
  Languages,
  Monitor,
  Moon,
  Palette,
  Radio,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sliders,
  Sparkles,
  Subtitles,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { openNativeAppSettings, registerBackHandler } from '../services/nativeMedia';
import {
  ACCENT_PRESETS,
  APP_VERSION,
  DEVELOPER_NAME,
  PLAYER_STYLES,
  THEME_PRESETS,
} from '../services/defaults';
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

type SettingsSection =
  | 'root'
  | 'appearance'
  | 'audio'
  | 'video'
  | 'lyrics'
  | 'library'
  | 'online'
  | 'pwa'
  | 'about';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    updateAppearance,
    applyThemePreset,
    updateAudio,
    updateVideoSettings,
    updateLyricsSettings,
    updateOnlineSettings,
    setLanguage,
    setActiveTab,
    setCacheOfflineCopies,
    setEqModalOpen,
    removeDuplicates,
    wipeAllData,
    reloadFromDB,
    triggerInstall,
    isInstalled,
    isNativeApp,
    nativePermission,
    scanningDevice,
    requestAndScanDeviceMedia,
    rescanDeviceMedia,
    installPrompt,
    openWelcome,
    sleepTimerEndsAt,
    sleepEndOfTrack,
    setSleepTimer,
    notify,
    tr,
  } = useApp();

  const [section, setSection] = useState<SettingsSection>('root');
  const [storageInfo, setStorageInfo] = useState<{
    usage: number;
    quota: number;
    cachedBlobCount: number;
    trackCount: number;
    videoCount: number;
    playlistCount: number;
  } | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const audioMatrix = useMemo(() => getAudioFormatMatrix(), []);
  const videoMatrix = useMemo(() => getVideoFormatMatrix(), []);

  const refreshStorage = () => {
    getStorageInfo().then(setStorageInfo).catch(() => {});
  };

  useEffect(() => {
    refreshStorage();
  }, [section]);

  // Android Back Button: close Settings sub-section -> Settings root
  useEffect(() => {
    if (section === 'root') return;
    return registerBackHandler(() => {
      setSection('root');
      return true;
    });
  }, [section]);

  const app = settings.appearance;
  const activePreset =
    THEME_PRESETS.find((p) => p.id === app.themePreset) || THEME_PRESETS[0];

  const handleExportBackup = async () => {
    const payload = await exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aura-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
      notify(
        `Restored ${res.playlistsRestored} playlist(s) and updated ${res.tracksUpdated} track(s).`,
        'success'
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Backup restore failed.', 'error');
    }
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.update();
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            notify('Update downloaded — reload to activate the latest Aura version.', 'success');
          } else {
            notify(`Aura v${APP_VERSION} is up to date.`, 'success');
          }
        } else {
          notify('Service worker runs in production HTTPS builds.', 'info');
        }
      } else {
        notify('Service workers are not supported in this browser.', 'info');
      }
    } catch {
      notify('Could not check for updates right now.', 'error');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleShareAura = async () => {
    const shareData = {
      title: 'Aura — Music & Video Player',
      text: `Check out Aura v${APP_VERSION}, a premium Music & Video Player PWA developed by ${DEVELOPER_NAME}.`,
      url: window.location.origin,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareData.title} — ${shareData.url}`);
        notify('App link copied to clipboard.', 'success');
      }
    } catch {
      // cancelled share
    }
  };

  const goBack = () => setSection('root');

  const renderHeader = (title: string, subtitle?: string) => (
    <header
      className="flex items-center gap-2.5 pb-1"
      style={{ paddingTop: 'max(14px, var(--safe-top))' }}
    >
      <button
        onClick={goBack}
        aria-label={tr('back')}
        className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
      >
        <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
      </button>
      <div className="min-w-0">
        <h1 className="text-[19px] font-bold text-[var(--text)] leading-tight truncate">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[11px] text-[var(--text-muted)] truncate">{subtitle}</p>
        )}
      </div>
    </header>
  );

  // =====================================
  // ROOT SETTINGS MENU (Clean & Scannable)
  // =====================================
  if (section === 'root') {
    const navItems: {
      id: Exclude<SettingsSection, 'root'>;
      title: string;
      desc: string;
      icon: React.ComponentType<{ className?: string }>;
      color: string;
      badge?: string;
    }[] = [
      {
        id: 'appearance',
        title: tr('secAppearance'),
        desc: tr('secAppearanceDesc'),
        icon: Palette,
        color: '#FF3A98',
        badge: tr(`theme_${activePreset.id.replace('-', '_')}`),
      },
      {
        id: 'audio',
        title: tr('secAudio'),
        desc: tr('secAudioDesc'),
        icon: Sliders,
        color: '#10B981',
        badge: settings.audio.presetId.toUpperCase(),
      },
      {
        id: 'video',
        title: tr('secVideo'),
        desc: tr('secVideoDesc'),
        icon: Film,
        color: '#6366F1',
        badge: `${settings.video.defaultSpeed}x`,
      },
      {
        id: 'lyrics',
        title: tr('secLyrics'),
        desc: tr('secLyricsDesc'),
        icon: Subtitles,
        color: '#0EA5E9',
      },
      {
        id: 'library',
        title: tr('secLibrary'),
        desc: tr('secLibraryDesc'),
        icon: HardDrive,
        color: '#F59E0B',
        badge: storageInfo ? `${storageInfo.trackCount + storageInfo.videoCount}` : undefined,
      },
      {
        id: 'online',
        title: tr('secOnline'),
        desc: tr('secOnlineDesc'),
        icon: Radio,
        color: '#A855F7',
      },
      {
        id: 'pwa',
        title: tr('secPwa'),
        desc: tr('secPwaDesc'),
        icon: Download,
        color: '#2298FF',
        badge: isInstalled ? tr('appInstalled') : undefined,
      },
      {
        id: 'about',
        title: tr('secAbout'),
        desc: tr('secAboutDesc'),
        icon: Info,
        color: '#64748B',
        badge: `v${APP_VERSION}`,
      },
    ];

    return (
      <div className="px-4 max-w-2xl mx-auto space-y-4 pb-8 animate-fade-in">
        <header
          className="flex items-center gap-2.5"
          style={{ paddingTop: 'max(14px, var(--safe-top))' }}
        >
          <button
            onClick={() => setActiveTab('home')}
            aria-label={tr('back')}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          </button>
          <div className="min-w-0">
            <h1 className="text-[20px] font-bold text-[var(--text)] tracking-tight leading-none">
              {tr('settings')}
            </h1>
            <p className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
              {tr('appName')} v{APP_VERSION} • {tr('developedBy')}
            </p>
          </div>
        </header>

        {/* Compact Permanent Install App Banner (Web only; Native badge inside APK) */}
        {isNativeApp ? (
          <section className="p-3.5 rounded-2xl surface-card flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img src="/icons/icon.svg" alt="Aura" className="w-11 h-11 rounded-2xl shrink-0 shadow" />
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-[var(--text)]">Aura Android App</p>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">
                  Auto MediaStore access enabled • Offline ready
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-[10.5px] font-bold flex items-center gap-1 shrink-0">
              <CheckCircle2 className="w-3 h-3" /> APK
            </span>
          </section>
        ) : (
          <section className="p-3.5 rounded-2xl surface-card flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img src="/icons/icon.svg" alt="Aura" className="w-11 h-11 rounded-2xl shrink-0 shadow" />
              <div className="min-w-0">
                <p className="text-[13.5px] font-bold text-[var(--text)]">
                  {isInstalled ? tr('appInstalled') : tr('downloadApp')}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">
                  {isInstalled
                    ? 'Running in standalone app mode'
                    : installPrompt
                      ? 'Ready — tap to install Aura'
                      : 'Add Aura to your home screen'}
                </p>
              </div>
            </div>
            {isInstalled ? (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-500 text-[10.5px] font-bold flex items-center gap-1 shrink-0">
                <CheckCircle2 className="w-3 h-3" /> OK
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
        )}

        {/* Structured Android Settings Menu */}
        <div className="surface-card rounded-2xl overflow-hidden android-list-divider">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className="w-full px-3.5 py-3.5 flex items-center gap-3 text-left hover:bg-[var(--bg-subtle)] active:bg-[var(--bg-hover)] transition-colors cursor-pointer"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ background: `${item.color}1F`, color: item.color }}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-[13.5px] font-semibold text-[var(--text)] truncate">
                      {item.title}
                    </p>
                    {item.badge && (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[9.5px] font-semibold text-[var(--text-secondary)] shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                    {item.desc}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)] shrink-0 rtl:rotate-180" />
              </button>
            );
          })}
        </div>

        {/* Quick Language Pill Row */}
        <div className="px-3.5 py-3 rounded-2xl surface-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text)]">
            <Languages className="w-4 h-4 text-accent" />
            {tr('language')}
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

        <p className="text-center text-[11px] text-[var(--text-muted)] pt-1">
          {tr('appName')} v{APP_VERSION} • {tr('developedBy')}
        </p>
      </div>
    );
  }

  return (
    <div className="px-4 max-w-2xl mx-auto space-y-4 pb-8 animate-fade-in">
      <input
        ref={backupInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => handleImportBackup(e.target.files?.[0])}
      />

      {/* ==============================
          1. APPEARANCE & THEMES
          ============================== */}
      {section === 'appearance' && (
        <>
          {renderHeader(tr('secAppearance'), tr('secAppearanceDesc'))}

          {/* 8 Flagship Full-Layout Theme Presets (Interactive Visual Cards) */}
          <section className="p-3.5 rounded-2xl surface-card space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-accent" /> {tr('modernThemes')}
              </span>
              <span className="text-[10.5px] font-medium text-[var(--text-muted)]">
                8 Full Layouts + Classic
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {THEME_PRESETS.filter((p) => p.featured).map((preset) => {
                const active = app.themePreset === preset.id;
                const label = tr(`theme_${preset.id.replace(/-/g, '_')}`);
                return (
                  <button
                    key={preset.id}
                    onClick={() => applyThemePreset(preset.id)}
                    className={`group rounded-2xl overflow-hidden text-start border transition-all active:scale-[0.98] cursor-pointer flex flex-col ${
                      active
                        ? 'border-accent ring-2 ring-[var(--accent)]/70 shadow-xl'
                        : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                    }`}
                    style={{ background: 'var(--bg-card)' }}
                  >
                    <div className="relative aspect-[9/14] w-full overflow-hidden" style={{ background: preset.bgHex }}>
                      <ThemeMiniMockup preset={preset} />
                      {active && (
                        <span
                          className="absolute top-2 end-2 w-6 h-6 rounded-full flex items-center justify-center text-white shadow-md ring-2 ring-white/40"
                          style={{ background: preset.accentHex }}
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                        </span>
                      )}
                      <span
                        className="absolute top-2 start-2 px-1.5 py-0.5 rounded-md text-[8px] font-bold uppercase tracking-wider text-white/95"
                        style={{ background: 'rgba(0,0,0,0.45)', backdropFilter: 'blur(8px)' }}
                      >
                        Full Layout
                      </span>
                    </div>
                    <div className="px-2.5 py-2">
                      <p className="text-[11.5px] font-bold text-[var(--text)] truncate leading-tight">{label}</p>
                      <p className="text-[9.5px] text-[var(--text-muted)] truncate mt-0.5">{preset.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="pt-2 border-t border-[var(--border)]">
              <span className="text-[10.5px] font-semibold text-[var(--text-secondary)] block mb-2">
                Additional Themes
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {THEME_PRESETS.filter((p) => !p.featured).map((preset) => {
                  const active = app.themePreset === preset.id;
                  const label = tr(`theme_${preset.id.replace(/-/g, '_')}`);
                  return (
                    <button
                      key={preset.id}
                      onClick={() => applyThemePreset(preset.id)}
                      className={`rounded-xl overflow-hidden text-start border transition-all cursor-pointer ${
                        active ? 'border-accent ring-1 ring-[var(--accent)]' : 'border-[var(--border)]'
                      }`}
                      style={{ background: preset.bgHex }}
                    >
                      <div className="h-14 w-full relative overflow-hidden">
                        {preset.previewImg ? (
                          <img src={preset.previewImg} alt={label} loading="lazy" className="w-full h-full object-cover" />
                        ) : (
                          <div
                            className="w-full h-full"
                            style={{ background: `radial-gradient(circle at 30% 30%, ${preset.accentHex}88, transparent 60%), radial-gradient(circle at 80% 70%, ${preset.accent2Hex}66, transparent 60%), ${preset.bgHex}` }}
                          />
                        )}
                      </div>
                      <p className="px-2 py-1 text-[10px] font-bold truncate" style={{ color: preset.isLight ? '#1E293B' : '#F8FAFC' }}>
                        {label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Theme Mode & Accent */}
          <section className="p-4 rounded-2xl surface-card space-y-4">
            <div>
              <span className="text-xs font-semibold text-[var(--text-secondary)] block mb-2">Base Mode</span>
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
                    className={`h-11 rounded-2xl text-[11px] font-semibold flex flex-col sm:flex-row items-center justify-center gap-1 transition-all cursor-pointer ${
                      app.theme === id
                        ? 'text-white shadow-md'
                        : 'bg-[var(--bg-subtle)] text-[var(--text)] hover:bg-[var(--bg-hover)]'
                    }`}
                    style={app.theme === id ? { background: 'var(--accent)' } : undefined}
                  >
                    <Icon className="w-3.5 h-3.5" /> <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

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
                      className="w-9 h-9 rounded-full flex items-center justify-center transition-transform active:scale-90 cursor-pointer"
                      style={{
                        background: preset.hex,
                        boxShadow: active ? `0 0 0 2px var(--bg), 0 0 0 4px ${preset.hex}` : undefined,
                      }}
                    >
                      {active && <Check className="w-4 h-4 text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <ToggleRow
              title="Dynamic Album Artwork Colors"
              desc="Adapt accent glow to the currently playing cover art"
              checked={app.dynamicArtworkColors}
              onChange={(v) => updateAppearance({ dynamicArtworkColors: v })}
            />
          </section>

          {/* Layout, Font, Animation & Player Style */}
          <section className="p-4 rounded-2xl surface-card space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-bold text-[var(--text)]">
                  {tr('playerStyle')}
                </span>
                <span className="text-[10.5px] text-[var(--text-muted)]">{PLAYER_STYLES.length} styles</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PLAYER_STYLES.map((ps) => {
                  const active = app.playerStyle === ps.id;
                  return (
                    <button
                      key={ps.id}
                      onClick={() => updateAppearance({ playerStyle: ps.id })}
                      className={`group rounded-2xl overflow-hidden text-start border transition-all active:scale-[0.98] cursor-pointer flex flex-col ${
                        active
                          ? 'border-accent ring-2 ring-[var(--accent)]/60 bg-accent-soft'
                          : 'border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)]'
                      }`}
                    >
                      <div className="relative aspect-[9/14] w-full overflow-hidden bg-[#090B12]">
                        {ps.previewImg ? (
                          <img
                            src={ps.previewImg}
                            alt={ps.name}
                            loading="lazy"
                            className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <PlayerStyleMiniMockup styleId={ps.id} accent={app.accentColor} />
                        )}
                        {active && (
                          <span
                            className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full flex items-center justify-center text-white shadow ring-2 ring-white/40"
                            style={{ background: 'var(--accent)' }}
                          >
                            <Check className="w-3 h-3" strokeWidth={2.5} />
                          </span>
                        )}
                      </div>
                      <div className="px-2 py-2">
                        <p className="text-[11px] font-bold text-[var(--text)] truncate leading-tight">{ps.name}</p>
                        <p className="text-[9px] text-[var(--text-muted)] truncate mt-0.5">{ps.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <SegmentedRow
              label="Background Style"
              value={app.backgroundStyle}
              options={[
                { id: 'solid', label: 'Solid' },
                { id: 'gradient', label: 'Gradient' },
                { id: 'blur', label: 'Blur' },
                { id: 'aurora', label: 'Aurora' },
              ]}
              onChange={(v) => updateAppearance({ backgroundStyle: v as typeof app.backgroundStyle })}
            />

            <SegmentedRow
              label="Artwork Presentation"
              value={app.artworkShape}
              options={[
                { id: 'rounded', label: 'Rounded' },
                { id: 'square', label: 'Square' },
                { id: 'circle', label: 'Circle' },
                { id: 'elevated', label: 'Elevated' },
              ]}
              onChange={(v) => updateAppearance({ artworkShape: v as typeof app.artworkShape })}
            />

            <div className="p-3 rounded-xl bg-[var(--bg-subtle)] text-[11px] text-[var(--text-secondary)]">
              <strong className="text-[var(--text)]">Clean Fullscreen Layout:</strong> The bottom navigation bar is hidden so the floating vinyl mini-player stays completely unobstructed. Navigate via Home shortcut cards, tabs, and the top quick controls menu.
            </div>

            <SegmentedRow
              label="Animation Intensity"
              value={app.animationIntensity}
              options={[
                { id: 'full', label: 'Full' },
                { id: 'subtle', label: 'Subtle' },
                { id: 'off', label: 'Off' },
              ]}
              onChange={(v) => updateAppearance({ animationIntensity: v as typeof app.animationIntensity })}
            />

            <SegmentedRow
              label="Font Size"
              value={app.fontSize}
              options={[
                { id: 'sm', label: 'SM' },
                { id: 'md', label: 'MD' },
                { id: 'lg', label: 'LG' },
                { id: 'xl', label: 'XL' },
              ]}
              onChange={(v) => updateAppearance({ fontSize: v as typeof app.fontSize })}
            />
          </section>
        </>
      )}

      {/* ==============================
          2. AUDIO & EQUALIZER
          ============================== */}
      {section === 'audio' && (
        <>
          {renderHeader(tr('secAudio'), tr('secAudioDesc'))}

          <section className="p-4 rounded-2xl surface-card space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[var(--text)]">10-Band Equalizer & Sound FX</p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Preset: <strong className="text-accent uppercase">{settings.audio.presetId}</strong> • Bass +{settings.audio.bassBoost} dB • Virtualizer {settings.audio.virtualizer}%
                </p>
              </div>
              <button
                onClick={() => setEqModalOpen(true)}
                className="px-4 h-9 rounded-full text-white text-xs font-semibold cursor-pointer shrink-0"
                style={{ background: 'var(--accent)' }}
              >
                Open EQ
              </button>
            </div>

            <ToggleRow
              title="Web Audio FX Engine"
              desc="Enable EQ, Bass Boost, Stereo Virtualizer, Balance & Normalization"
              checked={settings.audio.useWebAudioFX}
              onChange={(v) => updateAudio({ useWebAudioFX: v })}
            />
            <ToggleRow
              title="Resume Previous Session"
              desc="Restore last played track, position, queue & repeat mode"
              checked={settings.audio.resumeOnLoad}
              onChange={(v) => updateAudio({ resumeOnLoad: v })}
            />
            <ToggleRow
              title="Show Visualizer Bars"
              desc="Subtle spectrum animation inside full player"
              checked={settings.audio.showVisualizer}
              onChange={(v) => updateAudio({ showVisualizer: v })}
            />
          </section>

          <section className="p-4 rounded-2xl surface-card space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text)]">
              <Database className="w-4 h-4 text-accent" /> Live Audio Codec Support (OPUS prioritized)
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {audioMatrix.map((f) => (
                <div key={f.ext} title={f.note} className="px-2 py-2 rounded-xl bg-[var(--bg-subtle)] text-center">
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
          </section>
        </>
      )}

      {/* ==============================
          3. VIDEO & PLAYBACK
          ============================== */}
      {section === 'video' && (
        <>
          {renderHeader(tr('secVideo'), tr('secVideoDesc'))}

          <section className="p-4 rounded-2xl surface-card space-y-4">
            <SegmentedRow
              label="Default Video Speed"
              value={String(settings.video.defaultSpeed)}
              options={[
                { id: '0.5', label: '0.5x' },
                { id: '1', label: '1x' },
                { id: '1.25', label: '1.25x' },
                { id: '1.5', label: '1.5x' },
                { id: '2', label: '2x' },
              ]}
              onChange={(v) => updateVideoSettings({ defaultSpeed: Number(v) })}
            />
            <SegmentedRow
              label="Subtitle Font Size"
              value={settings.video.subtitleFontSize}
              options={[
                { id: 'sm', label: 'Small' },
                { id: 'md', label: 'Medium' },
                { id: 'lg', label: 'Large' },
              ]}
              onChange={(v) => updateVideoSettings({ subtitleFontSize: v as 'sm' | 'md' | 'lg' })}
            />
            <SegmentedRow
              label="Double-Tap Seek Step"
              value={String(settings.video.doubleTapSeconds)}
              options={[
                { id: '5', label: '5s' },
                { id: '10', label: '10s' },
                { id: '15', label: '15s' },
                { id: '30', label: '30s' },
              ]}
              onChange={(v) => updateVideoSettings({ doubleTapSeconds: Number(v) })}
            />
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
              desc="Requests screen orientation lock when supported"
              checked={settings.video.autoLandscape}
              onChange={(v) => updateVideoSettings({ autoLandscape: v })}
            />
            <ToggleRow
              title="Show Hidden Videos"
              desc="Display videos previously hidden from the main Video grid"
              checked={settings.video.showHidden}
              onChange={(v) => updateVideoSettings({ showHidden: v })}
            />
          </section>

          <section className="p-4 rounded-2xl surface-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--text)]">
                <Clock className="w-4 h-4 text-accent" /> Quick Sleep Timer
              </div>
              <span className="text-[11px] font-semibold text-accent">
                {sleepEndOfTrack
                  ? 'End of track'
                  : sleepTimerEndsAt
                    ? `${Math.max(1, Math.ceil((sleepTimerEndsAt - Date.now()) / 60000))} min left`
                    : 'Off'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[0, 10, 15, 30, 45, 60].map((m) => (
                <button
                  key={m}
                  onClick={() => setSleepTimer(m === 0 ? null : m)}
                  className="px-3 py-1.5 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  {m === 0 ? 'Off' : `${m}m`}
                </button>
              ))}
              <button
                onClick={() => setSleepTimer(null, true)}
                className="px-3 py-1.5 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                End of track
              </button>
            </div>
          </section>

          <section className="p-4 rounded-2xl surface-card space-y-2.5">
            <p className="text-xs font-bold text-[var(--text)]">Live Video Codec Support</p>
            <div className="grid grid-cols-4 gap-1.5">
              {videoMatrix.map((f) => (
                <div key={f.ext} title={f.note} className="px-2 py-2 rounded-xl bg-[var(--bg-subtle)] text-center">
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
          </section>
        </>
      )}

      {/* ==============================
          4. LYRICS & TRANSLATION
          ============================== */}
      {section === 'lyrics' && (
        <>
          {renderHeader(tr('secLyrics'), tr('secLyricsDesc'))}

          <section className="p-4 rounded-2xl surface-card space-y-4">
            <ToggleRow
              title="Auto-Fetch Synced Lyrics (LRCLIB preference)"
              desc="Remember preference when lyrics lookup is triggered online. Embedded ID3/Vorbis lyrics always load locally offline."
              checked={settings.lyrics.autoFetchLRCLIB}
              onChange={(v) => updateLyricsSettings({ autoFetchLRCLIB: v })}
            />
            <ToggleRow
              title="Enable Lyrics Translation"
              desc="Display translated line preference alongside lyrics"
              checked={settings.lyrics.translationEnabled}
              onChange={(v) => updateLyricsSettings({ translationEnabled: v })}
            />
            <SegmentedRow
              label="Translation Target Language"
              value={settings.lyrics.translationTarget}
              options={[
                { id: 'ar', label: 'العربية' },
                { id: 'en', label: 'EN' },
                { id: 'fr', label: 'FR' },
                { id: 'es', label: 'ES' },
                { id: 'off', label: 'Off' },
              ]}
              onChange={(v) =>
                updateLyricsSettings({
                  translationTarget: v as typeof settings.lyrics.translationTarget,
                })
              }
            />
            <SegmentedRow
              label="Lyrics Line Size"
              value={settings.lyrics.lineSize}
              options={[
                { id: 'sm', label: 'Compact' },
                { id: 'md', label: 'Standard' },
                { id: 'lg', label: 'Large' },
              ]}
              onChange={(v) => updateLyricsSettings({ lineSize: v as 'sm' | 'md' | 'lg' })}
            />
          </section>

          <section className="p-4 rounded-2xl surface-card flex items-start gap-2.5 text-[11.5px] text-[var(--text-secondary)]">
            <Info className="w-4 h-4 text-accent mt-0.5 shrink-0" />
            <span>
              Aura reads embedded <strong>USLT</strong> (MP3), <strong>LYRICS</strong> (FLAC/OPUS/OGG), and <strong>©lyr</strong> (M4A) lyrics offline automatically. You can also edit or paste lyrics on any track using <em>Track Menu → Edit Info & Lyrics</em>.
            </span>
          </section>
        </>
      )}

      {/* ==============================
          5. LIBRARY, FOLDERS & STORAGE
          ============================== */}
      {section === 'library' && (
        <>
          {renderHeader(tr('secLibrary'), tr('secLibraryDesc'))}

          <section className="p-4 rounded-2xl surface-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FolderSync className="w-4 h-4 text-emerald-500" />
                <h2 className="text-sm font-bold text-[var(--text)]">Automatic Media Scan</h2>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  isNativeApp
                    ? nativePermission?.granted
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : 'bg-amber-500/15 text-amber-500'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                }`}
              >
                {isNativeApp
                  ? nativePermission?.granted
                    ? 'Permission Granted'
                    : 'Permission Needed'
                  : 'APK Only'}
              </span>
            </div>

            <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
              {isNativeApp
                ? 'Aura automatically reads all audio and video files directly from your Android storage (OPUS, MP3, FLAC, WAV, M4A, OGG, MP4, MKV, WebM, MOV) whenever you launch or resume the app.'
                : 'Automatic device-wide scanning works inside the native Aura Android App (APK). Manual file uploads have been removed for a seamless native experience.'}
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {isNativeApp ? (
                <>
                  <button
                    onClick={() =>
                      nativePermission?.granted
                        ? rescanDeviceMedia(false)
                        : requestAndScanDeviceMedia()
                    }
                    className="h-9 px-3.5 rounded-full text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    style={{ background: 'var(--accent)' }}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${scanningDevice ? 'animate-spin' : ''}`} />
                    {nativePermission?.granted ? 'Scan Device Now' : tr('grantAccess')}
                  </button>
                  <button
                    onClick={() => openNativeAppSettings()}
                    className="h-9 px-3.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text)] text-xs font-semibold cursor-pointer"
                  >
                    Android Permissions
                  </button>
                </>
              ) : (
                <button
                  onClick={openWelcome}
                  className="h-9 px-3.5 rounded-full text-white text-xs font-semibold cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  Open Welcome Guide
                </button>
              )}
            </div>
          </section>

          <section className="p-4 rounded-2xl surface-card space-y-4">
            <ToggleRow
              title="Cache Offline Media Copies"
              desc="Store imported files (<150 MB) inside IndexedDB for offline playback"
              checked={settings.cacheOfflineCopies}
              onChange={setCacheOfflineCopies}
            />

            {storageInfo && (
              <div className="p-3.5 rounded-2xl bg-[var(--bg-subtle)] space-y-2 text-xs">
                <div className="flex justify-between text-[var(--text)] font-semibold">
                  <span>IndexedDB Storage</span>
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
                  {storageInfo.trackCount} tracks • {storageInfo.videoCount} videos • {storageInfo.playlistCount} playlists • {storageInfo.cachedBlobCount} cached files
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleExportBackup}
                className="h-9 px-3.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export JSON Backup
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
            </div>
          </section>
        </>
      )}

      {/* ==============================
          6. ONLINE & STREAMING
          ============================== */}
      {section === 'online' && (
        <>
          {renderHeader(tr('secOnline'), tr('secOnlineDesc'))}

          <section className="p-4 rounded-2xl surface-card space-y-4">
            <ToggleRow
              title="Allow Online Metadata Requests"
              desc="Keep off for 100% strict offline-only privacy mode"
              checked={settings.online.allowOnlineMetadata}
              onChange={(v) => updateOnlineSettings({ allowOnlineMetadata: v })}
            />
            <ToggleRow
              title="Save Stream References to Library"
              desc="Store bookmarked stream preferences locally in IndexedDB"
              checked={settings.online.saveStreamsToLibrary}
              onChange={(v) => updateOnlineSettings({ saveStreamsToLibrary: v })}
            />
            <SegmentedRow
              label="Preferred Stream Quality"
              value={settings.online.defaultStreamQuality}
              options={[
                { id: 'auto', label: 'Auto' },
                { id: 'high', label: 'High' },
                { id: 'low', label: 'Data Saver' },
              ]}
              onChange={(v) =>
                updateOnlineSettings({
                  defaultStreamQuality: v as typeof settings.online.defaultStreamQuality,
                })
              }
            />
            <label className="block">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Default Stream / Radio URL
              </span>
              <input
                value={settings.online.lastStreamUrl}
                onChange={(e) => updateOnlineSettings({ lastStreamUrl: e.target.value })}
                placeholder="https://example.com/stream.mp3"
                className="mt-1.5 w-full h-10 px-3 rounded-xl bg-[var(--bg-subtle)] text-xs text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </label>
          </section>

          <section className="p-4 rounded-2xl surface-card flex items-start gap-2.5 text-[11.5px] text-[var(--text-secondary)]">
            <Radio className="w-4 h-4 text-accent mt-0.5 shrink-0" />
            <span>
              Aura is designed offline-first with zero ads, zero tracking, and no forced cloud accounts. Online preferences above are saved locally inside your device.
            </span>
          </section>
        </>
      )}

      {/* ==============================
          7. APP & INSTALL (PWA)
          ============================== */}
      {section === 'pwa' && (
        <>
          {renderHeader(tr('secPwa'), tr('secPwaDesc'))}

          <section className="p-4 rounded-2xl surface-card space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img src="/icons/icon.svg" alt="Aura" className="w-12 h-12 rounded-2xl shadow shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--text)]">
                    {isInstalled ? tr('appInstalled') : tr('downloadApp')}
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    {isInstalled
                      ? 'Standalone display mode active'
                      : installPrompt
                        ? 'Native install prompt ready'
                        : 'Tap Install to open browser steps'}
                  </p>
                </div>
              </div>
              {!isInstalled && (
                <button
                  onClick={triggerInstall}
                  className="h-9 px-4 rounded-full text-white text-xs font-semibold shrink-0 cursor-pointer"
                  style={{ background: 'var(--accent)' }}
                >
                  {tr('installApp')}
                </button>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[var(--text)]">Service Worker & App Shell</p>
                <p className="text-[11px] text-[var(--text-muted)]">Cache version: aura-v2.4.1</p>
              </div>
              <button
                onClick={handleCheckUpdates}
                disabled={checkingUpdate}
                className="h-9 px-3.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text)] text-xs font-semibold flex items-center gap-1.5 hover:bg-[var(--bg-hover)] cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
                {tr('checkUpdates')}
              </button>
            </div>

            <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text)]">
                <Globe className="w-4 h-4 text-accent" /> {tr('language')}
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => setLanguage('en')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    settings.language === 'en' ? 'text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                  style={settings.language === 'en' ? { background: 'var(--accent)' } : undefined}
                >
                  English
                </button>
                <button
                  onClick={() => setLanguage('ar')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    settings.language === 'ar' ? 'text-white' : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                  style={settings.language === 'ar' ? { background: 'var(--accent)' } : undefined}
                >
                  العربية (RTL)
                </button>
              </div>
            </div>
          </section>

          {/* HyperOS / Android Lock Screen & Interactive Home Screen Widget Guide */}
          <section className="p-4 rounded-2xl surface-card space-y-2.5 text-[11.5px] text-[var(--text-secondary)]">
            <p className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              {settings.language === 'ar'
                ? 'إعداد شاشة القفل وودجت الشاشة الرئيسية (HyperOS / Android)'
                : 'Lock Screen & Home Screen Widget Setup (HyperOS / Android)'}
            </p>
            <ol className="list-decimal ps-5 space-y-1 leading-relaxed">
              {settings.language === 'ar' ? (
                <>
                  <li>اضغط مطولاً على الشاشة الرئيسية ← <strong>الأدوات (Widgets)</strong> ← أضف ودجت <strong>Aura (4×2)</strong> للتحكم وتبديل القوائم بدون فتح التطبيق.</li>
                  <li>في أجهزة <strong>Xiaomi / HyperOS</strong>: افتح إعدادات التطبيق ← الإشعارات ← فعّل <strong>إشعارات شاشة القفل</strong>.</li>
                  <li>اضبط موفر البطارية على <strong>بدون قيود (No restrictions)</strong> حتى لا يتوقف المشغل عند قفل الشاشة.</li>
                  <li>يمكنك إضافة مربع <strong>Aura</strong> من لوحة الإعدادات السريعة (Quick Settings Tile) للوصول الفوري.</li>
                </>
              ) : (
                <>
                  <li>Long-press your Home Screen → <strong>Widgets</strong> → add <strong>Aura (4×2)</strong> to skip tracks and switch playlists without opening the app.</li>
                  <li>On <strong>Xiaomi / HyperOS</strong>: open App Info → Notifications → enable <strong>Lock screen notifications</strong>.</li>
                  <li>Set Battery Saver to <strong>No restrictions</strong> so background playback never stops when locked.</li>
                  <li>Add the <strong>Aura</strong> Quick Settings Tile from the notification shade for instant toggle.</li>
                </>
              )}
            </ol>
            {isNativeApp && (
              <button
                onClick={() => openNativeAppSettings()}
                className="mt-1 h-9 px-3.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text)] text-xs font-semibold cursor-pointer"
              >
                {settings.language === 'ar' ? 'فتح إعدادات التطبيق في النظام' : 'Open System App Settings'}
              </button>
            )}
          </section>
        </>
      )}

      {/* ==============================
          8. ABOUT & DEVELOPER
          ============================== */}
      {section === 'about' && (
        <>
          {renderHeader(tr('secAbout'), `v${APP_VERSION}`)}

          <section className="p-5 rounded-3xl surface-card text-center space-y-3">
            <img src="/icons/icon.svg" alt="Aura" className="w-20 h-20 rounded-[24px] mx-auto shadow-2xl" />
            <div>
              <h2 className="text-xl font-extrabold text-[var(--text)]">Aura</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Music & Video Player PWA • Version {APP_VERSION}
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-accent-soft text-accent text-xs font-bold">
              {tr('developedBy')}
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed max-w-sm mx-auto">
              Crafted as a privacy-first, Android-inspired local media player powered by React, TypeScript, Tailwind CSS, IndexedDB, Web Audio API, and Media Session API.
            </p>
            <div className="pt-1 flex justify-center gap-2">
              <button
                onClick={handleShareAura}
                className="h-9 px-4 rounded-full text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                style={{ background: 'var(--accent)' }}
              >
                <Share2 className="w-3.5 h-3.5" /> {tr('shareApp')}
              </button>
            </div>
          </section>

          <section className="p-4 rounded-2xl surface-card space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text)]">
              <ShieldCheck className="w-4 h-4 text-emerald-500" /> Permissions & Privacy
            </div>
            <p className="text-[11.5px] text-[var(--text-secondary)] leading-relaxed">
              Aura never uploads your audio or video files anywhere. Folder access uses standard browser APIs (`showDirectoryPicker` / `webkitdirectory`) and stays strictly on your device.
            </p>
          </section>

          <section className="p-4 rounded-2xl surface-card flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-rose-500">Danger Zone</p>
              <p className="text-[11px] text-[var(--text-muted)]">Remove all imported media, playlists & settings</p>
            </div>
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
              className="h-9 px-3.5 rounded-full bg-rose-500/15 text-rose-500 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {confirmWipe ? 'Tap to confirm' : 'Reset All'}
            </button>
          </section>
        </>
      )}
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

const SegmentedRow: React.FC<{
  label: string;
  value: string;
  options: { id: string; label: string }[];
  onChange: (id: string) => void;
}> = ({ label, value, options, onChange }) => (
  <div>
    <span className="text-xs font-semibold text-[var(--text-secondary)] block mb-2">{label}</span>
    <div className="flex gap-1.5 flex-wrap">
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            onClick={() => onChange(opt.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              active
                ? 'text-white'
                : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
            }`}
            style={active ? { background: 'var(--accent)' } : undefined}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  </div>
);

const ThemeMiniMockup: React.FC<{
  preset: (typeof THEME_PRESETS)[number];
}> = ({ preset }) => {
  const id = preset.id;
  const ink = preset.isLight ? '#1E1824' : '#F8FAFC';
  const muted = preset.isLight ? 'rgba(30,24,36,0.22)' : 'rgba(248,250,252,0.22)';
  const isCircle = id === 'starlight-sapphire' || id === 'dark-vinyl-retro' || id === 'classic-pure-white';
  const isCyber = id === 'cyberpunk-synth';
  const isSolar = id === 'solar-ember';
  const isCarbon = id === 'carbon-titanium';
  const isVinyl = id === 'dark-vinyl-retro';
  const isWhite = id === 'classic-pure-white';
  const isSapphire = id === 'starlight-sapphire';
  const isAmethyst = id === 'amethyst-eclipse';
  const isEmerald = id === 'quantum-emerald';

  const bgCss = isCyber
    ? `linear-gradient(rgba(6,182,212,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(236,72,153,0.07) 1px, transparent 1px), ${preset.bgHex}`
    : isCarbon
      ? `repeating-linear-gradient(45deg, rgba(255,255,255,0.04) 0 2px, transparent 2px 6px), ${preset.bgHex}`
      : isSapphire
        ? `radial-gradient(1.5px 1.5px at 25% 22%, #fff, transparent), radial-gradient(1px 1px at 78% 18%, #93c5fd, transparent), radial-gradient(circle at 50% 35%, ${preset.accentHex}55, transparent 62%), ${preset.bgHex}`
        : `radial-gradient(circle at 38% 22%, ${preset.accentHex}44, transparent 58%), radial-gradient(circle at 75% 80%, ${preset.accent2Hex}38, transparent 58%), ${preset.bgHex}`;

  return (
    <div
      className="w-full h-full p-2.5 flex flex-col justify-between relative overflow-hidden"
      style={{ background: bgCss, backgroundSize: isCyber ? '14px 14px, 14px 14px, auto' : undefined }}
    >
      {/* Top phone header */}
      <div className="flex items-center justify-between opacity-75 pt-0.5">
        <span className="w-4 h-1 rounded-full" style={{ background: muted }} />
        <span className="text-[7px] font-bold tracking-widest" style={{ color: ink }}>AURA</span>
        <span className="w-2 h-2 rounded-full" style={{ background: muted }} />
      </div>

      {/* Distinct Artwork Shape */}
      <div className="flex-1 flex flex-col items-center justify-center gap-2">
        {isVinyl ? (
          <div className="relative w-16 h-16 rounded-full flex items-center justify-center shadow-xl border border-white/15" style={{ background: 'repeating-radial-gradient(circle, #14151a 0 2px, #272934 3px, #0b0c10 4px)' }}>
            <div className="w-7 h-7 rounded-full" style={{ background: 'linear-gradient(135deg, #22D3EE, #FF3A98)' }} />
            <div className="absolute -top-1 end-0 w-0.5 h-8 bg-zinc-200 rotate-12 rounded-full" />
          </div>
        ) : isSapphire ? (
          <div className="w-16 h-16 rounded-full p-1 flex items-center justify-center" style={{ border: '2px dashed rgba(59,130,246,0.85)', boxShadow: '0 0 18px rgba(34,211,238,0.4)' }}>
            <div className="w-11 h-11 rounded-full" style={{ background: 'linear-gradient(135deg, #3B82F6, #22D3EE)' }} />
          </div>
        ) : isWhite ? (
          <div className="w-14 h-14 rounded-full p-1.5 bg-white shadow-[0_8px_20px_rgba(236,72,153,0.22)]">
            <div className="w-full h-full rounded-full" style={{ background: 'linear-gradient(135deg, #FCE7F3, #F472B6)' }} />
          </div>
        ) : (
          <div
            className={`w-14 h-14 flex items-center justify-center relative ${isCarbon ? 'rotate-[-2deg]' : ''}`}
            style={{
              borderRadius: preset.artRadius || '18px',
              background: isCyber
                ? 'linear-gradient(135deg, #06B6D4, #8B5CF6, #EC4899)'
                : isAmethyst
                  ? 'linear-gradient(135deg, #D946EF, #8B5CF6)'
                  : isEmerald
                    ? 'linear-gradient(135deg, #10B981, #06B6D4)'
                    : isSolar
                      ? 'linear-gradient(135deg, #F97316, #FBBF24)'
                      : 'linear-gradient(135deg, #EF4444, #334155)',
              padding: isCyber || isAmethyst || isEmerald ? '2px' : '0px',
              boxShadow: `0 6px 20px ${preset.accentHex}55`,
            }}
          >
            <div
              className="w-full h-full flex items-center justify-center"
              style={{
                borderRadius: isCyber ? '10px' : isCarbon ? '12px' : isAmethyst ? '26px' : isEmerald ? '22px' : '18px',
                background: `linear-gradient(145deg, ${preset.accentHex}44, ${preset.bgHex})`,
              }}
            >
              <span className="w-4 h-4 rounded-full border border-white/60" />
            </div>
          </div>
        )}
        <div className="w-3/4 h-1.5 rounded-full" style={{ background: ink, opacity: 0.8 }} />
        <div className="w-1/2 h-1 rounded-full" style={{ background: muted }} />
      </div>

      {/* Distinct Waveform Style + Play Button */}
      <div
        className={`space-y-1.5 p-1.5 rounded-xl ${
          isAmethyst || isEmerald || isSapphire ? 'bg-white/[0.06] border border-white/10' : ''
        }`}
      >
        {isAmethyst || isSolar || isWhite ? (
          <svg viewBox="0 0 120 18" className="w-full h-4 overflow-visible">
            <path
              d={
                isSolar
                  ? 'M0,9 Q10,1 20,9 T40,9 T60,9 T80,9 T100,9 T120,9'
                  : 'M0,9 C15,1 25,17 40,9 C55,1 65,17 80,9 C95,1 105,17 120,9'
              }
              fill="none"
              stroke={preset.accentHex}
              strokeWidth={isWhite ? '1.5' : '2.2'}
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <div className="flex items-end justify-center gap-[2px] h-4">
            {[35, 70, 95, 45, 85, 100, 60, 40, 80, 55, 30, 50, 75, 40].map((h, i) => (
              <span
                key={i}
                className={isEmerald ? 'w-[1.8px] rounded-full' : 'w-[2.5px] rounded-full'}
                style={{
                  height: `${h}%`,
                  background: isVinyl
                    ? `hsl(${185 + i * 11}, 90%, 66%)`
                    : isCyber
                      ? i % 2 === 0 ? '#06B6D4' : '#EC4899'
                      : isCarbon
                        ? i < 8 ? '#EF4444' : muted
                        : i < 8 ? preset.accentHex : muted,
                }}
              />
            ))}
          </div>
        )}
        <div className="flex items-center justify-center gap-2">
          <span className="w-2 h-2 rounded-full" style={{ background: muted }} />
          <span
            className={`w-6 h-6 flex items-center justify-center ${isCyber ? 'rounded-md border border-cyan-400' : isCircle || !isCyber ? 'rounded-full' : ''}`}
            style={{
              background: isAmethyst || isVinyl
                ? '#111317'
                : isWhite
                  ? '#FFFFFF'
                  : isCyber
                    ? 'rgba(6,182,212,0.18)'
                    : preset.accentHex,
              border: isAmethyst || isVinyl ? `2px solid ${preset.accentHex}` : undefined,
              boxShadow: isWhite ? '0 3px 10px rgba(236,72,153,0.28)' : `0 2px 10px ${preset.accentHex}55`,
            }}
          >
            <span
              className="w-0 h-0 border-y-[3px] border-y-transparent border-s-[5px] ms-0.5"
              style={{ borderInlineStartColor: isWhite ? '#EC4899' : '#FFFFFF' }}
            />
          </span>
          <span className="w-2 h-2 rounded-full" style={{ background: muted }} />
        </div>
      </div>
    </div>
  );
};

const PlayerStyleMiniMockup: React.FC<{ styleId: string; accent: string }> = ({
  styleId,
  accent,
}) => {
  if (styleId === 'amoled') {
    return (
      <div className="w-full h-full bg-black p-2.5 flex flex-col items-center justify-between">
        <span className="w-6 h-1 rounded-full bg-white/25" />
        <div
          className="w-14 h-14 rounded-full p-1 flex items-center justify-center"
          style={{ border: `2px solid ${accent}` }}
        >
          <div className="w-full h-full rounded-full bg-zinc-900 border border-white/15" />
        </div>
        <div className="w-full space-y-2 pb-1">
          <div className="h-1 rounded-full bg-white/15 overflow-hidden">
            <div className="w-2/3 h-full rounded-full" style={{ background: accent }} />
          </div>
          <div className="flex justify-center">
            <span className="w-6 h-6 rounded-full" style={{ background: accent }} />
          </div>
        </div>
      </div>
    );
  }
  if (styleId === 'vinyl') {
    return (
      <div className="w-full h-full bg-gradient-to-b from-[#1e1928] to-[#0b0a0f] p-2.5 flex flex-col items-center justify-between relative">
        <span className="w-6 h-1 rounded-full bg-white/30" />
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center shadow-lg border border-white/10"
          style={{
            background:
              'repeating-radial-gradient(circle, #18181b 0px, #18181b 2px, #27272e 3px, #111 4px)',
          }}
        >
          <div
            className="w-6 h-6 rounded-full"
            style={{ background: `linear-gradient(135deg, ${accent}, #6366f1)` }}
          />
        </div>
        <div className="absolute top-6 end-3 w-0.5 h-8 bg-zinc-300 rotate-12 rounded-full" />
        <div className="w-full space-y-2 pb-1">
          <div className="w-3/4 h-1 mx-auto rounded-full bg-white/60" />
          <div className="flex justify-center">
            <span className="w-6 h-6 rounded-full" style={{ background: accent }} />
          </div>
        </div>
      </div>
    );
  }
  if (styleId === 'large-art') {
    return (
      <div className="w-full h-full bg-[#09090D] relative flex flex-col justify-end p-2.5 overflow-hidden">
        <div
          className="absolute inset-x-0 top-0 h-[72%]"
          style={{ background: `linear-gradient(145deg, ${accent}, #4F46E5 60%, #09090D)` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/30 to-[#09090D]" />
        <div className="relative z-10 space-y-1.5 pb-1">
          <div className="w-3/4 h-1.5 rounded-full bg-white/90" />
          <div className="w-1/2 h-1 rounded-full bg-white/45" />
          <div className="h-1 rounded-full bg-white/20 overflow-hidden mt-2">
            <div className="w-1/2 h-full rounded-full" style={{ background: accent }} />
          </div>
          <div className="flex justify-center pt-1">
            <span className="w-6 h-6 rounded-full bg-white" />
          </div>
        </div>
      </div>
    );
  }
  if (styleId === 'minimalist') {
    return (
      <div className="w-full h-full bg-[#f5f5f7] p-2.5 flex flex-col items-center justify-between">
        <span className="w-6 h-1 rounded-full bg-slate-300" />
        <div className="w-12 h-12 rounded-md bg-gradient-to-br from-slate-700 to-slate-900 shadow-md" />
        <div className="w-full space-y-2 pb-1">
          <div className="w-3/4 h-1.5 mx-auto rounded-full bg-slate-800" />
          <div className="h-0.5 rounded-full bg-slate-300 overflow-hidden">
            <div className="w-1/2 h-full" style={{ background: accent }} />
          </div>
          <div className="flex justify-center">
            <span className="w-5 h-5 rounded-full bg-slate-900" />
          </div>
        </div>
      </div>
    );
  }
  // xiaomi / Aura Signature default mockup
  return (
    <div
      className="w-full h-full p-2.5 flex flex-col items-center justify-between"
      style={{
        background: `radial-gradient(circle at 50% 28%, ${accent}66, transparent 60%), #0B0B12`,
      }}
    >
      <div className="flex gap-1">
        <span className="w-3 h-1 rounded-full bg-white/75" />
        <span className="w-3 h-1 rounded-full bg-white/25" />
        <span className="w-3 h-1 rounded-full bg-white/25" />
      </div>
      <div
        className="w-13 h-13 rounded-2xl shadow-xl border border-white/20"
        style={{ background: `linear-gradient(135deg, ${accent}, #6366f1)` }}
      />
      <div className="w-full space-y-2 pb-1">
        <div className="w-3/4 h-1.5 rounded-full bg-white/85" />
        <div className="h-1 rounded-full bg-white/20 overflow-hidden">
          <div className="w-3/5 h-full rounded-full" style={{ background: accent }} />
        </div>
        <div className="flex justify-center">
          <span className="w-6 h-6 rounded-full" style={{ background: accent }} />
        </div>
      </div>
    </div>
  );
};
