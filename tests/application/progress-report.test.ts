import { expect, it } from 'vitest';
import { reportProgress } from '../../src/application/progress-report';
import type { Decision } from '../../src/application/records';
import type { Theme } from '../../src/domain/theme';

const decision = (theme: Theme, loss: number) => ({ theme, loss }) as Decision;

it('averages the loss per decision and puts the theme with the fewest good moves first', () => {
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
  const many = (theme: Theme, losses: number[]) => [...losses, 0, 0, 0, 0].map((loss) => decision(theme, loss));
  const report = reportProgress([decision('blitz', 0.5), ...many('race', [0.1, 0.1]), ...many('holding', [0.1, 0.2])]);
  expect(report.costliest).toMatchObject({ theme: 'holding', decisions: 6, good: 4 });
});

it('never names a theme for the small losses in good moves, or for one slip', () => {
  const goodMoves = Array.from({ length: 9 }, () => decision('holding', 0.04));
  const oneSlip = [0.3, 0, 0, 0, 0].map((loss) => decision('blitz', loss));
  expect(reportProgress([...goodMoves, ...oneSlip]).costliest).toBeNull();
});
