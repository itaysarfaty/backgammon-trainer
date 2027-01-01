import { BAR, type Board, HOME_TOP, OFF, opposite } from './board';
import type { Play } from './play';
import type { Position } from './position';
import { opponentOf, type Side } from './side';

/** What a position teaches: the thing that its good moves have in common and the others lack. */
export const LESSONS = [
  'hit',
  'hold fire',
  'pair up',
  'stay safe',
  'be bold',
  'run',
  'wait',
  'take off',
  'come home',
] as const;

export type Lesson = (typeof LESSONS)[number];

type Trait = (play: Play) => boolean;

/** One point outside the home board, where a pair blocks just as well. */
const PAIR_ZONE_TOP = HOME_TOP + 1;

/** Whether a play does what the lesson says. */
export function followsLesson(lesson: Lesson, position: Position, play: Play): boolean {
  return traitsOf(position)[lesson](play);
}

/** What each lesson asks of a play, as something that can be seen on the board. */
function traitsOf({ board, side }: Position): Record<Lesson, Trait> {
  const opponent = opponentOf(side);
  const inContact = board.hasContact();
  const hits: Trait = ({ result }) => result.count(opponent, BAR) > board.count(opponent, BAR);
  const isSafe: Trait = ({ result }) => lonelyCheckers(result, side) === 0;
  const runs: Trait = ({ result }) => farBack(result, side) < farBack(board, side);
  /** Some lessons mean nothing before or after the sides have passed each other. */
  const during = (phase: boolean, trait: Trait): Trait => (phase ? trait : () => false);
  return {
    hit: hits,
    'hold fire': during(inContact, (play) => !hits(play)),
    'pair up': during(inContact, ({ result }) => pairs(result, side) > pairs(board, side)),
    'stay safe': during(inContact, isSafe),
    'be bold': during(inContact, (play) => !isSafe(play)),
    run: during(inContact, runs),
    wait: during(inContact, (play) => !runs(play)),
    'take off': ({ result }) => result.count(side, OFF) > board.count(side, OFF),
    'come home': during(!inContact, ({ result }) => outside(result, side) < outside(board, side)),
  };
}

function pairs(board: Board, side: Side): number {
  return board.occupiedPoints(side).filter((point) => point <= PAIR_ZONE_TOP && board.holds(side, point)).length;
}

/** Single checkers that the other side still has to pass, and so could hit. */
function lonelyCheckers(board: Board, side: Side): number {
  const firstBehind = opposite(board.rearmost(opponentOf(side)));
  return board
    .occupiedPoints(side)
    .filter((point) => point !== BAR && point > firstBehind && board.count(side, point) === 1).length;
}

function farBack(board: Board, side: Side): number {
  return checkersFrom(board, side, opposite(HOME_TOP));
}

function outside(board: Board, side: Side): number {
  return checkersFrom(board, side, HOME_TOP + 1);
}

function checkersFrom(board: Board, side: Side, lowest: number): number {
  return board
    .occupiedPoints(side)
    .filter((point) => point >= lowest)
    .reduce((total, point) => total + board.count(side, point), 0);
}
