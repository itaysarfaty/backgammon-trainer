import { useState } from 'react';
import { useStore } from './hooks/use-store';
import { DrillScreen } from './screens/DrillScreen';
import { PlayScreen } from './screens/PlayScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { ReviewScreen } from './screens/ReviewScreen';
import { useServices } from './services';

const SCREENS = ['Play', 'Review', 'Drill', 'Progress'] as const;
type Screen = (typeof SCREENS)[number];

export function App() {
  const { lifecycle } = useServices();
  const { engine } = useStore(lifecycle.status);
  const [screen, setScreen] = useState<Screen>('Play');
  return (
    <>
      <main>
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
          Loading the engine. The first time takes a while.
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
              window.scrollTo(0, 0);
            }}
          >
            {name}
          </button>
        ))}
      </nav>
    </>
  );
}
