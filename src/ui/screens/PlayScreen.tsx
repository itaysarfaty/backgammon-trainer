import { type ReactNode, useState } from 'react';
import { countHits, type GameSession, type GameState } from '../../application/game-session';
import { MY_SIDE } from '../../application/players';
import { BAR, Board } from '../../domain/board';
import { Dice } from '../../domain/dice';
import type { Game } from '../../domain/game';
import { BoardScene } from '../board/BoardScene';
import type { Roll } from '../board/Dice';
import { TravelArrow } from '../board/MoveArrows';
import { PlayComparison } from '../board/PlayComparison';
import { TurnInput } from '../board/TurnInput';
import { Replay } from '../board/Replay';
import { Failure } from '../Failure';
import { formatResult, formatRoll, gradeName } from '../format';
import { Headline } from '../Headline';
import { ScreenTitle } from '../ScreenTitle';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';

export function PlayScreen({ onReview }: { onReview: () => void }) {
  const { game: session } = useServices();
  const state = useStore(session.state);
  return (
    <section aria-label="Play">
      {state.phase !== 'loading' && state.phase !== 'failed' && <ScreenTitle title="Game" />}
      {renderState(state, session, onReview)}
    </section>
  );
}

function renderState(state: GameState, session: GameSession, onReview: () => void): ReactNode {
  switch (state.phase) {
    case 'loading':
      return <Headline title="Loading…" />;
    case 'failed':
      return <Failure message={state.message} onRetry={() => void session.retry()} />;
    case 'no-game':
      return (
        <BoardScene
          note="You play the light checkers."
          board={Board.initial()}
          actions={<NewGameButton session={session} isPrimary />}
        >
          <TravelArrow />
        </BoardScene>
      );
    case 'my-turn':
      return (
        <WithReplay key={turnKey(state.game)} game={state.game}>
          {(replayLink) => (
            <TurnInput
              position={state.position}
              status="Your turn. Tap a checker"
              note={describeLastTurn(state.game)}
              noteAction={replayLink}
              onConfirm={(play) => void session.confirm(play)}
            />
          )}
        </WithReplay>
      );
    case 'cannot-move':
      return (
        <WithReplay key={turnKey(state.game)} game={state.game}>
          {(replayLink) => (
            <BoardScene
              status={state.game.board.count(MY_SIDE, BAR) > 0 ? 'Your captured checker can’t get in' : 'You can’t move this turn'}
              note={
                <>
                  {describeLastTurn(state.game)} {replayLink}
                </>
              }
              board={state.game.board}
              roll={rollOf(state.game)}
              actions={
                <button type="button" className="primary" onClick={() => void session.pass()}>
                  Skip turn
                </button>
              }
            />
          )}
        </WithReplay>
      );
    case 'grading':
      return <BoardScene isBrief status="Checking your move…" board={state.game.board} />;
    case 'engine-roll':
      return (
        <BoardScene
          key={turnKey(state.game)}
          status={state.canMove ? state.game.dice ? `Computer rolled ${formatRoll(state.game.dice)}` : '' : 'Computer can’t move'}
          board={state.game.board}
          roll={rollOf(state.game)}
        />
      );
    case 'engine-move': {
      const { before, after } = state.move;
      return (
        <BoardScene
          key={turnKey(state.game)}
          status={countHits(before, after) > 0 ? 'Computer captured your checker' : 'Computer moves'}
          board={after}
          roll={rollOf(state.game)}
          move={state.move}
        />
      );
    }
    case 'feedback':
      return (
        <PlayComparison
          graded={state.graded}
          verdict={gradeName(state.graded.loss)}
          tone="bad"
          next={{ name: 'Continue', onPress: () => void session.continue() }}
        />
      );
    case 'finished': {
      const result = state.game.result && formatResult(state.game.result);
      return (
        <BoardScene
          status={result?.title ?? 'Game over'}
          note={result?.detail}
          board={state.game.board}
          actions={
            <>
              <NewGameButton session={session} />
              <button type="button" className="primary" onClick={onReview}>
                Review mistakes
              </button>
            </>
          }
        />
      );
    }
  }
}

/** My turn, with a link that shows the computer's last turn again in its place. */
function WithReplay({ game, children }: { game: Game; children: (replayLink: ReactNode) => ReactNode }) {
  const [isReplaying, setIsReplaying] = useState(false);
  const turn = game.lastTurn;
  if (turn && isReplaying) {
    return (
      <Replay
        game={game}
        turn={turn}
        onClose={() => {
          setIsReplaying(false);
        }}
      />
    );
  }
  return children(
    turn && turn.steps.length > 0 && (
      <button
        type="button"
        className="in-text"
        onClick={() => {
          setIsReplaying(true);
        }}
      >
        Show its move
      </button>
    ),
  );
}

function NewGameButton({ session, isPrimary = false }: { session: GameSession; isPrimary?: boolean }) {
  return (
    <button type="button" className={isPrimary ? 'primary' : undefined} onClick={() => void session.startGame()}>
      New game
    </button>
  );
}

function rollOf(game: Game): Roll | undefined {
  return game.dice ? { dice: game.dice, isMine: game.sideToMove === MY_SIDE, isThrown: true } : undefined;
}

/** The same through a turn, so that its dice are thrown only once. */
function turnKey(game: Game): string {
  return `${game.id}:${game.turns.length}`;
}

/** Says what the computer just did. */
function describeLastTurn(game: Game): string {
  const turn = game.lastTurn;
  if (!turn) return 'You go first this time.';
  const roll = formatRoll(new Dice(...turn.dice));
  if (turn.steps.length === 0) return `Computer rolled ${roll} and couldn’t move.`;
  const hasHit = countHits(game.boardBeforeLastTurn, game.board) > 0;
  // Short enough to share a line with the link.
  return `Computer ${hasHit ? 'captured with' : 'rolled'} ${roll}.`;
}
