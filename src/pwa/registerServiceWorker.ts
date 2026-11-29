export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  // Vite dev serves the source entry directly; only production bundles should install the worker.
  const isViteDev = Array.from(document.scripts).some((script) =>
    /\/src\/main\.tsx(?:\?|$)/.test(script.src)
  );
  if (isViteDev) return;

  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Offline support is progressive enhancement; never block app startup.
    });
  }, { once: true });
}
