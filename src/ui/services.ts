import { createContext, use } from 'react';
import type { AppLifecycle } from '../application/app-status';
import type { BackupService } from '../application/backup-service';
import type { DrillSession } from '../application/drill-session';
import type { GameSession } from '../application/game-session';
import type { PlayOn } from '../application/play-on';
import type { Practice } from '../application/practice';
import type { PreferenceStorage } from '../application/preferences';
import type { TrainingStorage } from '../application/training-storage';

export interface Services {
  readonly game: GameSession;
  readonly drill: DrillSession;
  readonly practice: Practice;
  readonly playOn: PlayOn;
  /** Starts today's drill again without saving anything. Only on the development servers. */
  readonly replayDrill?: () => Promise<DrillSession>;
  readonly storage: TrainingStorage;
  readonly preferences: PreferenceStorage;
  readonly backup: BackupService;
  readonly lifecycle: AppLifecycle;
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const services = use(ServicesContext);
  if (!services) throw new Error('ServicesContext is missing');
  return services;
}
