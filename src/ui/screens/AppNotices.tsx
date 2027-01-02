import type { AppStatus } from '../../application/app-status';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';

const OFFLINE_TEXT: Record<AppStatus['offline'], string> = {
  preparing: 'Saving the app for offline use. Stay online until this is done.',
  ready: 'Works offline.',
  failed: 'The app could not be saved for offline use. Open it again while online to retry.',
  unavailable: 'This browser can’t save the app for offline use.',
};

const UPDATE_TEXT: Record<AppStatus['update'], string> = {
  checking: 'Checking for updates…',
  newest: 'Up to date',
  ready: 'New version ready',
  unknown: 'Couldn’t check for updates',
};

/** Offers a newer version, above everything else on the screen. */
export function UpdateNotice() {
  const { lifecycle } = useServices();
  const { update } = useStore(lifecycle.status);
  if (update !== 'ready') return null;
  return (
    <div className="notice update">
      <p>
        <strong>New version ready</strong>
        <small>Your game and data stay.</small>
      </p>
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
  );
}

/** Answers "am I up to date?", and whether the app works offline. */
export function AppVersion() {
  const { lifecycle } = useServices();
  const { offline, update } = useStore(lifecycle.status);
  const version = lifecycle.builtAt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  return (
    <section className="setting version" aria-label="Version">
      {offline === 'unavailable' ? (
        <h3>Version</h3>
      ) : (
        <div className="setting-line">
          <h3 className={`is-${update}`} role="status">
            {UPDATE_TEXT[update]}
          </h3>
          {(update === 'newest' || update === 'unknown') && (
            <button type="button" className="link" onClick={() => void lifecycle.checkForUpdate()}>
              {update === 'newest' ? 'Check again' : 'Try again'}
            </button>
          )}
        </div>
      )}
      <p>
        Built {version}. {OFFLINE_TEXT[offline]}
      </p>
    </section>
  );
}
