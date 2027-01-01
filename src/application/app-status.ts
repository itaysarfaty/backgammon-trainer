import type { Store } from './store';

export interface AppStatus {
  readonly engine: 'loading' | 'ready' | 'failed';
  /** Whether everything is saved on the device for offline use. */
  readonly offline: 'preparing' | 'ready' | 'failed' | 'unavailable';
  /** Whether the browser promised not to clear our data; null if it can't say. */
  readonly isStoragePersistent: boolean | null;
  /** Whether this is the newest version. "ready" means that a newer one is saved and needs a restart. */
  readonly update: 'checking' | 'newest' | 'ready' | 'unknown';
}

export interface AppLifecycle {
  readonly status: Store<AppStatus>;
  /** When this version was built. */
  readonly builtAt: Date;
  checkForUpdate(): Promise<void>;
  /**
   * Keeps a new version from restarting the app by itself, while a restart would lose
   * something on the screen. Returns a function that ends the hold.
   */
  holdRestart(): () => void;
  /** Starts the app again, in the newest version saved. Saved data stays. */
  restart(): void;
}
