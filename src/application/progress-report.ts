import { config } from '../config';
import { Position } from '../domain/position';
import { hasLeadingRole, THEMES, type Theme } from '../domain/theme';
import { isMistake } from './mistake-analyzer';
import type { Decision } from './records';

export interface MoveSummary {
  readonly decisions: number;
  /** Decisions that weren't mistakes. */
  readonly good: number;
}

/** A theme from my side. Attacking and being attacked ask for different things. */
export interface Situation {
  /** Mixed positions teach no one thing. */
  readonly theme: Exclude<Theme, 'other'>;
  /** Whether it is me who attacks, builds the wall or waits. */
  readonly isLeading: boolean;
}

export interface SituationProgress extends Situation, MoveSummary {}

export interface ProgressReport {
  readonly overall: MoveSummary;
  /**
   * The situation whose mistakes cost the most, once there are enough of them to mean something. Small losses in
   * good moves don't count.
   */
  readonly costliest: SituationProgress | null;
}

/** Summarizes graded plays from games. Forced moves are never graded, so they don't count. */
export function reportProgress(decisions: readonly Decision[]): ProgressReport {
  return { overall: summarize(decisions), costliest: findCostliest(decisions) };
}

export function isIn({ theme, position }: Decision, situation: Situation): boolean {
  return isSituation(theme, Position.fromData(position), situation);
}

/** Whether a position of this theme is of that kind, seen from the side to move. */
export function isSituation(theme: Theme, position: Position, situation: Situation): boolean {
  return theme === situation.theme && hasLeadingRole(theme, position) === situation.isLeading;
}

function findCostliest(decisions: readonly Decision[]): SituationProgress | null {
  const { minDecisionsToHighlight, minMistakesToHighlight } = config.progress;
  const [costliest] = THEMES.filter((theme) => theme !== 'other')
    .flatMap((theme) => {
      const met = decisions.filter((decision) => decision.theme === theme);
      if (met.length < minDecisionsToHighlight) return [];
      return [true, false].map((isLeading) => ({
        theme,
        isLeading,
        mine: met.filter((decision) => isIn(decision, { theme, isLeading })),
      }));
    })
    .map(({ mine, ...situation }) => {
      const cost = mine.reduce((sum, { loss }) => sum + (isMistake(loss) ? loss : 0), 0);
      return { cost, progress: { ...situation, ...summarize(mine) } };
    })
    .filter(({ progress }) => progress.decisions - progress.good >= minMistakesToHighlight)
    .sort((a, b) => b.cost - a.cost);
  return costliest?.progress ?? null;
}

export function summarize(decisions: readonly Decision[]): MoveSummary {
  return {
    decisions: decisions.length,
    good: decisions.filter(({ loss }) => !isMistake(loss)).length,
  };
}
