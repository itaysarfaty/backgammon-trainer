import { config } from '../config';
import { THEMES, type Theme } from '../domain/theme';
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

export interface ProgressReport {
  readonly overall: MoveSummary;
  /** Themes with at least one decision, the smallest share of good ones first. */
  readonly themes: readonly ThemeProgress[];
  /**
   * The theme whose mistakes cost the most, once there are enough of them to mean something. Small losses in
   * good moves don't count, and mixed positions teach no one thing.
   */
  readonly costliest: ThemeProgress | null;
}

/** Summarizes graded plays from games. Forced moves are never graded, so they don't count. */
export function reportProgress(decisions: readonly Decision[]): ProgressReport {
  const themes = THEMES.map((theme) => ({
    theme,
    ...summarize(decisions.filter((decision) => decision.theme === theme)),
  }))
    .filter((progress) => progress.decisions > 0)
    .sort((a, b) => a.good / a.decisions - b.good / b.decisions || (b.averageLoss ?? 0) - (a.averageLoss ?? 0));
  const { minDecisionsToHighlight, minMistakesToHighlight } = config.progress;
  const costOfMistakes = (theme: Theme) =>
    decisions
      .filter((decision) => decision.theme === theme && isMistake(decision.loss))
      .reduce((sum, { loss }) => sum + loss, 0);
  const [costliest] = themes
    .filter(
      ({ theme, decisions: met, good }) =>
        theme !== 'other' && met >= minDecisionsToHighlight && met - good >= minMistakesToHighlight,
    )
    .sort((a, b) => costOfMistakes(b.theme) - costOfMistakes(a.theme));
  return {
    overall: summarize(decisions),
    themes,
    costliest: costliest ?? null,
  };
}

export function summarize(decisions: readonly Decision[]): MoveSummary {
  const total = decisions.reduce((sum, { loss }) => sum + loss, 0);
  return {
    decisions: decisions.length,
    good: decisions.filter(({ loss }) => !isMistake(loss)).length,
    averageLoss: decisions.length > 0 ? total / decisions.length : null,
  };
}
