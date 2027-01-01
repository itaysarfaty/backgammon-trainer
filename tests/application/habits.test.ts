import { expect, it } from 'vitest';
import { reportHabits } from '../../src/application/habits';
import type { Decision } from '../../src/application/records';
import type { Lesson } from '../../src/domain/lesson';
import { outlook } from '../support/fakes';
import { findPlay, whiteToPlay } from '../support/positions';

const position = whiteToPlay({ 24: 2, 13: 5, 8: 3, 6: 5 }, { 24: 1, 21: 1, 13: 5, 8: 3, 6: 5 }, [4, 2]);
/** Each hits or runs, and does only that. */
const PLAYS = { hit: '8/4*/2', run: '24/18' };

let time = 0;
function decide(lesson: Lesson, played: keyof typeof PLAYS, loss: number): Decision {
  const play = { steps: findPlay(position, PLAYS[played]).steps, evaluation: outlook(0) };
  time++;
  return { id: `${time}`, gameId: 'g', turnIndex: time, decidedAt: time, position: position.toData(), theme: 'other', lesson, played: play, best: play, loss };
}
const times = (count: number, make: () => Decision) => Array.from({ length: count }, make);
const goodHit = () => decide('hit', 'hit', 0);
const missedHit = () => decide('hit', 'run', 0.2);
const missedRun = () => decide('run', 'hit', 0.05);

it('says nothing without games, or after a miss or two', () => {
  expect(reportHabits([])).toMatchObject({ focus: null, improving: null, costShares: { hitting: 0 } });
  expect(reportHabits(times(2, missedHit)).focus).toBeNull();
});

it('names the habit that costs the most, not the most frequent one', () => {
  const report = reportHabits([...times(3, missedHit), ...times(6, missedRun)]);
  expect(report.focus).toBe('hitting');
  expect(report.costShares.hitting).toBeCloseTo(0.6 / 0.9);
  expect(report.costShares.leaving).toBeCloseTo(0.3 / 0.9);
});

it('blames a habit only for mistakes that ignored its lesson', () => {
  const otherReason = () => decide('hit', 'hit', 0.3);
  expect(reportHabits(times(5, otherReason))).toMatchObject({ focus: null, costShares: { hitting: 0 } });
});

it('sees improvement only with enough decisions and a clear rise', () => {
  const before = times(6, missedHit);
  expect(reportHabits([...before, ...times(6, goodHit)]).improving).toBe('hitting');
  expect(reportHabits([...times(5, missedHit), ...times(5, goodHit)]).improving).toBeNull();
  expect(reportHabits([...times(6, goodHit), ...times(6, missedHit)]).improving).toBeNull();
});
