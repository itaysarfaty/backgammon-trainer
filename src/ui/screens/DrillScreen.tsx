import { useEffect } from 'react';
import { countCorrect, type DrillState } from '../../application/drill-session';
import { isMistake } from '../../application/mistake-analyzer';
import type { DailyDrillItem, DrillSource } from '../../application/records';
import { PlayComparison } from '../board/PlayComparison';
import { TurnInput } from '../board/TurnInput';
import { Failure } from '../Failure';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';

export function DrillScreen() {
  const { drill: session } = useServices();
  const state = useStore(session.state);

  // Opening again is harmless on the same day and starts a new drill on the next.
  useEffect(() => {
    const open = () => {
      if (document.visibilityState === 'visible') void session.open();
    };
    open();
    document.addEventListener('visibilitychange', open);
    return () => {
      document.removeEventListener('visibilitychange', open);
    };
  }, [session]);

  return (
    <section aria-label="Drill">
      <h2>Daily drill</h2>
      <DrillContent state={state} />
    </section>
  );
}

const SOURCE_LABELS: Record<DrillSource, string> = {
  mistake: 'Your mistake',
  opening: 'Opening roll',
  variation: 'Variation of your mistake',
};

function DrillContent({ state }: { state: DrillState }) {
  const { drill: session } = useServices();
  switch (state.phase) {
    case 'loading':
      return <p role="status">Loading…</p>;
    case 'failed':
      return <Failure message={state.message} onRetry={() => void session.open()} />;
    case 'question':
      return (
        <>
          <DrillHeader items={state.drill.items} index={state.index} />
          <TurnInput
            key={state.index}
            position={state.position}
            onConfirm={(play) => void session.answer(play)}
          />
        </>
      );
    case 'grading':
      return (
        <>
          <DrillHeader items={state.drill.items} index={state.index} />
          <p role="status">Checking your move…</p>
        </>
      );
    case 'answer':
      return (
        <>
          <DrillHeader items={state.drill.items} index={state.index} />
          <h3>{isMistake(state.graded.loss) ? 'Incorrect' : 'Correct'}</h3>
          <PlayComparison graded={state.graded} />
          <button
            type="button"
            className="primary sticky"
            onClick={() => {
              session.next();
            }}
          >
            Next
          </button>
        </>
      );
    case 'done':
      return (
        <p role="status">
          Drill complete: {countCorrect(state.drill)} of {state.drill.items.length} correct. Come back tomorrow for the next
          one.
        </p>
      );
  }
}

function DrillHeader({ items, index }: { items: readonly DailyDrillItem[]; index: number }) {
  const card = items[index]?.card;
  return (
    <p>
      Position {index + 1} of {items.length}{' '}
      {card && (
        <>
          <span className="tag">{SOURCE_LABELS[card.source]}</span> <span className="tag">{card.theme}</span>
        </>
      )}
    </p>
  );
}
