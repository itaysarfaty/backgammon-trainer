import { config } from '../config';
import type { Play } from '../domain/play';
import type { Position } from '../domain/position';
import type { ThemeClassifier } from '../domain/theme';
import type { BackgammonEngine, Evaluation, RankedPlay } from './engine';
import { findLesson } from './lesson-finder';
import type { GradedPlay } from './records';

/** Whether a play lost enough to be drilled. In a drill, such an answer is wrong. */
export function isMistake(loss: number): boolean {
  return loss >= config.feedback.mistakeLoss;
}

/** Grades plays against the engine's best. */
export class MistakeAnalyzer {
  private readonly rankings = new WeakMap<Position, Promise<readonly RankedPlay[]>>();

  constructor(
    private readonly engine: BackgammonEngine,
    private readonly classifier: ThemeClassifier,
  ) {}

  /** Starts the work of grading while I think. A failure shows up in grade(). */
  prepare(position: Position): void {
    this.rank(position).catch(() => undefined);
  }

  async grade(position: Position, play: Play): Promise<GradedPlay> {
    const ranked = await this.rank(position);
    const best = ranked[0];
    const mine = ranked.find((candidate) => candidate.play.equals(play));
    if (!best || !mine) throw new Error('The engine did not rank this play');

    const bestOutlook = mine === best ? best.evaluation : await this.deepen(position, best);
    const myOutlook = mine === best ? best.evaluation : await this.deepen(position, mine);
    const loss = Math.max(0, round(bestOutlook.equity - myOutlook.equity));
    const played = { steps: play.steps, evaluation: myOutlook };
    return {
      position: position.toData(),
      theme: this.classifier.classify(position),
      lesson: findLesson(position, ranked),
      played,
      // A deeper look can show that my play was the better one after all.
      best: loss === 0 ? played : { steps: best.play.steps, evaluation: bestOutlook },
      loss,
    };
  }

  private rank(position: Position): Promise<readonly RankedPlay[]> {
    const ranking = this.rankings.get(position) ?? this.engine.rankPlays(position);
    this.rankings.set(position, ranking);
    return ranking;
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
