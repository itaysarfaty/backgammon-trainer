import { expect, it } from 'vitest';
import { findLesson } from '../../src/application/lesson-finder';
import { Board } from '../../src/domain/board';
import { Dice } from '../../src/domain/dice';
import { followsLesson, type Lesson } from '../../src/domain/lesson';
import { Position } from '../../src/domain/position';
import { ranked } from '../support/fakes';
import { startLocalEngine } from '../support/local-engine';
import { findPlay, whiteToPlay } from '../support/positions';

const opening = { 24: 2, 13: 5, 8: 3, 6: 5 };
const canHit = whiteToPlay(opening, { 24: 1, 21: 1, 13: 5, 8: 3, 6: 5 }, [4, 2]);
const hit = findPlay(canHit, '8/4* 6/4');
const otherHit = findPlay(canHit, '24/22 8/4*');
const run = findPlay(canHit, '24/18');
const build = findPlay(canHit, '13/11 13/9');

it('names what the good plays share and the rest lack', () => {
  expect(findLesson(canHit, [ranked(hit, 0.3), ranked(otherHit, 0.28), ranked(run, 0), ranked(build, 0)])).toBe('hit');
});

it('names nothing when a play that does without it is nearly as good', () => {
  expect(findLesson(canHit, [ranked(hit, 0.3), ranked(build, 0.27), ranked(run, 0.26), ranked(otherHit, 0)])).toBeNull();
});

it('names nothing when all plays do it, or most that do it are bad', () => {
  expect(findLesson(canHit, [ranked(hit, 0.3)])).toBeNull();
  const starts = whiteToPlay(opening, opening, [2, 1]);
  const [best, ...rest] = starts.legalPlays().filter((play) => !followsLesson('pair up', starts, play));
  if (!best) throw new Error('No play');
  expect(findLesson(starts, [ranked(best, 0.3), ...rest.map((play) => ranked(play, 0))])).toBeNull();
});

it.each<[Lesson, Position, string, string]>([
  ['hit', canHit, '8/4* 6/4', '24/18'],
  ['hold fire', canHit, '24/18', '8/4* 6/4'],
  ['pair up', canHit, '8/4* 6/4', '13/11 13/9'],
  ['run', canHit, '24/18', '13/11 13/9'],
  ['wait', canHit, '13/11 13/9', '24/18'],
  ['stay safe', whiteToPlay(opening, opening, [6, 1]), '13/7 8/7', '13/7 6/5'],
  ['be bold', whiteToPlay(opening, opening, [6, 1]), '13/7 6/5', '13/7 8/7'],
  ['take off', whiteToPlay({ 6: 1, 3: 2 }, { 6: 15 }, [3, 1]), '6/5 3/off', '6/2'],
  ['come home', whiteToPlay({ 8: 1, 6: 14 }, { 6: 15 }, [2, 1]), '8/5', '6/3'],
])('%s can be seen on the board', (lesson, position, doing, notDoing) => {
  expect(followsLesson(lesson, position, findPlay(position, doing))).toBe(true);
  expect(followsLesson(lesson, position, findPlay(position, notDoing))).toBe(false);
});

it('agrees with the real engine on the best known opening rolls', async () => {
  const { engine } = await startLocalEngine();
  for (const roll of [new Dice(3, 1), new Dice(4, 2), new Dice(6, 1)]) {
    const position = new Position(Board.initial(), 'white', roll);
    expect(findLesson(position, await engine.rankPlays(position))).toBe('pair up');
  }
});
