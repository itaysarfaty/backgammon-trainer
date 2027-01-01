import type { ReactNode } from 'react';
import type { GameSession, GameState } from '../../application/game-session';
import { MY_SIDE } from '../../application/players';
import { Board } from '../../domain/board';
import { Dice } from '../../domain/dice';
import type { Game } from '../../domain/game';
import { formatPlay } from '../../domain/play';
import { BoardScene } from '../board/BoardScene';
import type { Roll } from '../board/Dice';
import { TravelArrow } from '../board/MoveArrows';
import { PlayComparison } from '../board/PlayComparison';
import { NO_TRAIL, trailOf } from '../board/trail';
import { TurnInput } from '../board/TurnInput';
import { Failure } from '../Failure';
import { formatResult, gradeName } from '../format';
import { Headline } from '../Headline';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';

export function PlayScreen({ onReview }: { onReview: () => void }) {
  const { game: session } = useServices();
  const state = useStore(session.state);
  return <section aria-label="Play">{renderState(state, session, onReview)}</section>;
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
          title="Play a game"
          note="You have the light checkers. Bring them home along the arrow."
          board={Board.initial()}
          actions={<NewGameButton session={session} isPrimary />}
        >
          <TravelArrow />
        </BoardScene>
      );
    case 'my-turn':
      return (
        <TurnInput
          key={`${state.game.id}:${state.game.turns.length}`}
          position={state.position}
          title="Your turn. Tap a checker"
          note={describeLastTurn(state.game)}
          trail={computersTrail(state.game)}
          onConfirm={(play) => void session.confirm(play)}
        />
      );
    case 'cannot-move':
      return (
        <BoardScene
          title="You can’t move this turn"
          note={describeLastTurn(state.game)}
          board={state.game.board}
          roll={rollOf(state.game)}
          trail={computersTrail(state.game)}
          actions={
            <button type="button" className="primary" onClick={() => void session.pass()}>
              Skip turn
            </button>
          }
        />
      );
    case 'grading':
      return <BoardScene title="Checking your move…" board={state.game.board} />;
    case 'engine-turn':
      return <BoardScene title="Computer’s turn…" board={state.game.board} roll={rollOf(state.game)} />;
    case 'feedback':
      return (
        <PlayComparison
          graded={state.graded}
          title={gradeName(state.graded.loss)}
          tone="bad"
          actions={
            <button type="button" className="primary" onClick={() => void session.continue()}>
              Continue game
            </button>
          }
        />
      );
    case 'finished': {
      const result = state.game.result && formatResult(state.game.result);
      return (
        <BoardScene
          title={result?.title ?? 'Game over'}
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

function NewGameButton({ session, isPrimary = false }: { session: GameSession; isPrimary?: boolean }) {
  return (
    <button type="button" className={isPrimary ? 'primary' : undefined} onClick={() => void session.startGame()}>
      New game
    </button>
  );
}

function rollOf(game: Game): Roll | undefined {
  return game.dice ? { dice: game.dice, isMine: game.sideToMove === MY_SIDE } : undefined;
}

function computersTrail({ lastTurn }: Game) {
  return lastTurn && lastTurn.side !== MY_SIDE ? trailOf(lastTurn) : NO_TRAIL;
}

/** Says what the computer just did. */
function describeLastTurn(game: Game): ReactNode {
  const turn = game.lastTurn;
  if (!turn) return 'You won the opening roll, so you go first.';
  const roll = new Dice(...turn.dice).toString();
  if (turn.steps.length === 0) return `Computer rolled ${roll} and couldn’t move.`;
  return (
    <>
      Computer rolled {roll} and played <strong>{formatPlay(game.boardBeforeLastTurn, turn.side, turn.steps)}</strong>
    </>
  );
}
