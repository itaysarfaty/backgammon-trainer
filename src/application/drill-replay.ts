import type { DailyDrill } from './records';
import type { TrainingStorage } from './training-storage';

/** What a drill reads and saves. */
export type DrillStorage = Pick<
  TrainingStorage,
  'listCards' | 'listDecisions' | 'loadDailyDrill' | 'saveDailyDrill' | 'recordAnswer'
>;

/**
 * Lets a drill be done again from its first position, to try out the app during development. It reads from the
 * real storage and never writes to it: what the replay saves is kept in memory and forgotten.
 */
export function replayStorage(real: Pick<DrillStorage, 'listCards' | 'listDecisions' | 'loadDailyDrill'>): DrillStorage {
  let replayed: DailyDrill | null = null;
  const save = (drill: DailyDrill) => {
    replayed = drill;
    return Promise.resolve();
  };
  return {
    listCards: () => real.listCards(),
    listDecisions: () => real.listDecisions(),
    loadDailyDrill: async () => {
      if (replayed) return replayed;
      const drill = await real.loadDailyDrill();
      return drill && { ...drill, items: drill.items.map((item) => ({ ...item, loss: null, repeatLoss: undefined })) };
    },
    saveDailyDrill: save,
    recordAnswer: save,
  };
}
