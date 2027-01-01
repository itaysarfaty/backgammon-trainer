import type { Store } from './store';

export interface Preferences {
  /** Marks the checkers that can move before I tap one. */
  readonly markMovable: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = { markMovable: false };

/** My settings on this device. */
export interface PreferenceStorage {
  readonly current: Store<Preferences>;
  change(changes: Partial<Preferences>): void;
}
