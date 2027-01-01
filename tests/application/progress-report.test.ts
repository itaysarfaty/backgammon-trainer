import { expect, it } from 'vitest';
import { reportProgress } from '../../src/application/progress-report';
import type { Decision } from '../../src/application/records';
import type { Theme } from '../../src/domain/theme';

const decision = (theme: Theme, loss: number) => ({ theme, loss }) as Decision;

it('averages the loss per decision and puts the costliest theme first', () => {
  const report = reportProgress([decision('race', 0), decision('race', 0.02), decision('blitz', 0.3)]);
  expect(report.overall.decisions).toBe(3);
  expect(report.overall.averageLoss).toBeCloseTo(0.32 / 3);
  expect(report.themes).toEqual([
    { theme: 'blitz', decisions: 1, good: 0, averageLoss: 0.3 },
    { theme: 'race', decisions: 2, good: 2, averageLoss: 0.01 },
  ]);
});

it('has no average without decisions', () => {
  expect(reportProgress([])).toEqual({ overall: { decisions: 0, good: 0, averageLoss: null }, themes: [], costliest: null });
});

it('names the costliest theme only among those with enough decisions', () => {
  const races = Array.from({ length: 5 }, () => decision('race', 0.01));
  expect(reportProgress([decision('blitz', 0.3), ...races]).costliest).toBe('race');
  expect(reportProgress([decision('blitz', 0.3)]).costliest).toBeNull();
  expect(reportProgress(races.map(() => decision('race', 0))).costliest).toBeNull();
});
