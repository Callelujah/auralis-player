import React from 'react';
import { Compass, Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const InstallGuideModal: React.FC = () => {
  const { installGuideOpen, setInstallGuideOpen, installPrompt, triggerInstall, settings } = useApp();

  if (!installGuideOpen) return null;

  const isAr = settings.language === 'ar';

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm animate-fade-in"
      onClick={() => setInstallGuideOpen(false)}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto glass rounded-t-3xl sm:rounded-3xl p-5 space-y-4 animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img src="/icons/icon.svg" alt="Aura" className="w-10 h-10 rounded-xl shadow shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[var(--text)] truncate">
                {isAr ? 'تثبيت تطبيق أورا (Aura)' : 'Install Aura App'}
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)] truncate">
                {isAr ? 'تشغيل بملء الشاشة وبدون إنترنت' : 'Launch fullscreen & play local media offline'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setInstallGuideOpen(false)}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="w-8 h-8 rounded-full flex items-center justify-center bg-[var(--bg-subtle)] text-[var(--text)] hover:bg-[var(--bg-hover)] shrink-0 cursor-pointer"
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
            <Download className="w-4 h-4" /> {isAr ? 'تثبيت الآن' : 'Install Now'}
          </button>
        )}

        <div className="space-y-2.5">
          {/* Android Chrome */}
          <div className="p-3 rounded-2xl bg-[var(--bg-subtle)] flex items-start gap-3">
            <Smartphone className="w-4 h-4 text-accent mt-0.5 shrink-0" />
            <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
              <p className="font-bold text-[var(--text)] mb-0.5">
                {isAr ? 'أندرويد — Chrome' : 'Android Chrome'}
              </p>
              {isAr ? (
                <>
                  اضغط قائمة المتصفح <strong>(⋮)</strong> أعلى الشاشة ← اختر <strong>«تثبيت التطبيق»</strong> أو <strong>«إضافة إلى الشاشة الرئيسية»</strong> ← تأكيد <strong>«تثبيت»</strong>.
                </>
              ) : (
                <>
                  Tap the menu <strong>(⋮)</strong> in the top-right corner → choose <strong>&ldquo;Install app&rdquo;</strong> or <strong>&ldquo;Add to Home screen&rdquo;</strong> → tap <strong>Install</strong>.
                </>
              )}
            </div>
          </div>

          {/* Samsung Internet */}
          <div className="p-3 rounded-2xl bg-[var(--bg-subtle)] flex items-start gap-3">
            <Compass className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
            <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
              <p className="font-bold text-[var(--text)] mb-0.5">
                {isAr ? 'متصفح سامسونج — Samsung Internet' : 'Samsung Internet'}
              </p>
              {isAr ? (
                <>
                  اضغط أيقونة <strong>التنزيل / الإضافة (+)</strong> في شريط العنوان، أو افتح القائمة <strong>(☰)</strong> ← <strong>«إضافة الصفحة إلى»</strong> ← <strong>«الشاشة الرئيسية»</strong>.
                </>
              ) : (
                <>
                  Tap the <strong>download / install icon</strong> in the address bar, or open menu <strong>(☰)</strong> → <strong>&ldquo;Add page to&rdquo;</strong> → <strong>&ldquo;Home screen&rdquo;</strong>.
                </>
              )}
            </div>
          </div>

          {/* iOS Safari */}
          <div className="p-3 rounded-2xl bg-[var(--bg-subtle)] flex items-start gap-3">
            <Share className="w-4 h-4 text-sky-500 mt-0.5 shrink-0" />
            <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
              <p className="font-bold text-[var(--text)] mb-0.5">
                {isAr ? 'آيفون / آيباد — Safari' : 'iOS Safari (iPhone / iPad)'}
              </p>
              {isAr ? (
                <>
                  اضغط زر <strong>المشاركة (Share)</strong> أسفل الشاشة ← مرّر للأسفل واختر <strong>«إضافة إلى الشاشة الرئيسية»</strong> ← اضغط <strong>«إضافة»</strong>.
                </>
              ) : (
                <>
                  Tap the <strong>Share</strong> button in the toolbar → scroll down → tap <strong>&ldquo;Add to Home Screen&rdquo;</strong> → tap <strong>Add</strong>.
                </>
              )}
            </div>
          </div>

          {/* Desktop */}
          <div className="p-3 rounded-2xl bg-[var(--bg-subtle)] flex items-start gap-3">
            <Monitor className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
            <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
              <p className="font-bold text-[var(--text)] mb-0.5">
                {isAr ? 'الكمبيوتر (Chrome / Edge)' : 'Desktop (Chrome / Edge)'}
              </p>
              {isAr ? (
                <>
                  اضغط أيقونة <strong>التثبيت</strong> يمين شريط العنوان، أو افتح القائمة <strong>(⋮)</strong> ← <strong>«تثبيت Aura»</strong>.
                </>
              ) : (
                <>
                  Click the <strong>Install icon</strong> at the right end of the address bar, or open menu <strong>(⋮)</strong> → <strong>&ldquo;Install Aura&rdquo;</strong>.
                </>
              )}
            </div>
          </div>
        </div>

        <button
          onClick={() => setInstallGuideOpen(false)}
          className="w-full h-10 rounded-2xl bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--text)] hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          {isAr ? 'حسناً' : 'Got it'}
        </button>
      </div>
    </div>
  );
};
