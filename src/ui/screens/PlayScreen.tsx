import type { ReactNode } from 'react';
import type { GameState } from '../../application/game-session';
import { MY_SIDE } from '../../application/players';
import { Board, OFF, opposite } from '../../domain/board';
import { Dice } from '../../domain/dice';
import type { Game, Turn } from '../../domain/game';
import { formatPlay } from '../../domain/play';
import { BoardView } from '../board/BoardView';
import { DiceView } from '../board/DiceView';
import { PlayComparison } from '../board/PlayComparison';
import { ScoreLine } from '../board/ScoreLine';
import { TurnInput } from '../board/TurnInput';
import { Failure } from '../Failure';
import { formatResult } from '../format';
import { useStore } from '../hooks/use-store';
import { useServices } from '../services';

export function PlayScreen({ onReview }: { onReview: () => void }) {
  const { game: session } = useServices();
  const state = useStore(session.state);
  return <section aria-label="Play">{renderState(state, session, onReview)}</section>;
}

type Session = ReturnType<typeof useServices>['game'];

function renderState(state: GameState, session: Session, onReview: () => void): ReactNode {
  switch (state.phase) {
    case 'loading':
      return <p role="status">Loading…</p>;
    case 'failed':
      return <Failure message={state.message} onRetry={() => void session.retry()} />;
    case 'no-game':
      return (
        <StillBoard board={Board.initial()}>
          <p>You move the light checkers from the top right around to the bottom right.</p>
          <NewGameButton session={session} />
        </StillBoard>
      );
    case 'my-turn':
      return (
        <>
          <LastTurn game={state.game} />
          <TurnInput
            key={`${state.game.id}:${state.game.turns.length}`}
            position={state.position}
            marked={engineLandings(state.game.lastTurn)}
            onConfirm={(play) => void session.confirm(play)}
          />
        </>
      );
    case 'cannot-move':
      return (
        <>
          <LastTurn game={state.game} />
          <StillBoard board={state.game.board} marked={engineLandings(state.game.lastTurn)}>
            <p role="status">
              {state.game.dice && <DiceView dice={state.game.dice} />} You have no legal move.
            </p>
            <button type="button" className="primary" onClick={() => void session.pass()}>
              Skip turn
            </button>
          </StillBoard>
        </>
      );
    case 'grading':
      return (
        <StillBoard board={state.game.board}>
          <p role="status">Checking your move…</p>
        </StillBoard>
      );
    case 'engine-turn':
      return (
        <StillBoard board={state.game.board}>
          <p role="status">
            {state.game.dice && <DiceView dice={state.game.dice} />} The engine is thinking…
          </p>
        </StillBoard>
      );
    case 'feedback':
      return (
        <>
          <h2>A costly move</h2>
          <PlayComparison graded={state.graded} />
          <button type="button" className="primary sticky" onClick={() => void session.continue()}>
            Continue game
          </button>
        </>
      );
    case 'finished':
      return (
        <StillBoard board={state.game.board}>
          <h2>{state.game.result && formatResult(state.game.result)}</h2>
          <div className="button-row">
            <button type="button" onClick={onReview}>
              Review mistakes
            </button>
            <NewGameButton session={session} />
          </div>
        </StillBoard>
      );
  }
}

function NewGameButton({ session }: { session: Session }) {
  return (
    <button type="button" className="primary" onClick={() => void session.startGame()}>
      New game
    </button>
  );
}

interface StillBoardProps {
  readonly board: Board;
  readonly marked?: readonly number[];
  readonly children: ReactNode;
}

function StillBoard({ board, marked = [], children }: StillBoardProps) {
  return (
    <>
      <ScoreLine board={board} />
      <BoardView board={board} label="Board" marked={marked} />
      {children}
    </>
  );
}

/** Says what the engine just did. */
function LastTurn({ game }: { game: Game }) {
  const turn = game.lastTurn;
  if (!turn) return <p className="last-turn">You won the opening roll.</p>;
  const action =
    turn.steps.length > 0 ? formatPlay(game.boardBeforeLastTurn, turn.side, turn.steps) : 'no legal move';
  return (
    <p className="last-turn">
      Engine rolled {new Dice(...turn.dice).toString()}: <strong>{action}</strong>
    </p>
  );
}

/** Where the engine's checkers landed, in my point numbers. */
function engineLandings(turn: Turn | null): number[] {
  if (!turn || turn.side === MY_SIDE) return [];
  return turn.steps.filter(({ to }) => to !== OFF).map(({ to }) => opposite(to));
}
