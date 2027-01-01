import React from 'react';
import { Loader2, RefreshCw, ShieldCheck, Settings } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { openNativeAppSettings } from '../services/nativeMedia';

export const WelcomeScreen: React.FC = () => {
  const {
    welcomeOpen,
    dismissWelcome,
    isNativeApp,
    nativePermission,
    scanningDevice,
    requestAndScanDeviceMedia,
    triggerInstall,
    settings,
    tr,
  } = useApp();

  if (!welcomeOpen) return null;

  const isAr = settings.language === 'ar';
  const permDenied =
    isNativeApp &&
    (nativePermission?.audio === 'denied' || nativePermission?.video === 'denied');

  return (
    <div className="fixed inset-0 z-[70] bg-[var(--bg)] flex flex-col justify-between px-6 py-8 animate-fade-in">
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
            {isAr
              ? 'اسمح لتطبيق أورا بالوصول إلى ملفات الصوت والفيديو على جهازك ليقوم تلقائياً بجلبها وتنظيمها بدون أي رفع يدوي.'
              : 'Allow Aura to access audio and video files on your device so it can automatically discover, organize, and play all your media with zero manual uploading.'}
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

        {/* Privacy note */}
        <div className="p-3.5 rounded-2xl bg-[var(--bg-subtle)] text-start flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
          <p className="text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
            {isAr ? (
              <>
                <strong className="text-[var(--text)]">آمن وخصوصي 100%:</strong> جميع ملفاتك تبقى على جهازك فقط. أورا يقرأ مكتبة الصوت والفيديو محلياً ولا يرفع أي ملف للإنترنت.
              </>
            ) : (
              <>
                <strong className="text-[var(--text)]">100% Private & Local:</strong> Your media never leaves your device. Aura reads your Android MediaStore directly and never uploads files anywhere.
              </>
            )}
          </p>
        </div>
      </div>

      {/* Bottom Actions */}
      <div
        className="max-w-md mx-auto w-full space-y-2.5"
        style={{ paddingBottom: 'max(8px, var(--safe-bottom))' }}
      >
        {scanningDevice ? (
          <div className="p-4 rounded-2xl surface-card flex items-center justify-center gap-3">
            <Loader2 className="w-5 h-5 animate-spin text-accent" />
            <p className="text-xs font-bold text-[var(--text)]">
              {isAr ? 'جارٍ فحص الصوت والفيديو تلقائياً…' : 'Scanning device audio & video…'}
            </p>
          </div>
        ) : isNativeApp ? (
          <>
            <button
              onClick={async () => {
                await requestAndScanDeviceMedia();
              }}
              className="w-full h-12 rounded-2xl text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-transform cursor-pointer"
              style={{ background: 'var(--accent)' }}
            >
              <RefreshCw className="w-4 h-4" />
              {isAr ? 'السماح بالوصول وفحص الملفات تلقائياً' : 'Allow Access & Scan Media'}
            </button>
            {permDenied && (
              <button
                onClick={() => openNativeAppSettings()}
                className="w-full h-11 rounded-2xl bg-[var(--bg-subtle)] text-[var(--text)] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                {isAr ? 'فتح إعدادات الصلاحيات في أندرويد' : 'Open Android Permission Settings'}
              </button>
            )}
          </>
        ) : (
          <button
            onClick={() => {
              dismissWelcome();
              triggerInstall();
            }}
            className="w-full h-12 rounded-2xl text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] transition-transform cursor-pointer"
            style={{ background: 'var(--accent)' }}
          >
            {isAr ? 'تثبيت تطبيق أورا' : 'Install Aura App'}
          </button>
        )}

        <p className="text-center text-[10.5px] text-[var(--text-muted)] pt-2">
          100% local & offline-ready
        </p>
      </div>
    </div>
  );
};
