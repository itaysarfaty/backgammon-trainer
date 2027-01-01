import type { AppStatus } from '../../application/app-status';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';

const OFFLINE_TEXT: Record<AppStatus['offline'], string> = {
  preparing: 'Saving the app for offline use. Stay online until this is done.',
  ready: 'Ready to use offline.',
  failed: 'The app could not be saved for offline use. Open it again while online to retry.',
  unavailable: 'This browser can’t save the app for offline use.',
};

const UPDATE_TEXT: Record<AppStatus['update'], string> = {
  checking: 'Looking for a newer version…',
  newest: 'This is the newest version.',
  ready: 'A newer version is ready.',
  unknown: 'Couldn’t look for a newer version. Are you online?',
};

/** Whether the app works offline, which version it is, and whether there is a newer one. */
export function AppNotices() {
  const { lifecycle } = useServices();
  const { offline, update } = useStore(lifecycle.status);
  return (
    <>
      {update === 'ready' && (
        <div className="notice">
          <p>A new version is ready. Updating restarts the app and keeps your game and data.</p>
          <button
            type="button"
            className="primary"
            onClick={() => {
              lifecycle.restart();
            }}
          >
            Update now
          </button>
        </div>
      )}
      <p className={`offline is-${offline}`}>{OFFLINE_TEXT[offline]}</p>
    </>
  );
}

/** Answers "am I up to date?" */
export function AppVersion() {
  const { lifecycle } = useServices();
  const { offline, update } = useStore(lifecycle.status);
  const version = lifecycle.builtAt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  return (
    <section className="version" aria-label="Version">
      <p>
        <strong>Version of {version}</strong>
        {offline !== 'unavailable' && <small role="status">{UPDATE_TEXT[update]}</small>}
      </p>
      {(update === 'newest' || update === 'unknown') && offline !== 'unavailable' && (
        <button type="button" onClick={() => void lifecycle.checkForUpdate()}>
          Check again
        </button>
      )}
    </section>
  );
}
