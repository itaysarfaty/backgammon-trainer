import { useEffect, useState } from 'react';
import { type DrillSession, type DrillState, isFixed, isMissed, summarizeDrill } from '../../application/drill-session';
import { isMistake } from '../../application/mistake-analyzer';
import type { DailyDrill, DailyDrillItem } from '../../application/records';
import { describeSituation } from '../../application/situation';
import { BoardScene } from '../board/BoardScene';
import { PlayComparison } from '../board/PlayComparison';
import { TurnInput } from '../board/TurnInput';
import { Buttons } from '../Buttons';
import { Failure } from '../Failure';
import { RIGHT_SECOND_TRY } from '../format';
import { Headline } from '../Headline';
import { ScreenTitle } from '../ScreenTitle';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';

export function DrillScreen() {
  const { drill, replayDrill } = useServices();
  /** A replay lasts until I leave this screen, which then shows the real drill again. */
  const [replay, setReplay] = useState<DrillSession | null>(null);
  const startReplay = replayDrill && (() => void replayDrill().then(setReplay));
  return <Drill session={replay ?? drill} {...(startReplay && { onReplay: startReplay })} />;
}

interface DrillProps {
  readonly session: DrillSession;
  /** Only on the development servers. */
  readonly onReplay?: () => void;
}

function Drill({ session, onReplay }: DrillProps) {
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
      {'index' in state && (
        <ScreenTitle title="Daily drill">
          <DrillProgress drill={state.drill} current={state.index} />
        </ScreenTitle>
      )}
      <DrillContent state={state} session={session} {...(onReplay && { onReplay })} />
    </section>
  );
}

function DrillContent({ state, session, onReplay }: DrillProps & { readonly state: DrillState }) {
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
      return (
        <>
          <Done drill={state.drill} />
          {onReplay && (
            <div className="actions">
              <Buttons main={{ name: 'Replay this drill', onPress: onReplay }} />
            </div>
          )}
        </>
      );
  }
}

/** Shows for the rest of the day, also when I come back to it. */
function Done({ drill }: { drill: DailyDrill }) {
  const { items } = drill;
  return (
    <div className="drill-done">
      <ol aria-hidden="true">
        {items.map((item, index) => (
          <li key={index} className={markFor(item, false)} />
        ))}
      </ol>
      <Headline
        title="Done for today"
        note={
          <>
            You got {summarizeDrill(drill).correct} of {items.length} right.
            <br />
            Come back tomorrow for a new drill.
          </>
        }
      />
    </div>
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

/** One mark for each of the day's positions, colored by how it went. */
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
