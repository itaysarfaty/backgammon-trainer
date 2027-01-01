import type { AppStatus } from '../../application/app-status';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';

const SOURCE_URL = 'https://github.com/itaysarfaty/backgammon-trainer';

const OFFLINE_TEXT: Record<AppStatus['offline'], string> = {
  preparing: 'Saving the app for offline use. Stay online until this is done.',
  ready: 'Ready to use offline.',
  failed: 'The app could not be saved for offline use. Open it again while online to retry.',
  unavailable: 'This browser can’t save the app for offline use.',
};

export function AboutApp() {
  const { lifecycle } = useServices();
  const { offline, isStoragePersistent, isUpdateReady } = useStore(lifecycle.status);
  return (
    <>
      <h3>About</h3>
      <p>{OFFLINE_TEXT[offline]}</p>
      {isStoragePersistent === false && (
        <p>The browser may clear your data when space runs low. Adding the app to your Home Screen helps.</p>
      )}
      {isUpdateReady && (
        <div className="notice">
          <p>A new version is ready. Updating restarts the app and keeps your game and data.</p>
          <button
            type="button"
            onClick={() => {
              lifecycle.applyUpdate();
            }}
          >
            Update now
          </button>
        </div>
      )}
      <p>
        Backgammon Trainer is free software under the GNU GPL, version 3 or later, and comes with no warranty.{' '}
        <a href={SOURCE_URL}>Source code and license</a>
      </p>
      <p>
        It plays with <a href="https://www.gnu.org/software/gnubg/">GNU Backgammon</a>, through the Go port in{' '}
        <a href="https://github.com/foochu/bgweb-api">bgweb-api</a>.
      </p>
    </>
  );
}
