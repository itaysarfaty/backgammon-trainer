import type { AppLifecycle, AppStatus } from '../application/app-status';
import type { BackgammonEngine } from '../application/engine';
import { Store } from '../application/store';
import type { ServiceWorkerHandle } from './service-worker';
import { wait } from './system';

const MIN_CHECK_MS = 700;

const INITIAL: AppStatus = {
  engine: 'loading',
  offline: 'preparing',
  isStoragePersistent: null,
  update: 'checking',
};

/** Watches the engine, the service worker and the storage permission, and moves to new versions. */
export class BrowserLifecycle implements AppLifecycle {
  readonly status = new Store<AppStatus>(INITIAL);
  private readonly holds = new Set<symbol>();
  /** Whether I have touched the app since it was opened or came back into view. */
  private isInUse = false;

  constructor(
    private readonly engine: BackgammonEngine,
    private readonly serviceWorker: ServiceWorkerHandle,
    readonly builtAt: Date,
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
    this.requestPersistentStorage().catch(() => undefined);
    this.followUpdates();
  }

  async checkForUpdate(): Promise<void> {
    if (this.status.get().update === 'ready') return;
    this.update({ update: 'checking' });
    const [result] = await Promise.all([
      this.serviceWorker.checkForUpdate().then(
        () => 'newest' as const,
        () => 'unknown' as const,
      ),
      // A check is often over at once, and would look as if nothing had happened.
      wait(MIN_CHECK_MS),
    ]);
    // The check also ends when a newer version was found and saved.
    if (this.status.get().update === 'checking') this.update({ update: result });
  }

  holdRestart(): () => void {
    const hold = Symbol('hold');
    this.holds.add(hold);
    return () => {
      this.holds.delete(hold);
    };
  }

  restart(): void {
    window.location.reload();
  }

  /**
   * An iPhone can keep the app in memory for days, so it looks for a new version each time
   * it comes back into view, not only when it starts.
   */
  private followUpdates(): void {
    for (const event of ['pointerdown', 'keydown']) {
      window.addEventListener(event, () => (this.isInUse = true), { capture: true });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      this.isInUse = false;
      this.restartIfUnnoticed();
      void this.checkForUpdate();
    });
    window.addEventListener('online', () => void this.checkForUpdate());
    void this.serviceWorker.updateReady.then(() => {
      this.update({ update: 'ready' });
      this.restartIfUnnoticed();
    });
    void this.checkForUpdate();
  }

  private restartIfUnnoticed(): void {
    if (this.status.get().update === 'ready' && !this.isInUse && this.holds.size === 0) this.restart();
  }

  private async requestPersistentStorage(): Promise<void> {
    if (!('storage' in navigator) || !('persist' in navigator.storage)) return;
    this.update({ isStoragePersistent: await navigator.storage.persist() });
  }

  private update(changes: Partial<AppStatus>): void {
    this.status.set({ ...this.status.get(), ...changes });
  }
}
