import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles/globals.css';
import { installGlobalErrorReporting } from './utils/monitoring';
import { applyThemePreference, readThemePreference } from './utils/theme';

installGlobalErrorReporting();
applyThemePreference(readThemePreference().preference);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        const announceUpdate = () => window.dispatchEvent(new Event('app:updateavailable'));
        const observeInstallingWorker = () => {
          const worker = registration.installing;
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              announceUpdate();
            }
          });
        };

        if (registration.waiting && navigator.serviceWorker.controller) announceUpdate();
        registration.addEventListener('updatefound', observeInstallingWorker);
      })
      .catch((error: unknown) => {
        console.error('Service worker registration failed:', error);
        window.dispatchEvent(new Event('app:serviceworkererror'));
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
