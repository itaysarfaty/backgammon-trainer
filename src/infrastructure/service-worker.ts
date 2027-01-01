import { registerSW } from 'virtual:pwa-register';

export type OfflineState = 'ready' | 'failed' | 'unavailable';

export interface ServiceWorkerHandle {
  /** Settles when every file is saved on the device, or when that turns out to be impossible. */
  readonly saved: Promise<OfflineState>;
  /** Switches to a waiting new version and reloads the page. */
  applyUpdate(): Promise<void>;
}

export function startServiceWorker(onUpdateReady: () => void): ServiceWorkerHandle {
  // The development server has no service worker.
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) {
    return { saved: Promise.resolve('unavailable'), applyUpdate: () => Promise.resolve() };
  }
  const { promise: saved, resolve } = Promise.withResolvers<OfflineState>();
  const applyUpdate = registerSW({
    immediate: true,
    onNeedRefresh: onUpdateReady,
    onRegisteredSW: (_url, registration) => {
      if (registration) void waitUntilSaved(registration).then(resolve);
      else resolve('failed');
    },
    onRegisterError: () => {
      resolve('failed');
    },
  });
  return { saved, applyUpdate: () => applyUpdate() };
}

/** A service worker installs only after it has saved every file, and is dropped if one fails. */
function waitUntilSaved(registration: ServiceWorkerRegistration): Promise<OfflineState> {
  const first = registration.installing ?? registration.waiting;
  if (registration.active || !first) return Promise.resolve(registration.active ? 'ready' : 'failed');
  return new Promise((resolve) => {
    first.addEventListener('statechange', () => {
      if (first.state === 'activated') resolve('ready');
      if (first.state === 'redundant') resolve('failed');
    });
  });
}
