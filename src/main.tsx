import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BackupService } from './application/backup-service';
import { DrillScheduler } from './application/drill-scheduler';
import { DrillSession } from './application/drill-session';
import { GameSession } from './application/game-session';
import { MistakeAnalyzer } from './application/mistake-analyzer';
import { PlayOn } from './application/play-on';
import { Practice } from './application/practice';
import { loadStarterSet } from './application/starter-set';
import { VariationGenerator } from './application/variation-generator';
import { ThemeClassifier } from './domain/theme';
import { BrowserLifecycle } from './infrastructure/browser-lifecycle';
import { GnubgEngine } from './infrastructure/engine/gnubg-engine';
import { WorkerTransport } from './infrastructure/engine/worker-transport';
import { IndexedDbStorage } from './infrastructure/indexed-db-storage';
import { LocalPreferences } from './infrastructure/local-preferences';
import { startServiceWorker } from './infrastructure/service-worker';
import { SystemClock, SystemRandom, wait } from './infrastructure/system';
import { App } from './ui/App';
import { type Services, ServicesContext } from './ui/services';
import './ui/styles/app.css';
import './ui/styles/board.css';

/** Creates every object in the app and connects them. */
async function createServices(): Promise<Services> {
  const storage = await IndexedDbStorage.open(undefined, () => {
    root.render(<p role="alert">The app is open in another tab. Close that one to go on.</p>);
  });
  const serviceWorker = startServiceWorker();
  const engine = new GnubgEngine(new WorkerTransport(serviceWorker.saved));
  const clock = new SystemClock();
  const random = new SystemRandom();
  const classifier = new ThemeClassifier();
  const analyzer = new MistakeAnalyzer(engine, classifier);
  const scheduler = new DrillScheduler(classifier, random, loadStarterSet());
  const variations = new VariationGenerator(engine, classifier, random);

  const newId = () => crypto.randomUUID();
  const gameTools = { engine, analyzer, scheduler, random, clock, newId, wait };
  const game = new GameSession({ ...gameTools, storage });
  const playOn = new PlayOn(gameTools);
  const drill = new DrillSession({ analyzer, scheduler, variations, storage, clock });
  const practice = new Practice({ analyzer, scheduler, variations, storage, clock, random });
  // The build leaves this out.
  const replayDrill = import.meta.env.DEV
    ? async () => {
        const { replayStorage } = await import('./application/drill-replay');
        return new DrillSession({ analyzer, scheduler, variations, storage: replayStorage(storage), clock });
      }
    : undefined;

  const lifecycle = new BrowserLifecycle(engine, serviceWorker, new Date(__BUILT_AT__));
  lifecycle.start();
  void game.resume();
  return {
    game,
    drill,
    practice,
    playOn,
    ...(replayDrill && { replayDrill }),
    storage,
    preferences: new LocalPreferences(),
    backup: new BackupService(storage),
    lifecycle,
  };
}

const container = document.getElementById('root');
if (!container) throw new Error('The page has no root element');
const root = createRoot(container);

createServices().then(
  (services) => {
    root.render(
      <StrictMode>
        <ServicesContext value={services}>
          <App />
        </ServicesContext>
      </StrictMode>,
    );
  },
  () => {
    root.render(<p role="alert">The app could not open its storage. Private browsing may be blocking it.</p>);
  },
);
