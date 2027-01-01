import type { ReactNode } from 'react';
import { countHits, type GameSession, type GameState } from '../../application/game-session';
import { MY_SIDE } from '../../application/players';
import { BAR, Board } from '../../domain/board';
import { Dice } from '../../domain/dice';
import type { Game } from '../../domain/game';
import { BoardScene } from '../board/BoardScene';
import type { Roll } from '../board/Dice';
import { TravelArrow } from '../board/MoveArrows';
import { PlayComparison } from '../board/PlayComparison';
import { trailOf } from '../board/trail';
import { TurnInput } from '../board/TurnInput';
import { Failure } from '../Failure';
import { formatResult, formatRoll, gradeName } from '../format';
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
          note="Yours are the light checkers. Follow the arrow home, then take them off."
          board={Board.initial()}
          actions={<NewGameButton session={session} isPrimary />}
        >
          <TravelArrow />
        </BoardScene>
      );
    case 'my-turn':
      return (
        <TurnInput
          key={turnKey(state.game)}
          position={state.position}
          title="Your turn. Tap a checker"
          note={describeLastTurn(state.game)}
          trail={trailOf(state.game)}
          onConfirm={(play) => void session.confirm(play)}
        />
      );
    case 'cannot-move':
      return (
        <BoardScene
          title={state.game.board.count(MY_SIDE, BAR) > 0 ? 'Your hit checker can’t get in' : 'You can’t move this turn'}
          note={describeLastTurn(state.game)}
          board={state.game.board}
          roll={rollOf(state.game)}
          trail={trailOf(state.game)}
          actions={
            <button type="button" className="primary" onClick={() => void session.pass()}>
              Skip turn
            </button>
          }
        />
      );
    case 'grading':
      return <BoardScene isBrief title="Checking your move…" board={state.game.board} />;
    case 'engine-roll':
      return (
        <BoardScene
          key={turnKey(state.game)}
          title={state.canMove ? state.game.dice ? `Computer rolled ${formatRoll(state.game.dice)}` : '' : 'Computer can’t move'}
          board={state.game.board}
          roll={rollOf(state.game)}
        />
      );
    case 'engine-move': {
      const { before, after } = state.move;
      return (
        <BoardScene
          key={turnKey(state.game)}
          title={countHits(before, after) > 0 ? 'Computer hit your checker' : 'Computer moves'}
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
  const rolled = `Computer rolled ${formatRoll(new Dice(...turn.dice))}`;
  if (turn.steps.length === 0) return `${rolled} and couldn’t move.`;
  const hasHit = countHits(game.boardBeforeLastTurn, game.board) > 0;
  return `${rolled}${hasHit ? ' and hit you' : ''}. Its move is marked in orange.`;
}
