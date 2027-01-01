import { useEffect } from 'react';
import { type DrillState, isFixed, isMissed, summarizeDrill } from '../../application/drill-session';
import { reportHabits } from '../../application/habits';
import { isMistake } from '../../application/mistake-analyzer';
import type { DailyDrill, DailyDrillItem } from '../../application/records';
import { Board } from '../../domain/board';
import { BoardScene } from '../board/BoardScene';
import { PlayComparison } from '../board/PlayComparison';
import { TurnInput } from '../board/TurnInput';
import { Failure } from '../Failure';
import { SOURCE_TEXT, THEME_TEXT } from '../format';
import { HabitNote } from '../HabitNote';
import { Headline } from '../Headline';
import { useLoaded } from '../hooks/use-loaded';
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
        <DrillProgress
          drill={state.drill}
          current={'index' in state ? state.index : null}
          isRepeat={'attempt' in state && state.attempt === 'repeat'}
        />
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
          key={`${state.attempt}:${state.index}`}
          position={state.position}
          title={QUESTION_TEXT[state.attempt]}
          isTitleVital={state.attempt !== 'first'}
          note={state.hint ?? describeItem(state.drill.items[state.index])}
          keepsOpen={state.attempt === 'second'}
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
          key={`${state.attempt}:${state.index}`}
          graded={state.graded}
          title={isWrong ? 'Not the best move' : CORRECT_TEXT[state.attempt]}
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
      return <Done drill={state.drill} />;
  }
}

function Done({ drill }: { drill: DailyDrill }) {
  const { storage } = useServices();
  const habits = useLoaded(async () => reportHabits(await storage.listDecisions()));
  return (
    <BoardScene
      title={`${summarizeDrill(drill).correct} of ${drill.items.length} correct`}
      note={describeDay(drill)}
      board={Board.initial()}
      actions={habits.status === 'loaded' && <HabitNote report={habits.value} />}
    />
  );
}

const QUESTION_TEXT = {
  first: 'Find the best move',
  second: 'Not quite. Try again',
  repeat: 'You missed this one. Once more',
} as const;

const CORRECT_TEXT = {
  first: 'Correct',
  second: 'Right on the second try',
  repeat: 'Correct this time',
} as const;

function describeDay(drill: DailyDrill): string {
  const { missed, fixed } = summarizeDrill(drill);
  if (missed === 0) return 'That’s today’s drill, without a miss.';
  const ones = missed === 1 ? 'The one you missed comes back tomorrow.' : 'The ones you missed come back tomorrow.';
  if (fixed === 0) return `That’s today’s drill. ${ones}`;
  return missed === 1
    ? 'You got the one you missed right at the end. It comes back tomorrow.'
    : `You got ${fixed} of the ${missed} you missed right at the end. They all come back tomorrow.`;
}

function describeItem(item: DailyDrillItem | undefined): string {
  if (!item) return '';
  const { card, variant } = item;
  const source = SOURCE_TEXT[variant ? 'variation' : card.source];
  return card.source === 'opening' ? source : `${source}. ${THEME_TEXT[card.theme].name}`;
}

/** One mark for each of the day's positions, colored by how it went. */
function DrillProgress({ drill, current, isRepeat }: { drill: DailyDrill; current: number | null; isRepeat: boolean }) {
  const { items } = drill;
  return (
    <div className="drill-progress">
      <ol aria-hidden="true">
        {items.map((item, index) => (
          <li key={index} className={markFor(item, index === current)} />
        ))}
      </ol>
      {current !== null && (
        <span>
          {isRepeat ? (
            'Once more'
          ) : (
            <>
              <span className="visually-hidden">Position </span>
              {current + 1} of {items.length}
            </>
          )}
        </span>
      )}
    </div>
  );
}

function markFor(item: DailyDrillItem, isCurrent: boolean): string | undefined {
  if (isFixed(item)) return 'is-fixed';
  if (isMissed(item)) return isCurrent ? 'is-wrong is-current' : 'is-wrong';
  if (item.loss !== null) return 'is-right';
  return isCurrent ? 'is-current' : undefined;
}
