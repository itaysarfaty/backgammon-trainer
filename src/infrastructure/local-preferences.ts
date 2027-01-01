import { z } from 'zod';
import { DEFAULT_PREFERENCES, type Preferences, type PreferenceStorage } from '../application/preferences';
import { Store } from '../application/store';

const KEY = 'backgammon-trainer.preferences';
const saved = z.object({ markMovable: z.boolean() }).partial();

export class LocalPreferences implements PreferenceStorage {
  readonly current = new Store<Preferences>(load());

  change(changes: Partial<Preferences>): void {
    this.current.set({ ...this.current.get(), ...changes });
    try {
      localStorage.setItem(KEY, JSON.stringify(this.current.get()));
    } catch {
      // The setting still holds until the app closes.
    }
  }
}

function load(): Preferences {
  try {
    const { markMovable = DEFAULT_PREFERENCES.markMovable } = saved.parse(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
    return { markMovable };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}
