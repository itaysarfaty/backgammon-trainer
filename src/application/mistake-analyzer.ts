import type { Play } from '../domain/play';
import type { Position } from '../domain/position';
import type { ThemeClassifier } from '../domain/theme';
import type { BackgammonEngine, Evaluation, RankedPlay } from './engine';
import type { GradedPlay } from './records';

/** Grades a play against the engine's best. */
export class MistakeAnalyzer {
  constructor(
    private readonly engine: BackgammonEngine,
    private readonly classifier: ThemeClassifier,
  ) {}

  /** The ranking may be passed in when it has already been worked out. */
  async grade(
    position: Position,
    play: Play,
    ranking?: Promise<readonly RankedPlay[]>,
  ): Promise<GradedPlay> {
    const ranked = await (ranking ?? this.engine.rankPlays(position));
    const best = ranked[0];
    const played = ranked.find((candidate) => candidate.play.equals(play));
    if (!best || !played) throw new Error('The engine did not rank this play');

    const isBest = played === best;
    const playedOutlook = isBest ? played.evaluation : await this.deepen(position, played);
    const bestOutlook = isBest ? best.evaluation : await this.deepen(position, best);
    // A deeper look can show that my play was the better one after all.
    const loss = Math.max(0, round(bestOutlook.equity - playedOutlook.equity));
    const reference = loss === 0 ? { play, evaluation: playedOutlook } : { play: best.play, evaluation: bestOutlook };

    return {
      position: position.toData(),
      theme: this.classifier.classify(position),
      played: { steps: play.steps, evaluation: playedOutlook },
      best: { steps: reference.play.steps, evaluation: reference.evaluation },
      loss,
    };
  }

  /**
   * The engine searches only promising plays to full depth, and equities from
   * different depths can't be compared, so the others are evaluated again.
   */
  private async deepen(position: Position, ranked: RankedPlay): Promise<Evaluation> {
    if (ranked.isFullDepth) return ranked.evaluation;
    return this.engine.evaluateResult(position, ranked.play.result);
  }
}

/** Equities come with three decimals; this removes floating point noise. */
function round(equity: number): number {
  return Math.round(equity * 1000) / 1000;
}
