import { toast } from './toast';

/** Service Worker registrieren (Offline-Cache, Push) und bei neuer Version einen Hinweis zeigen. */
export function registerServiceWorker(): void {
  if (!('serviceWorker' in navigator)) return;
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; }
    toast('Neue Version verfügbar.', { action: { label: 'Neu laden', run: () => location.reload() } });
  });
  if (location.protocol !== 'file:') {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
}
