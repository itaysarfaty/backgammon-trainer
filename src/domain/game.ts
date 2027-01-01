import { BAR, Board, type BoardData, OFF, type Step } from './board';
import { Dice, type DiceData } from './dice';
import { Play } from './play';
import { Position } from './position';
import { opponentOf, type Side } from './side';

export type WinKind = 'single' | 'gammon' | 'backgammon';

export interface GameResult {
  readonly winner: Side;
  readonly kind: WinKind;
}

/** A played turn. No steps means that the side had no legal move. */
export interface Turn {
  readonly side: Side;
  readonly dice: DiceData;
  readonly steps: readonly Step[];
}

export interface GameData {
  readonly id: string;
  readonly startBoard: BoardData;
  readonly firstSide: Side;
  readonly turns: readonly Turn[];
  /** The roll still to be played, if any. */
  readonly dice: DiceData | null;
}

/** An immutable game. Every action returns the next state. */
export class Game {
  private constructor(
    readonly id: string,
    private readonly startBoard: Board,
    private readonly firstSide: Side,
    readonly turns: readonly Turn[],
    readonly board: Board,
    readonly sideToMove: Side,
    readonly dice: Dice | null,
  ) {}

  /** Starts with the opening roll, whose higher die decides who moves first. */
  static start(id: string, openingDice: Record<Side, number>): Game {
    const { white, black } = openingDice;
    if (white === black) throw new Error('The opening roll must not be a double');
    const first = white > black ? 'white' : 'black';
    return Game.fromPosition(id, new Position(Board.initial(), first, new Dice(white, black)));
  }

  static fromPosition(id: string, { board, side, dice }: Position): Game {
    return new Game(id, board, side, [], board, side, dice);
  }

  static fromData(data: GameData): Game {
    const startBoard = Board.fromData(data.startBoard);
    let board = startBoard;
    let side = data.firstSide;
    for (const turn of data.turns) {
      if (turn.side !== side) throw new Error('Turns must alternate');
      board = Play.from(board, side, turn.steps).result;
      side = opponentOf(side);
    }
    const dice = data.dice && new Dice(...data.dice);
    return new Game(data.id, startBoard, data.firstSide, data.turns, board, side, dice);
  }

  toData(): GameData {
    return {
      id: this.id,
      startBoard: this.startBoard.toData(),
      firstSide: this.firstSide,
      turns: this.turns,
      dice: this.dice && this.dice.toData(),
    };
  }

  /** The decision to make, or null before the roll and after the game. */
  get position(): Position | null {
    return this.dice && !this.result ? new Position(this.board, this.sideToMove, this.dice) : null;
  }

  get lastTurn(): Turn | null {
    return this.turns.at(-1) ?? null;
  }

  /** The board that the last turn was played on. */
  get boardBeforeLastTurn(): Board {
    return Game.fromData({ ...this.toData(), turns: this.turns.slice(0, -1), dice: null }).board;
  }

  get result(): GameResult | null {
    const winner = (['white', 'black'] as const).find((side) => this.board.isFinished(side));
    return winner ? { winner, kind: winKind(this.board, opponentOf(winner)) } : null;
  }

  roll(dice: Dice): Game {
    if (this.dice) throw new Error('The dice are already rolled');
    if (this.result) throw new Error('The game is over');
    return new Game(this.id, this.startBoard, this.firstSide, this.turns, this.board, this.sideToMove, dice);
  }

  play(play: Play): Game {
    const position = this.requirePosition();
    const legal = position.legalPlays().some((candidate) => candidate.equals(play));
    if (!legal) throw new Error('Illegal play');
    return this.endTurn(position, play.steps);
  }

  pass(): Game {
    const position = this.requirePosition();
    if (position.legalPlays().length > 0) throw new Error('A side with a legal move must play');
    return this.endTurn(position, []);
  }

  private requirePosition(): Position {
    const position = this.position;
    if (!position) throw new Error('There is no roll to play');
    return position;
  }

  private endTurn({ board, side, dice }: Position, steps: readonly Step[]): Game {
    return new Game(
      this.id,
      this.startBoard,
      this.firstSide,
      [...this.turns, { side, dice: dice.toData(), steps }],
      Play.from(board, side, steps).result,
      opponentOf(side),
      null,
    );
  }
}

/** Gammon: the loser bore off nothing. Backgammon: and still has a checker in the winner's home or on the bar. */
function winKind(board: Board, loser: Side): WinKind {
  if (board.count(loser, OFF) > 0) return 'single';
  const winnersHomeStarts = BAR - 6;
  const isStranded = board.rearmost(loser) >= winnersHomeStarts;
  return isStranded ? 'backgammon' : 'gammon';
}
