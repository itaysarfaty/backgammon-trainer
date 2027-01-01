import { type Board, OFF, type Step } from './board';
import { type LegalStep, legalSteps, without } from './legal-plays';
import { Play } from './play';
import type { Position } from './position';

/** An unfinished turn, built one checker at a time in any legal order. Immutable. */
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

  /** Where the checker can go, with one die or with several in a row. */
  destinationsFrom(from: number): number[] {
    return [...this.routesFrom(from).keys()];
  }

  /** The dice that moving the checker there uses up. */
  diceTo(from: number, to: number): readonly number[] {
    const left = this.move(from, to).remainingDice;
    return left.reduce(without, this.remainingDice);
  }

  /** Whether no further step is possible, so that the turn can be confirmed. */
  get isComplete(): boolean {
    return this.next.length === 0;
  }

  /** Moves one checker to any of its destinations. Undoing takes all of it back. */
  move(from: number, to: number): TurnBuilder {
    const end = this.routesFrom(from).get(to);
    if (!end) throw new Error(`Illegal move ${from}/${to}`);
    return new TurnBuilder(end.position, end.board, end.steps, end.remainingDice, this);
  }

  /**
   * The turn after each way to move this checker. A single die comes before several,
   * and when either die could bear the checker off, the lower one is used. That choice
   * doesn't matter: both dice then reach past the rearmost checker, so each would allow
   * the same steps afterwards. With several dice, a destination counts only if every way
   * there leads to the same board, since one of them may hit a checker that another misses.
   */
  private routesFrom(from: number): Map<number, TurnBuilder> {
    const routes = new Map<number, TurnBuilder>();
    const ambiguous = new Set<number>();
    for (const step of this.next.filter((each) => each.from === from).toSorted((a, b) => a.die - b.die)) {
      if (!routes.has(step.to)) routes.set(step.to, this.take(step));
    }
    const direct = [...routes];
    for (const [stop, turn] of direct) {
      for (const [to, end] of stop === OFF ? [] : turn.routesFrom(stop)) {
        const known = routes.get(to);
        if (!known) routes.set(to, end);
        else if (!direct.some(([point]) => point === to) && !known.board.equals(end.board)) ambiguous.add(to);
      }
    }
    for (const to of ambiguous) routes.delete(to);
    return routes;
  }

  private take({ from, to, die }: LegalStep): TurnBuilder {
    return new TurnBuilder(
      this.position,
      this.board.step(this.position.side, { from, to }),
      [...this.steps, { from, to }],
      without(this.remainingDice, die),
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
