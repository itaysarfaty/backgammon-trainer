import { useStore } from '../hooks/use-store';
import { useServices } from '../services';

export function Settings() {
  const { preferences } = useServices();
  const { markMovable } = useStore(preferences.current);
  return (
    <details>
      <summary>Settings</summary>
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
    </details>
  );
}
