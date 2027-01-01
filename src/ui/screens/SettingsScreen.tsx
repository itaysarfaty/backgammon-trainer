import { APPEARANCES } from '../../application/preferences';
import { Headline } from '../Headline';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';
import { AboutApp } from './AboutApp';
import { AppVersion, UpdateNotice } from './AppNotices';
import { DataControls } from './DataControls';

export function SettingsScreen() {
  return (
    <section aria-label="Settings">
      <UpdateNotice />
      <Headline title="Settings" note="Everything stays on this device." />
      <Preferences />
      <DataControls />
      <AboutApp />
      <AppVersion />
    </section>
  );
}

function Preferences() {
  const { preferences } = useServices();
  const { appearance, markMovable } = useStore(preferences.current);
  return (
    <div className="preferences">
      <div className="setting">
        <span id="appearance">Appearance</span>
        <div className="choice" role="group" aria-labelledby="appearance">
          {APPEARANCES.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === appearance}
              onClick={() => {
                preferences.change({ appearance: name });
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <label className="setting">
        <span>
          Mark the checkers I can move
          <small>Puts a dot on them before you tap anything.</small>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={markMovable}
          onChange={(event) => {
            preferences.change({ markMovable: event.target.checked });
          }}
        />
      </label>
    </div>
  );
}
