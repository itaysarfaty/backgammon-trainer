import { useEffect } from 'react';
import { countCorrect, type DrillState } from '../../application/drill-session';
import { isMistake } from '../../application/mistake-analyzer';
import type { DailyDrillItem, DrillCard } from '../../application/records';
import { Board } from '../../domain/board';
import { BoardScene } from '../board/BoardScene';
import { PlayComparison } from '../board/PlayComparison';
import { TurnInput } from '../board/TurnInput';
import { Failure } from '../Failure';
import { SOURCE_TEXT, THEME_TEXT } from '../format';
import { Headline } from '../Headline';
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
      {'drill' in state && (
        <DrillProgress items={state.drill.items} current={'index' in state ? state.index : null} />
      )}
      <DrillContent state={state} />
    </section>
  );
}

function DrillContent({ state }: { state: DrillState }) {
  const { drill: session } = useServices();
  switch (state.phase) {
    case 'loading':
      return <Headline title="Loading…" />;
    case 'failed':
      return <Failure message={state.message} onRetry={() => void session.open()} />;
    case 'question':
      return (
        <TurnInput
          key={state.index}
          position={state.position}
          title="Find the best move"
          note={describeCard(state.drill.items[state.index]?.card)}
          onConfirm={(play) => void session.answer(play)}
        />
      );
    case 'grading':
      return (
        <BoardScene
          isBrief
          title="Checking your move…"
          board={state.position.board}
          roll={{ dice: state.position.dice, isMine: true }}
        />
      );
    case 'answer': {
      const isWrong = isMistake(state.graded.loss);
      return (
        <PlayComparison
          key={state.index}
          graded={state.graded}
          title={isWrong ? 'Not the best move' : 'Correct'}
          tone={isWrong ? 'bad' : 'good'}
          actions={
            <button
              type="button"
              className="primary"
              onClick={() => {
                session.next();
              }}
            >
              Next
            </button>
          }
        />
      );
    }
    case 'done':
      return (
        <BoardScene
          title={`${countCorrect(state.drill)} of ${state.drill.items.length} correct`}
          note="That’s today’s drill. The ones you missed come back tomorrow."
          board={Board.initial()}
        />
      );
  }
}

function describeCard(card: DrillCard | undefined): string {
  if (!card) return '';
  const source = SOURCE_TEXT[card.source];
  return card.source === 'opening' ? source : `${source}. ${THEME_TEXT[card.theme].name}`;
}

/** One mark for each of the day's positions, colored by how it went. */
function DrillProgress({ items, current }: { items: readonly DailyDrillItem[]; current: number | null }) {
  return (
    <div className="drill-progress">
      <ol aria-hidden="true">
        {items.map(({ loss }, index) => (
          <li key={index} className={markFor(loss, index === current)} />
        ))}
      </ol>
      {current !== null && (
        <span>
          <span className="visually-hidden">Position </span>
          {current + 1} of {items.length}
        </span>
      )}
    </div>
  );
}

function markFor(loss: number | null, isCurrent: boolean): string | undefined {
  if (loss !== null) return isMistake(loss) ? 'is-wrong' : 'is-right';
  return isCurrent ? 'is-current' : undefined;
}
