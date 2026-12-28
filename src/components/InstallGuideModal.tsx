import React from 'react';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const InstallGuideModal: React.FC = () => {
  const { installGuideOpen, setInstallGuideOpen, installPrompt, triggerInstall } = useApp();

  if (!installGuideOpen) return null;

  return (
    <div className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md glass rounded-t-3xl sm:rounded-3xl p-5 space-y-4 animate-sheet-up">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src="/icons/icon.svg" alt="Auralis" className="w-10 h-10 rounded-xl shadow" />
            <div>
              <h2 className="text-base font-bold text-[var(--text)]">Install Auralis App</h2>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Launch fullscreen & play local media offline
              </p>
            </div>
          </div>
          <button
            onClick={() => setInstallGuideOpen(false)}
            className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {installPrompt && (
          <button
            onClick={async () => {
              await triggerInstall();
              setInstallGuideOpen(false);
            }}
            className="w-full h-11 rounded-2xl text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            <Download className="w-4 h-4" /> Install Now
          </button>
        )}

        <div className="space-y-2.5">
          <div className="p-3 rounded-2xl bg-[var(--bg-subtle)] flex items-start gap-3">
            <Smartphone className="w-4 h-4 text-accent mt-0.5 shrink-0" />
            <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
              <p className="font-bold text-[var(--text)] mb-0.5">Android (Chrome / Edge / Samsung)</p>
              Tap the browser menu <strong>(⋮)</strong> → select <strong>&ldquo;Install app&rdquo;</strong> or <strong>&ldquo;Add to Home screen&rdquo;</strong> → confirm.
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--bg-subtle)] flex items-start gap-3">
            <Share className="w-4 h-4 text-sky-500 mt-0.5 shrink-0" />
            <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
              <p className="font-bold text-[var(--text)] mb-0.5">iPhone / iPad (Safari)</p>
              Tap the <strong>Share</strong> icon in the toolbar → scroll down → tap <strong>&ldquo;Add to Home Screen&rdquo;</strong>.
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-[var(--bg-subtle)] flex items-start gap-3">
            <Monitor className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
            <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
              <p className="font-bold text-[var(--text)] mb-0.5">Desktop (Chrome / Edge)</p>
              Click the <strong>Install icon</strong> on the right side of the address bar, or open menu <strong>(⋮)</strong> → <strong>&ldquo;Install Auralis&rdquo;</strong>.
            </div>
          </div>
        </div>

        <button
          onClick={() => setInstallGuideOpen(false)}
          className="w-full h-10 rounded-2xl bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          Got it
        </button>
      </div>
    </div>
  );
};
