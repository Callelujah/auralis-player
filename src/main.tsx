import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initGlobalInstallCapture } from './services/pwaInstall';
import './index.css';

// Ensure global beforeinstallprompt & appinstalled listeners are synced right at startup
initGlobalInstallCapture();

// Register PWA Service Worker without caching the SW script itself
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        reg.update().catch(() => {});
      })
      .catch(() => {
        // Ignore registration errors in restricted contexts
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
