import { APPEARANCES, type Appearance } from '../../application/preferences';
import { Headline } from '../Headline';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';
import { AboutApp } from './AboutApp';
import { AppVersion, UpdateNotice } from './AppNotices';
import { DataControls } from './DataControls';

const APPEARANCE_NAMES: Record<Appearance, string> = { system: 'Auto', light: 'Light', dark: 'Dark' };

export function SettingsScreen() {
  return (
    <section className="settings" aria-label="Settings">
      <UpdateNotice />
      <Headline title="Settings" />
      <Preferences />
      <DataControls />
      <AppVersion />
      <AboutApp />
    </section>
  );
}

function Preferences() {
  const { preferences } = useServices();
  const { appearance, markMovable } = useStore(preferences.current);
  return (
    <>
      <div className="setting">
        <h3 id="appearance">Appearance</h3>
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
              {APPEARANCE_NAMES[name]}
            </button>
          ))}
        </div>
      </div>
      <div className="setting">
        <label className="setting-line">
          <div>
            <h3 id="mark-movable">Show what I can move</h3>
            <p id="mark-movable-note">Puts a dot on those checkers.</p>
          </div>
          <input
            type="checkbox"
            role="switch"
            aria-labelledby="mark-movable"
            aria-describedby="mark-movable-note"
            checked={markMovable}
            onChange={(event) => {
              preferences.change({ markMovable: event.target.checked });
            }}
          />
        </label>
      </div>
    </>
  );
}
