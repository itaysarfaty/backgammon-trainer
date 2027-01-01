import type { AppStatus } from '../../application/app-status';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';

const OFFLINE_TEXT: Record<AppStatus['offline'], string> = {
  preparing: 'Saving the app for offline use. Stay online until this is done.',
  ready: 'Ready to use offline.',
  failed: 'The app could not be saved for offline use. Open it again while online to retry.',
  unavailable: 'This browser can’t save the app for offline use.',
};

/** Whether the app works offline, and whether a new version is waiting. */
export function AppNotices() {
  const { lifecycle } = useServices();
  const { offline, isUpdateReady } = useStore(lifecycle.status);
  return (
    <>
      {isUpdateReady && (
        <div className="notice">
          <p>A new version is ready. Updating restarts the app and keeps your game and data.</p>
          <button
            type="button"
            className="primary"
            onClick={() => {
              lifecycle.applyUpdate();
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
