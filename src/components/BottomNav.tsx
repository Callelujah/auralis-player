import React from 'react';
import { Home, ListMusic, Music2, Settings, Video } from 'lucide-react';
import type { NavTab } from '../types/media';
import { useApp } from '../context/AppContext';

const ITEMS: { id: NavTab; icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; labelKey: string }[] = [
  { id: 'home', icon: Home, labelKey: 'home' },
  { id: 'music', icon: Music2, labelKey: 'music' },
  { id: 'videos', icon: Video, labelKey: 'videos' },
  { id: 'playlists', icon: ListMusic, labelKey: 'playlists' },
  { id: 'settings', icon: Settings, labelKey: 'settings' },
];

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, settings, tr } = useApp();
  const layout = settings.appearance.navLayout;

  if (layout === 'docked') {
    return (
      <nav
        aria-label="Primary"
        className="fixed bottom-0 inset-x-0 z-40 glass border-x-0 border-b-0"
        style={{ paddingBottom: 'var(--safe-bottom)' }}
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 h-16">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className="flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
                style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-medium leading-none">{tr(item.labelKey)}</span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 px-3 pointer-events-none"
      style={{ paddingBottom: 'max(10px, var(--safe-bottom))' }}
    >
      <nav
        aria-label="Primary"
        className={`pointer-events-auto mx-auto glass shadow-[var(--shadow-float)] rounded-[28px] px-2 flex items-center justify-around ${
          layout === 'compact' ? 'max-w-xs h-14' : 'max-w-md h-16'
        }`}
      >
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              title={tr(item.labelKey)}
              className={`relative flex flex-col items-center justify-center rounded-2xl transition-all duration-200 cursor-pointer ${
                layout === 'compact' ? 'w-12 h-10' : 'flex-1 h-12 gap-0.5'
              }`}
              style={{
                color: active ? 'var(--accent)' : 'var(--text-muted)',
                background: active ? 'rgba(var(--accent-rgb), 0.12)' : 'transparent',
              }}
            >
              <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.4 : 1.85} />
              {layout !== 'compact' && (
                <span className={`text-[10.5px] leading-none ${active ? 'font-semibold' : 'font-medium'}`}>
                  {tr(item.labelKey)}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
