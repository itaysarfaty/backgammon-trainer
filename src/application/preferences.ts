import type { Store } from './store';

/** Whether the app is light or dark, or the same as the device. */
export const APPEARANCES = ['system', 'light', 'dark'] as const;
export type Appearance = (typeof APPEARANCES)[number];

export interface Preferences {
  /** Marks the checkers that can move before I tap one. */
  readonly markMovable: boolean;
  readonly appearance: Appearance;
}

export const DEFAULT_PREFERENCES: Preferences = { markMovable: false, appearance: 'system' };

/** My settings on this device. */
export interface PreferenceStorage {
  readonly current: Store<Preferences>;
  change(changes: Partial<Preferences>): void;
}
