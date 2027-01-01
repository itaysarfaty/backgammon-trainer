import type { Board, Step } from './board';
import { type LegalStep, legalSteps, without } from './legal-plays';
import { Play } from './play';
import type { Position } from './position';

/** An unfinished turn, built one step at a time in any legal order. Immutable. */
export class TurnBuilder {
  private readonly next: readonly LegalStep[];

  private constructor(
    readonly position: Position,
    readonly board: Board,
    readonly steps: readonly Step[],
    readonly remainingDice: readonly number[],
    private readonly previous: TurnBuilder | null,
  ) {
    this.next = legalSteps(board, position.side, remainingDice);
  }

  static start(position: Position): TurnBuilder {
    return new TurnBuilder(position, position.board, [], position.dice.pips, null);
  }

  /** Points with a checker that may move now. */
  get sources(): number[] {
    return [...new Set(this.next.map(({ from }) => from))];
  }

  destinationsFrom(from: number): number[] {
    return [...new Set(this.next.filter((step) => step.from === from).map(({ to }) => to))];
  }

  /** Whether no further step is possible, so that the turn can be confirmed. */
  get isComplete(): boolean {
    return this.next.length === 0;
  }

  /**
   * Moves one checker. When either die could bear it off, the lower one is
   * used. The choice doesn't matter: both dice then reach past the rearmost
   * checker, so each would allow the same steps afterwards.
   */
  move(from: number, to: number): TurnBuilder {
    const matching = this.next.filter((step) => step.from === from && step.to === to);
    const step = matching.reduce<LegalStep | undefined>(
      (lowest, candidate) => (lowest && lowest.die < candidate.die ? lowest : candidate),
      undefined,
    );
    if (!step) throw new Error(`Illegal step ${from}/${to}`);
    return new TurnBuilder(
      this.position,
      this.board.step(this.position.side, { from, to }),
      [...this.steps, { from, to }],
      without(this.remainingDice, step.die),
      this,
    );
  }

  undo(): TurnBuilder {
    return this.previous ?? this;
  }

  toPlay(): Play {
    if (!this.isComplete) throw new Error('The turn is not finished');
    return Play.from(this.position.board, this.position.side, this.steps);
  }
}
