import { useState } from 'react';
import { Icon } from './Icon';
import { useAppearance } from './hooks/use-appearance';
import { useRestartHold } from './hooks/use-restart-hold';
import { useStore } from './hooks/use-store';
import { DrillScreen } from './screens/DrillScreen';
import { PlayScreen } from './screens/PlayScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { ReviewScreen } from './screens/ReviewScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { useServices } from './services';

const SCREENS = ['Play', 'Review', 'Drill', 'Progress', 'Settings'] as const;
type Screen = (typeof SCREENS)[number];

export function App() {
  useAppearance();
  const { lifecycle, practice, playOn } = useServices();
  const { engine, update } = useStore(lifecycle.status);
  // Neither of them is saved, so a restart would end it, also while I look at another screen.
  useRestartHold(useStore(practice.round) !== null);
  useRestartHold(useStore(playOn.current) !== null);
  const [screen, setScreen] = useState<Screen>('Play');
  return (
    <>
      {/* The key makes each screen start at its top. */}
      <main key={screen}>
        <h1 className="visually-hidden">Backgammon Trainer</h1>
        {screen === 'Play' && (
          <PlayScreen
            onReview={() => {
              // I want to see this game's mistakes, and not the one that I was playing on from.
              playOn.stop();
              setScreen('Review');
            }}
          />
        )}
        {screen === 'Review' && <ReviewScreen />}
        {screen === 'Drill' && <DrillScreen />}
        {screen === 'Progress' && <ProgressScreen />}
        {screen === 'Settings' && <SettingsScreen />}
      </main>
      {engine === 'failed' && (
        <p className="engine-status" role="alert">
          The computer player could not load.{' '}
          <button
            type="button"
            className="primary"
            onClick={() => {
              lifecycle.restart();
            }}
          >
            Restart the app
          </button>
        </p>
      )}
      <nav aria-label="Screens">
        {SCREENS.map((name) => (
          <button
            key={name}
            type="button"
            aria-current={name === screen ? 'page' : undefined}
            onClick={() => {
              setScreen(name);
            }}
          >
            <Icon name={name} />
            {name}
            {name === 'Settings' && update === 'ready' && (
              <span className="badge">
                <span className="visually-hidden">, update ready</span>
              </span>
            )}
          </button>
        ))}
      </nav>
    </>
  );
}
