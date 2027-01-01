import { expect, it } from 'vitest';
import { VariationGenerator } from '../../src/application/variation-generator';
import { findLesson } from '../../src/application/lesson-finder';
import { config } from '../../src/config';
import { Board } from '../../src/domain/board';
import { ThemeClassifier } from '../../src/domain/theme';
import { FakeEngine, ranked, ScriptedEngine } from '../support/fakes';
import { startLocalEngine } from '../support/local-engine';
import { whiteToPlay } from '../support/positions';
import { SeededRandom } from '../support/seeded-random';

const classifier = new ThemeClassifier();
const original = whiteToPlay({ 20: 2, 13: 4, 8: 3, 6: 6 }, { 13: 3, 8: 3, 6: 5, 4: 2, 3: 2 }, [4, 3]);

it('makes legal positions of the same theme with a clear best play', async () => {
  const engine = new FakeEngine();
  let made = 0;
  for (let seed = 0; seed < 30; seed++) {
    const variation = await new VariationGenerator(engine, classifier, new SeededRandom(seed)).generate(original);
    if (!variation) continue;
    made++;
    expect(variation.key).not.toBe(original.key);
    expect(classifier.classify(variation)).toBe('holding');
    expect(() => Board.fromData(variation.board.toData())).not.toThrow();
    const [best, second] = await engine.rankPlays(variation);
    const gap = (best?.evaluation.equity ?? 0) - (second?.evaluation.equity ?? 0);
    expect(gap).toBeGreaterThanOrEqual(config.drill.variationMinGap);
  }
  expect(made).toBeGreaterThan(0);
});

it('keeps the lesson of the original', async () => {
  const { engine } = await startLocalEngine();
  // With this roll, every good move hits.
  const hitting = whiteToPlay({ 24: 2, 13: 5, 8: 3, 6: 5 }, { 24: 1, 21: 1, 13: 5, 8: 3, 6: 5 }, [4, 2]);
  const lesson = findLesson(hitting, await engine.rankPlays(hitting));
  expect(lesson).not.toBeNull();
  const variation = await new VariationGenerator(engine, classifier, new SeededRandom(1)).generate(hitting);
  if (!variation) throw new Error('No variation');
  expect(variation.key).not.toBe(hitting.key);
  expect(findLesson(variation, await engine.rankPlays(variation))).toBe(lesson);
}, 30_000);

it('gives up when no candidate has a clear best play', async () => {
  const plays = original.legalPlays().slice(0, 2);
  const engine = new ScriptedEngine(plays.map((play) => ranked(play, 0.1)));
  expect(await new VariationGenerator(engine, classifier, new SeededRandom(1)).generate(original)).toBeNull();
});
