import { config } from '../config';
import { Position } from '../domain/position';
import { hasLeadingRole, THEMES, type Theme } from '../domain/theme';
import { isMistake } from './mistake-analyzer';
import type { Decision } from './records';

export interface MoveSummary {
  readonly decisions: number;
  /** Decisions that weren't mistakes. */
  readonly good: number;
  /** Average equity lost per decision, or null without decisions. */
  readonly averageLoss: number | null;
}

export interface ThemeProgress extends MoveSummary {
  readonly theme: Theme;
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
  /** Themes with at least one decision, the smallest share of good ones first. */
  readonly themes: readonly ThemeProgress[];
  /**
   * The situation whose mistakes cost the most, once there are enough of them to mean something. Small losses in
   * good moves don't count.
   */
  readonly costliest: SituationProgress | null;
}

/** Summarizes graded plays from games. Forced moves are never graded, so they don't count. */
export function reportProgress(decisions: readonly Decision[]): ProgressReport {
  const themes = THEMES.map((theme) => ({
    theme,
    ...summarize(decisions.filter((decision) => decision.theme === theme)),
  }))
    .filter((progress) => progress.decisions > 0)
    .sort((a, b) => a.good / a.decisions - b.good / b.decisions || (b.averageLoss ?? 0) - (a.averageLoss ?? 0));
  return { overall: summarize(decisions), themes, costliest: findCostliest(decisions) };
}

function findCostliest(decisions: readonly Decision[]): SituationProgress | null {
  const { minDecisionsToHighlight, minMistakesToHighlight } = config.progress;
  const [costliest] = THEMES.filter((theme) => theme !== 'other')
    .flatMap((theme) => {
      const met = decisions.filter((decision) => decision.theme === theme);
      if (met.length < minDecisionsToHighlight) return [];
      const isLeadingIn = ({ position }: Decision) => hasLeadingRole(theme, Position.fromData(position));
      return [true, false].map((isLeading) => ({
        theme,
        isLeading,
        mine: met.filter((decision) => isLeadingIn(decision) === isLeading),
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
  const total = decisions.reduce((sum, { loss }) => sum + loss, 0);
  return {
    decisions: decisions.length,
    good: decisions.filter(({ loss }) => !isMistake(loss)).length,
    averageLoss: decisions.length > 0 ? total / decisions.length : null,
  };
}
