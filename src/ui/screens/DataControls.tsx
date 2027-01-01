import { type ChangeEvent, useState } from 'react';
import type { TrainingData } from '../../application/records';
import { messageOf } from '../../message-of';
import { shareOrDownload } from '../file-export';
import { count } from '../format';
import { useServices } from '../services';

/** Exports all data to a file, and imports it after showing what will be replaced. */
export function DataControls() {
  const { backup, lifecycle } = useServices();
  const [pending, setPending] = useState<TrainingData | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      lifecycle.reload();
    });

  return (
    <>
      <h3>Your data</h3>
      <p>Everything is stored on this device only. Export it now and then to keep a copy.</p>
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
            {count(pending.decisions.length, 'decision')} and {count(pending.cards.length, 'drill position')}.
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
    </>
  );
}
