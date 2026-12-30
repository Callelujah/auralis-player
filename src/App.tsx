import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { MiniPlayer } from './components/MiniPlayer';
import { FullPlayer } from './components/FullPlayer';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { SearchModal } from './components/SearchModal';
import { EditTrackModal } from './components/EditTrackModal';
import { AddToPlaylistModal } from './components/AddToPlaylistModal';
import { EqualizerModal } from './components/EqualizerModal';
import { WelcomeScreen } from './components/WelcomeScreen';
import { InstallGuideModal } from './components/InstallGuideModal';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';
import { HomePage } from './pages/HomePage';
import { MusicLibraryPage } from './pages/MusicLibraryPage';
import { VideosPage } from './pages/VideosPage';
import { PlaylistsPage } from './pages/PlaylistsPage';
import { SettingsPage } from './pages/SettingsPage';

const AppShell: React.FC = () => {
  const {
    activeTab,
    currentTrack,
    settings,
    toasts,
    ready,
    deleteTarget,
    deletingMedia,
    cancelDeleteTarget,
    confirmDeleteTarget,
  } = useApp();

  const bgClass =
    settings.appearance.backgroundStyle === 'solid'
      ? 'app-bg-solid'
      : settings.appearance.backgroundStyle === 'aurora'
        ? 'app-bg-aurora'
        : 'app-bg-gradient';

  // No bottom navigation bar — only reserve space for the floating Mini-Player when active
  const bottomPad = currentTrack ? 'pb-24' : 'pb-10';

  if (!ready) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-[#090B12] text-white gap-3">
        <img src="/icons/icon.svg" alt="Aura" className="w-20 h-20 rounded-[24px] shadow-2xl" />
        <p className="text-base font-bold tracking-wide">Aura</p>
        <p className="text-[11px] text-white/45">by Mohannad Gamal</p>
      </div>
    );
  }

  return (
    <div className={`min-h-dvh ${bgClass} relative`}>
      {/* Dynamic subtle ambient blur backdrop when backgroundStyle === 'blur' */}
      {settings.appearance.backgroundStyle === 'blur' && currentTrack?.artwork && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
          <img
            src={currentTrack.artwork}
            alt=""
            className="w-full h-full object-cover scale-125 opacity-14 blur-3xl"
          />
        </div>
      )}

      <main className={`relative z-10 min-h-dvh ${bottomPad}`}>
        {activeTab === 'home' && <HomePage />}
        {activeTab === 'music' && <MusicLibraryPage />}
        {activeTab === 'videos' && <VideosPage />}
        {activeTab === 'playlists' && <PlaylistsPage />}
        {activeTab === 'settings' && <SettingsPage />}
      </main>

      {/* Unobstructed Floating Mini-Player (no bottom nav bar beneath it) */}
      <MiniPlayer />

      {/* Fullscreen & Overlay Modals */}
      <FullPlayer />
      <VideoPlayerModal />
      <SearchModal />
      <EditTrackModal />
      <AddToPlaylistModal />
      <EqualizerModal />
      <InstallGuideModal />
      <WelcomeScreen />
      <ConfirmDeleteModal
        target={deleteTarget}
        busy={deletingMedia}
        isAr={settings.language === 'ar'}
        onCancel={cancelDeleteTarget}
        onConfirm={confirmDeleteTarget}
      />

      {/* Toast Stack */}
      <div className="fixed top-4 inset-x-4 z-[60] flex flex-col items-center gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-2xl backdrop-blur-xl animate-slide-up max-w-sm text-center ${
              toast.tone === 'error'
                ? 'bg-rose-600/95 text-white'
                : toast.tone === 'success'
                  ? 'bg-emerald-600/95 text-white'
                  : 'bg-zinc-900/92 text-white border border-white/10'
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
