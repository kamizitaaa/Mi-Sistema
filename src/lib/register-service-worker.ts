import { Platform } from 'react-native';

/**
 * Registers public/sw.js on the web.
 * Only in the production build: in development a Service Worker would keep showing old files.
 */
export function registerServiceWorker() {
  if (Platform.OS !== 'web' || process.env.NODE_ENV !== 'production') return;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

  const register = () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.warn('Service Worker registration failed:', error);
    });
  };

  // This code can run before or after the page finished loading, so we check both cases.
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register);
}
