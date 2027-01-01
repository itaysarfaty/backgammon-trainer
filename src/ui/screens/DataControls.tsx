import { type ChangeEvent, useState } from 'react';
import type { TrainingData } from '../../application/records';
import { messageOf } from '../../message-of';
import { shareOrDownload } from '../file-export';
import { count } from '../format';
import { useRestartHold } from '../hooks/use-restart-hold';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';

/** Exports all data to a file, and imports it after showing what will be replaced. */
export function DataControls() {
  const { backup, lifecycle } = useServices();
  const { isStoragePersistent } = useStore(lifecycle.status);
  const [pending, setPending] = useState<TrainingData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  // Picking a file leaves the app for a moment.
  useRestartHold(isOpen);

  const attempt = async (action: () => Promise<void>) => {
    setError(null);
    try {
      await action();
    } catch (problem) {
      setError(messageOf(problem));
    }
  };

  const exportData = () =>
    attempt(async () => {
      const date = new Intl.DateTimeFormat('en-CA').format();
      await shareOrDownload(`backgammon-trainer-${date}.json`, await backup.export());
    });

  const readFile = (event: ChangeEvent<HTMLInputElement>) => {
    const [file] = event.target.files ?? [];
    event.target.value = '';
    if (!file) return;
    void attempt(async () => {
      setPending(null);
      setPending(backup.parse(await file.text()));
    });
  };

  const importData = (data: TrainingData) =>
    attempt(async () => {
      await backup.restore(data);
      lifecycle.restart();
    });

  return (
    <details
      onToggle={(event) => {
        setIsOpen(event.currentTarget.open);
      }}
    >
      <summary>Back up your data</summary>
      <p>Your games are stored only on this device. Export them now and then to keep a copy.</p>
      {isStoragePersistent === false && (
        <p>The browser may clear them when space runs low. Adding the app to your Home Screen helps.</p>
      )}
      <div className="button-row">
        <button type="button" onClick={() => void exportData()}>
          Export
        </button>
        <label className="button">
          Import
          <input type="file" accept="application/json,.json" onChange={readFile} />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      {pending && (
        <div className="notice" role="alertdialog" aria-label="Confirm import">
          <p>
            This file has {count(pending.finishedGames.length, 'finished game')},{' '}
            {count(pending.decisions.length, 'checked move')} and {count(pending.cards.length, 'drill position')}.
            Importing it replaces everything on this device, including a game in progress.
          </p>
          <div className="button-row">
            <button
              type="button"
              onClick={() => {
                setPending(null);
              }}
            >
              Cancel
            </button>
            <button type="button" className="primary" onClick={() => void importData(pending)}>
              Replace my data
            </button>
          </div>
        </div>
      )}
    </details>
  );
}
