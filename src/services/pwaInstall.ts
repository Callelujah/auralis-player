export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __auraDeferredPrompt?: BeforeInstallPromptEvent | null;
    __auraInstallListenersAttached?: boolean;
  }
}

type PromptListener = (prompt: BeforeInstallPromptEvent | null) => void;
type InstalledListener = () => void;

const promptListeners = new Set<PromptListener>();
const installedListeners = new Set<InstalledListener>();

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const mqStandalone = window.matchMedia?.('(display-mode: standalone)')?.matches === true;
  const mqFullscreen = window.matchMedia?.('(display-mode: fullscreen)')?.matches === true;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return mqStandalone || mqFullscreen || iosStandalone;
}

export function getDeferredPrompt(): BeforeInstallPromptEvent | null {
  if (typeof window === 'undefined') return null;
  return window.__auraDeferredPrompt ?? null;
}

export function setDeferredPrompt(event: BeforeInstallPromptEvent | null): void {
  if (typeof window === 'undefined') return;
  window.__auraDeferredPrompt = event;
  promptListeners.forEach((cb) => cb(event));
}

export function clearDeferredPrompt(): void {
  setDeferredPrompt(null);
}

export function subscribeDeferredPrompt(listener: PromptListener): () => void {
  promptListeners.add(listener);
  return () => {
    promptListeners.delete(listener);
  };
}

export function subscribeAppInstalled(listener: InstalledListener): () => void {
  installedListeners.add(listener);
  return () => {
    installedListeners.delete(listener);
  };
}

export function initGlobalInstallCapture(): void {
  if (typeof window === 'undefined' || window.__auraInstallListenersAttached) return;
  window.__auraInstallListenersAttached = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    setDeferredPrompt(e as BeforeInstallPromptEvent);
  });

  window.addEventListener('appinstalled', () => {
    clearDeferredPrompt();
    installedListeners.forEach((cb) => cb());
  });
}
