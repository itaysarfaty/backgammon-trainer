import type { AppLifecycle, AppStatus } from '../application/app-status';
import type { BackgammonEngine } from '../application/engine';
import { Store } from '../application/store';
import type { ServiceWorkerHandle } from './service-worker';

const INITIAL: AppStatus = {
  engine: 'loading',
  offline: 'preparing',
  isStoragePersistent: null,
  isUpdateReady: false,
};

/** Watches the engine, the service worker and the storage permission. */
export class BrowserLifecycle implements AppLifecycle {
  readonly status = new Store<AppStatus>(INITIAL);

  constructor(
    private readonly engine: BackgammonEngine,
    private readonly serviceWorker: ServiceWorkerHandle,
  ) {}

  start(): void {
    this.engine.load().then(
      () => {
        this.update({ engine: 'ready' });
      },
      () => {
        this.update({ engine: 'failed' });
      },
    );
    void this.serviceWorker.saved.then((offline) => {
      this.update({ offline });
    });
    void this.serviceWorker.updateReady.then(() => {
      this.update({ isUpdateReady: true });
    });
    this.requestPersistentStorage().catch(() => undefined);
  }

  applyUpdate(): void {
    void this.serviceWorker.applyUpdate();
  }

  reload(): void {
    window.location.reload();
  }

  private async requestPersistentStorage(): Promise<void> {
    if (!('storage' in navigator) || !('persist' in navigator.storage)) return;
    this.update({ isStoragePersistent: await navigator.storage.persist() });
  }

  private update(changes: Partial<AppStatus>): void {
    this.status.set({ ...this.status.get(), ...changes });
  }
}
