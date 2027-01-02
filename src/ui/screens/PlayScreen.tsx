import { type ReactNode, useState } from 'react';
import { hintFor } from '../../application/explanation';
import { countHits, type GameSession, type GameState } from '../../application/game-session';
import { isMistake } from '../../application/mistake-analyzer';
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
import type { Action } from '../Buttons';
import { Failure } from '../Failure';
import { formatResult, formatRoll, gradeName, RIGHT_SECOND_TRY } from '../format';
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
          status="You play the light checkers"
          board={Board.initial()}
          buttons={{ main: newGame(session) }}
        >
          <TravelArrow />
        </BoardScene>
      );
    case 'my-turn':
      if (state.firstTry) {
        return (
          <TurnInput
            key={`${turnKey(state.game)}:second`}
            position={state.position}
            status="Not quite. Try again?"
            note={hintFor(state.firstTry)}
            isSecondTry
            onKeep={() => void session.keepFirstTry()}
            onConfirm={(play) => void session.confirm(play)}
          />
        );
      }
      return (
        <WithReplay key={turnKey(state.game)} game={state.game}>
          {(replayLink) => (
            <TurnInput
              position={state.position}
              status={describeLastTurn(state.game)}
              note={describeLastMove(state.game)}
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
                  {describeLastTurn(state.game)}. {replayLink}
                </>
              }
              board={state.game.board}
              roll={rollOf(state.game)}
              buttons={{ main: { name: 'Skip turn', onPress: () => void session.pass() } }}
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
          status={
            countHits(before, after) > 0
              ? 'Computer captured your checker'
              : state.game.dice
                ? `Computer rolled ${formatRoll(state.game.dice)}`
                : 'Computer moves'
          }
          board={after}
          roll={rollOf(state.game)}
          move={state.move}
        />
      );
    }
    case 'feedback': {
      const isRight = state.attempt === 'second' && !isMistake(state.graded.loss);
      return (
        <PlayComparison
          graded={state.graded}
          verdict={isRight ? RIGHT_SECOND_TRY : gradeName(state.graded.loss)}
          isInTurn
          next={{ name: 'Continue', onPress: () => void session.continue() }}
        />
      );
    }
    case 'finished': {
      const result = state.game.result && formatResult(state.game.result);
      return (
        <BoardScene
          status={result?.title ?? 'Game over'}
          note={result?.detail}
          board={state.game.board}
          buttons={{ back: newGame(session), main: { name: 'Review mistakes', onPress: onReview } }}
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

function newGame(session: GameSession): Action {
  return { name: 'New game', onPress: () => void session.startGame() };
}

function rollOf(game: Game): Roll | undefined {
  return game.dice ? { dice: game.dice, isMine: game.sideToMove === MY_SIDE, isThrown: true } : undefined;
}

/** The same through a turn, so that its dice are thrown only once. */
function turnKey(game: Game): string {
  return `${game.id}:${game.turns.length}`;
}

/** Names the computer's roll as the last one, because mine is on the board by now. In the first turn, says why I start. */
function describeLastTurn({ lastTurn, dice }: Game): string {
  if (!lastTurn) return dice ? `Your ${dice.high} beats its ${dice.low}, so you start` : '';
  const { high, low, isDouble } = new Dice(...lastTurn.dice);
  return `Computer’s last roll: ${isDouble ? `double ${high}` : `${high}, ${low}`}`;
}

/** What to know about the computer's last move, if anything. */
function describeLastMove(game: Game): string | undefined {
  if (!game.lastTurn) return undefined;
  if (game.lastTurn.steps.length === 0) return 'It couldn’t move.';
  return countHits(game.boardBeforeLastTurn, game.board) > 0 ? 'It captured you.' : undefined;
}
