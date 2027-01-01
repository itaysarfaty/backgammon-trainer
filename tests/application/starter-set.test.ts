import { expect, it } from 'vitest';
import { findLesson } from '../../src/application/lesson-finder';
import { loadStarterSet } from '../../src/application/starter-set';
import { LESSONS } from '../../src/domain/lesson';
import { Position } from '../../src/domain/position';
import { ThemeClassifier } from '../../src/domain/theme';
import { startLocalEngine } from '../support/local-engine';

const starters = loadStarterSet();

it('holds different decisions from after the opening, for every lesson', () => {
  const classifier = new ThemeClassifier();
  expect(new Set(starters.map(({ position }) => position.key)).size).toBe(starters.length);
  expect(new Set(starters.map(({ lesson }) => lesson))).toEqual(new Set(LESSONS));
  for (const { position } of starters) {
    expect(position.isForced).toBe(false);
    expect(classifier.classify(position)).not.toBe('opening');
    expect(Position.fromData(position.toData()).key).toBe(position.key);
  }
});

it('teaches what it says, according to the engine', async () => {
  const { engine } = await startLocalEngine();
  for (const lesson of LESSONS) {
    const position = starters.find((starter) => starter.lesson === lesson)?.position;
    if (!position) throw new Error(`No position for ${lesson}`);
    expect(findLesson(position, await engine.rankPlays(position))).toBe(lesson);
  }
}, 60_000);
