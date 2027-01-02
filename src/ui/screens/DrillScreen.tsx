import { type ReactNode, useEffect, useState } from 'react';
import { type DrillSession, type DrillState, isFixed, isMissed, summarizeDrill } from '../../application/drill-session';
import { isMistake } from '../../application/mistake-analyzer';
import type { DailyDrill, DailyDrillItem } from '../../application/records';
import { BoardScene } from '../board/BoardScene';
import { PlayComparison } from '../board/PlayComparison';
import { TurnInput } from '../board/TurnInput';
import { Failure } from '../Failure';
import { SOURCE_TEXT, THEME_NAME } from '../format';
import { Headline } from '../Headline';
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
        <DrillProgress
          drill={state.drill}
          current={state.index}
          isRepeat={state.attempt === 'repeat'}
        />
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
          title={isWrong ? 'Not the best move' : CORRECT_TEXT[state.attempt]}
          tone={isWrong ? 'bad' : 'good'}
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
        <Done drill={state.drill}>
          {onReplay && (
            <button type="button" onClick={onReplay}>
              Replay this drill
            </button>
          )}
        </Done>
      );
  }
}

/** Shows for the rest of the day, also when I come back to it. */
function Done({ drill, children }: { drill: DailyDrill; children?: ReactNode }) {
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
      {children}
    </div>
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

function describeItem(item: DailyDrillItem | undefined): string {
  if (!item) return '';
  const { card, variant } = item;
  const source = SOURCE_TEXT[variant ? 'variation' : card.source];
  return card.source === 'opening' ? source : `${source}. ${THEME_NAME[card.theme]}`;
}

/** One mark for each of the day's positions, colored by how it went. */
function DrillProgress({ drill, current, isRepeat }: { drill: DailyDrill; current: number; isRepeat: boolean }) {
  const { items } = drill;
  return (
    <div className="drill-progress">
      <ol aria-hidden="true">
        {items.map((item, index) => (
          <li key={index} className={markFor(item, index === current)} />
        ))}
      </ol>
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
    </div>
  );
}

function markFor(item: DailyDrillItem, isCurrent: boolean): string | undefined {
  if (isFixed(item)) return 'is-fixed';
  if (isMissed(item)) return isCurrent ? 'is-wrong is-current' : 'is-wrong';
  if (item.loss !== null) return 'is-right';
  return isCurrent ? 'is-current' : undefined;
}
