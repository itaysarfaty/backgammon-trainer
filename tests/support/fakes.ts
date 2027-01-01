import type { Clock } from '../../src/application/clock';
import type { BackgammonEngine, Evaluation, RankedPlay } from '../../src/application/engine';
import type { Board } from '../../src/domain/board';
import type { Play } from '../../src/domain/play';
import type { Position } from '../../src/domain/position';
import { opponentOf } from '../../src/domain/side';

export function outlook(equity: number, changes: Partial<Evaluation> = {}): Evaluation {
  return {
    equity,
    win: Math.min(1, Math.max(0, (equity + 1) / 2)),
    winGammon: 0,
    winBackgammon: 0,
    loseGammon: 0,
    loseBackgammon: 0,
    ...changes,
  };
}

/** Ranks plays by a made-up equity: the lead in the race, in hundredths. */
export class FakeEngine implements BackgammonEngine {
  rankings = 0;
  failNext = false;

  load(): Promise<void> {
    return Promise.resolve();
  }

  rankPlays(position: Position): Promise<readonly RankedPlay[]> {
    this.rankings++;
    if (this.failNext) {
      this.failNext = false;
      return Promise.reject(new Error('The engine stopped'));
    }
    const ranked = position
      .legalPlays()
      .map((play) => ({ play, evaluation: this.evaluate(position, play.result), isFullDepth: true }))
      .sort((a, b) => b.evaluation.equity - a.evaluation.equity);
    return Promise.resolve(ranked);
  }

  evaluateResult(position: Position, result: Board): Promise<Evaluation> {
    return Promise.resolve(this.evaluate(position, result));
  }

  private evaluate({ side }: Position, result: Board): Evaluation {
    const blots = result.occupiedPoints(side).filter((point) => result.count(side, point) === 1).length;
    const lead = result.pipCount(opponentOf(side)) - result.pipCount(side);
    return outlook(Math.max(-1, Math.min(1, lead / 200 - blots / 20)));
  }
}

/** An engine with a fixed ranking, for testing how plays are graded. */
export class ScriptedEngine implements BackgammonEngine {
  readonly deepened: Board[] = [];

  constructor(
    private readonly ranking: readonly RankedPlay[],
    private readonly deep: (result: Board) => Evaluation = () => outlook(0),
  ) {}

  load(): Promise<void> {
    return Promise.resolve();
  }

  rankPlays(): Promise<readonly RankedPlay[]> {
    return Promise.resolve(this.ranking);
  }

  evaluateResult(_position: Position, result: Board): Promise<Evaluation> {
    this.deepened.push(result);
    return Promise.resolve(this.deep(result));
  }
}

export function ranked(play: Play, equity: number, isFullDepth = true): RankedPlay {
  return { play, evaluation: outlook(equity), isFullDepth };
}

export class FakeClock implements Clock {
  constructor(public day = 20_000) {}

  now(): number {
    return this.day * 86_400_000;
  }

  today(): number {
    return this.day;
  }
}
