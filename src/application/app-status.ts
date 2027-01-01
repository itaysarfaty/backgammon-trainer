import type { Store } from './store';

export interface AppStatus {
  readonly engine: 'loading' | 'ready' | 'failed';
  /** Whether everything is saved on the device for offline use. */
  readonly offline: 'preparing' | 'ready' | 'failed' | 'unavailable';
  /** Whether the browser promised not to clear our data; null if it can't say. */
  readonly isStoragePersistent: boolean | null;
  readonly isUpdateReady: boolean;
}

export interface AppLifecycle {
  readonly status: Store<AppStatus>;
  /** Reloads into the new version. Nothing else ever triggers an update. */
  applyUpdate(): void;
  /** Starts the app again, such as after all data was replaced. */
  reload(): void;
}
