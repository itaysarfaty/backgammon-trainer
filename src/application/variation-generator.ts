import { config } from '../config';
import { BAR, Board, type BoardData, OFF, opposite } from '../domain/board';
import { Dice } from '../domain/dice';
import type { Lesson } from '../domain/lesson';
import { Position } from '../domain/position';
import { type RandomSource, shuffled } from '../domain/random';
import { opponentOf, SIDES } from '../domain/side';
import type { ThemeClassifier } from '../domain/theme';
import type { BackgammonEngine } from './engine';
import { findLesson } from './lesson-finder';

/** Makes new positions that resemble a given one. */
export class VariationGenerator {
  constructor(
    private readonly engine: BackgammonEngine,
    private readonly classifier: ThemeClassifier,
    private readonly random: RandomSource,
  ) {}

  /**
   * Finds a position that teaches the same, by changing the roll or shifting one
   * checker. That means the same theme and lesson, or, for a position without a
   * lesson, the same theme and a clear best play. Returns null if a few tries find none.
   */
  async generate(original: Position): Promise<Position | null> {
    const theme = this.classifier.classify(original);
    const lesson = findLesson(original, await this.engine.rankPlays(original));
    const candidates = shuffled([...otherRolls(original), ...shiftedCheckers(original)], this.random)
      .filter((candidate) => this.classifier.classify(candidate) === theme && !candidate.isForced)
      .slice(0, config.drill.variationAttempts);
    for (const candidate of candidates) {
      if (await this.teaches(candidate, lesson)) return candidate;
    }
    return null;
  }

  private async teaches(position: Position, lesson: Lesson | null): Promise<boolean> {
    const ranked = await this.engine.rankPlays(position);
    if (lesson) return findLesson(position, ranked) === lesson;
    const [best, second] = ranked;
    if (!best || !second) return false;
    return best.evaluation.equity - second.evaluation.equity >= config.drill.variationMinGap;
  }
}

function otherRolls({ board, side, dice }: Position): Position[] {
  return Dice.all()
    .filter((roll) => !roll.equals(dice))
    .map((roll) => new Position(board, side, roll));
}

/** Every position with one checker of either side moved to a neighboring point. */
function shiftedCheckers({ board, side, dice }: Position): Position[] {
  return SIDES.flatMap((mover) =>
    board
      .occupiedPoints(mover)
      .filter((from) => from !== BAR)
      .flatMap((from) => [from - 1, from + 1].map((to) => ({ from, to })))
      .filter(({ to }) => to > OFF && to < BAR)
      .flatMap(({ from, to }) => {
        if (board.count(opponentOf(mover), opposite(to)) > 0) return [];
        const counts = board.toData()[mover].map(
          (count, point) => count + Number(point === to) - Number(point === from),
        );
        const data: BoardData = { ...board.toData(), [mover]: counts };
        return [new Position(Board.fromData(data), side, dice)];
      }),
  );
}
