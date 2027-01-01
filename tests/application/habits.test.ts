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
const missedHit = () => decide('hit', 'run', 0.2);
const missedRun = () => decide('run', 'hit', 0.05);

it('blames nothing without games', () => {
  expect(reportHabits([]).costShares.hitting).toBe(0);
});

it('blames habits by what they cost, not by how often', () => {
  const report = reportHabits([...times(3, missedHit), ...times(6, missedRun)]);
  expect(report.costShares.hitting).toBeCloseTo(0.6 / 0.9);
  expect(report.costShares.leaving).toBeCloseTo(0.3 / 0.9);
});

it('blames a habit only for mistakes that ignored its lesson', () => {
  const otherReason = () => decide('hit', 'hit', 0.3);
  expect(reportHabits(times(5, otherReason)).costShares.hitting).toBe(0);
});
