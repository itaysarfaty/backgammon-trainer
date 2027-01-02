import { useEffect, useMemo, useState } from 'react';
import { countHits, movesByChecker, showTimeOf } from '../../application/game-session';
import { config } from '../../config';
import { Dice } from '../../domain/dice';
import type { Game, Turn } from '../../domain/game';
import { formatRoll } from '../format';
import { BoardScene } from './BoardScene';
import { trailOf } from './trail';

interface ReplayProps {
  readonly game: Game;
  /** The game's last turn, played by the computer. */
  readonly turn: Turn;
  readonly onClose: () => void;
}

/** Shows the computer's last turn again as it was played, and then leaves it marked until I go back. */
export function Replay({ game, turn, onClose }: ReplayProps) {
  const start = game.boardBeforeLastTurn;
  const moves = useMemo(() => movesByChecker(game.boardBeforeLastTurn, turn.side, turn.steps), [game, turn]);
  /** How many moves have started. Zero shows only the roll. */
  const [started, setStarted] = useState(0);
  const move = moves[started - 1];
  const isOver = started > moves.length;

  useEffect(() => {
    if (isOver) return;
    const timer = setTimeout(
      () => {
        setStarted(started + 1);
      },
      move ? showTimeOf(move) : config.play.showRollMs,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [started, move, isOver]);

  const dice = new Dice(...turn.dice);
  const status = () => {
    if (isOver) return 'That was its move';
    if (!move) return `Computer rolled ${formatRoll(dice)}`;
    return countHits(move.before, move.after) > 0 ? 'Computer captured your checker' : 'Computer moves';
  };
  return (
    <BoardScene
      status={status()}
      note={isOver ? 'Gold shows where its checkers went.' : 'Showing its last turn again.'}
      board={isOver ? game.board : (move?.after ?? start)}
      roll={{ dice, isMine: false, isThrown: true }}
      {...(move && { move })}
      {...(isOver && { trail: trailOf(game) })}
      actions={
        <button type="button" className="primary" onClick={onClose}>
          Back to my turn
        </button>
      }
    />
  );
}
