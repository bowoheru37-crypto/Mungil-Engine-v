export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !window.isSecureContext) return;

  // Vite dev serves the source entry directly; install the worker only for built deployments.
  const isViteDev = Array.from(document.scripts).some((script) =>
    /\/src\/main\.tsx(?:\?|$)/.test(script.src)
  );
  if (isViteDev) return;

  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Offline support is progressive enhancement and must never block startup.
    });
  }, { once: true });
}
