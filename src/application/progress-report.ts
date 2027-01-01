import { config } from '../config';
import { THEMES, type Theme } from '../domain/theme';
import type { Decision } from './records';

export interface LossAverage {
  readonly decisions: number;
  /** Average equity lost per decision, or null without decisions. */
  readonly averageLoss: number | null;
}

export interface ThemeProgress extends LossAverage {
  readonly theme: Theme;
}

export interface ProgressReport {
  readonly overall: LossAverage;
  /** Themes with at least one decision, costliest first. */
  readonly themes: readonly ThemeProgress[];
  /** The costliest theme with enough decisions to mean something. */
  readonly costliest: Theme | null;
}

/** Summarizes graded plays from games. Forced moves are never graded, so they don't count. */
export function reportProgress(decisions: readonly Decision[]): ProgressReport {
  const themes = THEMES.map((theme) => ({
    theme,
    ...averageLoss(decisions.filter((decision) => decision.theme === theme)),
  }))
    .filter((progress) => progress.decisions > 0)
    .sort((a, b) => (b.averageLoss ?? 0) - (a.averageLoss ?? 0));
  const costliest = themes.find((progress) => progress.decisions >= config.progress.minDecisionsToHighlight);
  return {
    overall: averageLoss(decisions),
    themes,
    costliest: costliest?.averageLoss ? costliest.theme : null,
  };
}

export function averageLoss(decisions: readonly Decision[]): LossAverage {
  const total = decisions.reduce((sum, { loss }) => sum + loss, 0);
  return { decisions: decisions.length, averageLoss: decisions.length > 0 ? total / decisions.length : null };
}
