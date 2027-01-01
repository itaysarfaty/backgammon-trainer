import { createContext, use } from 'react';
import type { AppLifecycle } from '../application/app-status';
import type { BackupService } from '../application/backup-service';
import type { DrillSession } from '../application/drill-session';
import type { GameSession } from '../application/game-session';
import type { GameRepository, MistakeRepository } from '../application/repositories';

export interface Services {
  readonly game: GameSession;
  readonly drill: DrillSession;
  readonly games: GameRepository;
  readonly mistakes: MistakeRepository;
  readonly backup: BackupService;
  readonly lifecycle: AppLifecycle;
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const services = use(ServicesContext);
  if (!services) throw new Error('ServicesContext is missing');
  return services;
}
