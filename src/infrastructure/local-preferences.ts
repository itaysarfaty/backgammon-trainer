import { z } from 'zod';
import { APPEARANCES, DEFAULT_PREFERENCES, type Preferences, type PreferenceStorage } from '../application/preferences';
import { Store } from '../application/store';

/** The script in index.html reads the appearance from here too. */
const KEY = 'backgammon-trainer.preferences';
const saved = z.object({
  markMovable: z.boolean().default(DEFAULT_PREFERENCES.markMovable),
  appearance: z.enum(APPEARANCES).default(DEFAULT_PREFERENCES.appearance),
});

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
    return saved.parse(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}
