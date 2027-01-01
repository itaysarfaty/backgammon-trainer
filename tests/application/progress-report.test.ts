import { expect, it } from 'vitest';
import { reportProgress } from '../../src/application/progress-report';
import type { Decision } from '../../src/application/records';
import { Board, type PointCounts } from '../../src/domain/board';
import type { Theme } from '../../src/domain/theme';

const START: PointCounts = { 6: 5, 8: 3, 13: 5, 24: 2 };
const ATTACKER: PointCounts = { 24: 2, 13: 2, 9: 1, 8: 3, 6: 4, 5: 1, 4: 2 };
const ATTACKED: PointCounts = { 25: 1, 23: 1, 13: 5, 8: 3, 6: 5 };

const decision = (theme: Theme, loss: number, mine = START, theirs = START) =>
  ({ theme, loss, position: { board: Board.of(mine, theirs).toData(), side: 'white', dice: [3, 1] } }) as unknown as Decision;

it('counts the good moves', () => {
  const { overall } = reportProgress([decision('race', 0), decision('race', 0.02), decision('blitz', 0.3)]);
  expect(overall).toEqual({ decisions: 3, good: 2 });
});

it('has nothing to say without decisions', () => {
  expect(reportProgress([])).toEqual({ overall: { decisions: 0, good: 0 }, costliest: null });
});

it('names the costliest theme only among those with enough decisions', () => {
  const many = (theme: Theme, losses: number[]) => [...losses, 0, 0, 0, 0].map((loss) => decision(theme, loss));
  const report = reportProgress([decision('blitz', 0.5), ...many('race', [0.1, 0.1]), ...many('holding', [0.1, 0.2])]);
  expect(report.costliest).toMatchObject({ theme: 'holding', isLeading: false, decisions: 6, good: 4 });
});

it('tells attacking from being attacked, and counts the mistakes of each apart', () => {
  const attacking = [0.3, 0, 0, 0].map((loss) => decision('blitz', loss, ATTACKER, ATTACKED));
  const attacked = [0.1, 0.1, 0].map((loss) => decision('blitz', loss, ATTACKED, ATTACKER));
  expect(reportProgress([...attacking, ...attacked]).costliest).toMatchObject({
    theme: 'blitz',
    isLeading: false,
    decisions: 3,
    good: 1,
  });
});

it('never names a theme for the small losses in good moves, or for one slip', () => {
  const goodMoves = Array.from({ length: 9 }, () => decision('holding', 0.04));
  const oneSlip = [0.3, 0, 0, 0, 0].map((loss) => decision('blitz', loss));
  expect(reportProgress([...goodMoves, ...oneSlip]).costliest).toBeNull();
});
