import { Board, type BoardData } from './board';
import { Dice, type DiceData } from './dice';
import { legalPlays } from './legal-plays';
import type { Play } from './play';
import type { Side } from './side';

export interface PositionData {
  readonly board: BoardData;
  readonly side: Side;
  readonly dice: DiceData;
}

/** A decision to make: a board, the side to move, and its roll. */
export class Position {
  private plays: readonly Play[] | undefined;

  constructor(
    readonly board: Board,
    readonly side: Side,
    readonly dice: Dice,
  ) {}

  static fromData(data: PositionData): Position {
    return new Position(Board.fromData(data.board), data.side, new Dice(...data.dice));
  }

  /** The decision with this key, for the given side. */
  static fromKey(key: string, side: Side): Position {
    const [mine = '', theirs = '', dice = ''] = key.split(':');
    const [high = 0, low = 0] = dice.split('-').map(Number);
    return new Position(Board.fromKey(mine, theirs, side), side, new Dice(high, low));
  }

  toData(): PositionData {
    return { board: this.board.toData(), side: this.side, dice: this.dice.toData() };
  }

  /** Every legal play, one for each distinct final board. */
  legalPlays(): readonly Play[] {
    this.plays ??= legalPlays(this.board, this.side, this.dice);
    return this.plays;
  }

  /** Whether there is nothing to decide: at most one legal final board. */
  get isForced(): boolean {
    return this.legalPlays().length <= 1;
  }

  /** The same for equal decisions, whichever side faces them. */
  get key(): string {
    return `${this.board.key(this.side)}:${this.dice.toString()}`;
  }
}
