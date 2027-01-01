import { config } from '../config';
import { BAR, Board, type BoardData, OFF } from '../domain/board';
import { Dice } from '../domain/dice';
import { Position } from '../domain/position';
import { type RandomSource, shuffled } from '../domain/random';
import type { ThemeClassifier } from '../domain/theme';
import type { BackgammonEngine } from './engine';

/** Makes new positions that resemble a given one. */
export class VariationGenerator {
  constructor(
    private readonly engine: BackgammonEngine,
    private readonly classifier: ThemeClassifier,
    private readonly random: RandomSource,
  ) {}

  /**
   * Finds a position of the same theme with a clear best play, by changing the
   * roll or shifting one checker. Returns null if a few tries find none.
   */
  async generate(original: Position): Promise<Position | null> {
    const theme = this.classifier.classify(original);
    const candidates = shuffled([...otherRolls(original), ...shiftedCheckers(original)], this.random)
      .filter((candidate) => this.classifier.classify(candidate) === theme && !candidate.isForced)
      .slice(0, config.drill.variationAttempts);
    for (const candidate of candidates) {
      if (await this.hasClearBestPlay(candidate)) return candidate;
    }
    return null;
  }

  private async hasClearBestPlay(position: Position): Promise<boolean> {
    const [best, second] = await this.engine.rankPlays(position);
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
  return (['white', 'black'] as const).flatMap((mover) =>
    board
      .occupiedPoints(mover)
      .filter((from) => from !== BAR)
      .flatMap((from) => [from - 1, from + 1].map((to) => ({ from, to })))
      .filter(({ to }) => to > OFF && to < BAR)
      .flatMap(({ from, to }) => {
        const other = mover === 'white' ? 'black' : 'white';
        if (board.count(other, BAR - to) > 0) return [];
        const counts = board.toData()[mover].map(
          (count, point) => count + Number(point === to) - Number(point === from),
        );
        const data: BoardData = { ...board.toData(), [mover]: counts };
        return [new Position(Board.fromData(data), side, dice)];
      }),
  );
}
