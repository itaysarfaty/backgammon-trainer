import { useState } from 'react';
import { useStore } from './hooks/use-store';
import { Icon } from './Icon';
import { DrillScreen } from './screens/DrillScreen';
import { PlayScreen } from './screens/PlayScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { ReviewScreen } from './screens/ReviewScreen';
import { useServices } from './services';

const SCREENS = ['Play', 'Review', 'Drill', 'Progress'] as const;
type Screen = (typeof SCREENS)[number];

export function App() {
  const { lifecycle } = useServices();
  const { engine, update } = useStore(lifecycle.status);
  const [screen, setScreen] = useState<Screen>('Play');
  return (
    <>
      {/* The key makes each screen start at its top. */}
      <main key={screen}>
        <h1 className="visually-hidden">Backgammon Trainer</h1>
        {screen === 'Play' && (
          <PlayScreen
            onReview={() => {
              setScreen('Review');
            }}
          />
        )}
        {screen === 'Review' && <ReviewScreen />}
        {screen === 'Drill' && <DrillScreen />}
        {screen === 'Progress' && <ProgressScreen />}
      </main>
      {engine === 'loading' && (
        <p className="engine-status" role="status">
          Loading the computer player…
        </p>
      )}
      {engine === 'failed' && (
        <p className="engine-status" role="alert">
          The computer player could not load.{' '}
          <button
            type="button"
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
            {name === 'Progress' && update === 'ready' && (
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
