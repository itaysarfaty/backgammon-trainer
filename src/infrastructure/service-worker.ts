import type { AppStatus } from '../application/app-status';

type OfflineState = Exclude<AppStatus['offline'], 'preparing'>;

export interface ServiceWorkerHandle {
  /** Settles when every file is saved on the device, or when that turns out to be impossible. */
  readonly saved: Promise<OfflineState>;
  /** Settles when a newer version than this page is saved. Loading the page again then shows it. */
  readonly updateReady: Promise<void>;
  /** Looks for a newer version and saves it. Fails without a connection. */
  checkForUpdate(): Promise<void>;
}

export function startServiceWorker(): ServiceWorkerHandle {
  // The development server has no service worker.
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) {
    return {
      saved: Promise.resolve('unavailable'),
      updateReady: new Promise(() => undefined),
      checkForUpdate: () => Promise.reject(new Error('There is no service worker')),
    };
  }
  const updateReady = waitForNewController();
  const registering = navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  return {
    saved: registering.then(waitUntilSaved).catch(() => 'failed'),
    updateReady,
    checkForUpdate: async () => {
      const registration = await registering;
      await registration.update();
      const { installing } = registration;
      if (installing && !(await settles(installing))) throw new Error('The new version could not be saved');
    },
  };
}

/** A new service worker takes over as soon as it has saved its files. The first one of all is no update. */
function waitForNewController(): Promise<void> {
  const { serviceWorker } = navigator;
  return new Promise((resolve) => {
    let hasController = serviceWorker.controller !== null;
    serviceWorker.addEventListener('controllerchange', () => {
      if (hasController) resolve();
      hasController = true;
    });
    // It may have happened while this page was still loading, even before any script could listen.
    if (hasController) {
      isPageOutdated().then(
        (isOutdated) => {
          if (isOutdated) resolve();
        },
        () => undefined,
      );
    }
  });
}

/** Whether the saved page starts another script than this one did. Each build gives the script a new name. */
async function isPageOutdated(): Promise<boolean> {
  const script = document.querySelector('script[type="module"]')?.getAttribute('src');
  // The service worker answers this with the page that it would open next.
  const response = await fetch('/index.html');
  return response.ok && !!script && !(await response.text()).includes(script);
}

async function waitUntilSaved({ active, installing, waiting }: ServiceWorkerRegistration): Promise<OfflineState> {
  const first = installing ?? waiting;
  if (active) return 'ready';
  return first && (await settles(first)) ? 'ready' : 'failed';
}

/** A service worker installs only after it has saved every file, and is dropped if one fails. */
function settles(worker: ServiceWorker): Promise<boolean> {
  return new Promise((resolve) => {
    const check = () => {
      if (worker.state === 'activated') resolve(true);
      if (worker.state === 'redundant') resolve(false);
    };
    worker.addEventListener('statechange', check);
    check();
  });
}
