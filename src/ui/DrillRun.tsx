import { type ReactNode, useEffect } from 'react';
import { type DrillSession, type DrillState, isFixed, isMissed } from '../application/drill-session';
import { isMistake } from '../application/mistake-analyzer';
import type { DailyDrill, DailyDrillItem } from '../application/records';
import { describeSituation } from '../application/situation';
import { BoardScene } from './board/BoardScene';
import { PlayComparison } from './board/PlayComparison';
import { TurnInput } from './board/TurnInput';
import { Buttons, type ButtonsProps } from './Buttons';
import { Failure } from './Failure';
import { RIGHT_SECOND_TRY } from './format';
import { Headline } from './Headline';
import { ScreenTitle } from './ScreenTitle';
import { useStore } from './hooks/use-store';

interface DrillRunProps {
  readonly session: DrillSession;
  readonly title: string;
  /** Ends it before it's done. */
  readonly onStop?: () => void;
  readonly done: (drill: DailyDrill) => ReactNode;
}

/** One position after another, in the daily drill and in a round of practice. */
export function DrillRun({ session, title, onStop, done }: DrillRunProps) {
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
    <>
      {'index' in state && (
        <ScreenTitle title={title} onStop={onStop}>
          <DrillProgress drill={state.drill} current={state.index} />
        </ScreenTitle>
      )}
      <DrillContent state={state} session={session} done={done} />
    </>
  );
}

function DrillContent({ state, session, done }: Pick<DrillRunProps, 'session' | 'done'> & { readonly state: DrillState }) {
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
          {...questionWords(state)}
          isSecondTry={state.attempt === 'second'}
          onConfirm={(play) => void session.answer(play)}
        />
      );
    case 'grading':
      return (
        <BoardScene
          isBrief
          status="Checking your move…"
          board={state.play.result}
          roll={{ dice: state.position.dice, isMine: true }}
        />
      );
    case 'answer': {
      const isWrong = isMistake(state.graded.loss);
      return (
        <PlayComparison
          key={`${state.attempt}:${state.index}`}
          graded={state.graded}
          verdict={isWrong ? 'Not the best move' : CORRECT_TEXT[state.attempt]}
          isInTurn
          next={{
            name: 'Next',
            onPress: () => {
              session.next();
            },
          }}
        />
      );
    }
    case 'done':
      return done(state.drill);
  }
}

interface DrillDoneProps {
  readonly drill: DailyDrill;
  readonly title: string;
  readonly note: ReactNode;
  readonly buttons?: ButtonsProps;
}

/** How it went, with a mark for each position. */
export function DrillDone({ drill: { items }, title, note, buttons }: DrillDoneProps) {
  return (
    <>
      <div className="drill-done">
        <ol aria-hidden="true">
          {items.map((item, index) => (
            <li key={index} className={markFor(item, false)} />
          ))}
        </ol>
        <Headline title={title} note={note} />
      </div>
      {buttons && (
        <div className="actions">
          <Buttons {...buttons} />
        </div>
      )}
    </>
  );
}

/** What I'm looking at. The task is the same each time, so only the first position names it. */
function questionWords({ attempt, index, position, hint }: Extract<DrillState, { phase: 'question' }>) {
  if (attempt === 'second') return { status: 'Not quite. Try again', note: hint };
  const situation = attempt === 'repeat' ? 'You missed this one. Once more' : describeSituation(position);
  return index === 0 && attempt === 'first'
    ? { status: situation, note: 'What’s your best move?' }
    : { status: situation };
}

const CORRECT_TEXT = {
  first: 'Correct',
  second: RIGHT_SECOND_TRY,
  repeat: 'Correct this time',
} as const;

/** One mark for each position, colored by how it went. */
function DrillProgress({ drill: { items }, current }: { drill: DailyDrill; current: number }) {
  return (
    <>
      <ol className="drill-progress" aria-hidden="true">
        {items.map((item, index) => (
          <li key={index} className={markFor(item, index === current)} />
        ))}
      </ol>
      <span>
        <span className="visually-hidden">Position </span>
        {current + 1} of {items.length}
      </span>
    </>
  );
}

function markFor(item: DailyDrillItem, isCurrent: boolean): string | undefined {
  if (isFixed(item)) return 'is-fixed';
  if (isMissed(item)) return isCurrent ? 'is-wrong is-current' : 'is-wrong';
  if (item.loss !== null) return 'is-right';
  return isCurrent ? 'is-current' : undefined;
}
