import { describe, expect, it } from 'vitest';
import { MistakeAnalyzer } from '../../src/application/mistake-analyzer';
import { Board } from '../../src/domain/board';
import { Dice } from '../../src/domain/dice';
import { Position } from '../../src/domain/position';
import { ThemeClassifier } from '../../src/domain/theme';
import { TurnBuilder } from '../../src/domain/turn-builder';
import { outlook, ranked, ScriptedEngine } from '../support/fakes';
import { findPlay } from '../support/positions';

const position = new Position(Board.initial(), 'white', new Dice(3, 1));
const best = findPlay(position, '8/5 6/5');
const second = findPlay(position, '24/23 13/10');
const classifier = new ThemeClassifier();

describe('grading a play', () => {
  it('loses nothing for the best play in any step order', async () => {
    const analyzer = new MistakeAnalyzer(new ScriptedEngine([ranked(best, 0.16), ranked(second, -0.01)]), classifier);
    const reordered = TurnBuilder.start(position).move(6, 5).move(8, 5).toPlay();
    expect(await analyzer.grade(position, reordered)).toMatchObject({ loss: 0, theme: 'opening' });
  });

  it("subtracts my play's equity from the best play's", async () => {
    const engine = new ScriptedEngine([ranked(best, 0.16), ranked(second, -0.01)]);
    const graded = await new MistakeAnalyzer(engine, classifier).grade(position, second);
    expect(graded.loss).toBe(0.17);
    expect(graded.best.steps).toEqual(best.steps);
    expect(graded.played.steps).toEqual(second.steps);
    expect(engine.deepened).toEqual([]);
  });

  it('evaluates my play at full depth when the engine did not', async () => {
    const engine = new ScriptedEngine([ranked(best, 0.16), ranked(second, -0.3, false)], () => outlook(-0.05));
    const graded = await new MistakeAnalyzer(engine, classifier).grade(position, second);
    expect(graded.loss).toBe(0.21);
    expect(engine.deepened).toEqual([second.result]);
  });

  it('evaluates both plays again when neither reached full depth', async () => {
    const engine = new ScriptedEngine([ranked(best, 0.2, false), ranked(second, 0, false)], (result) =>
      outlook(result.equals(best.result) ? 0.15 : 0.05),
    );
    const graded = await new MistakeAnalyzer(engine, classifier).grade(position, second);
    expect(graded.loss).toBe(0.1);
    expect(engine.deepened).toHaveLength(2);
  });

  it('never reports a negative loss', async () => {
    const engine = new ScriptedEngine([ranked(best, 0.1), ranked(second, 0, false)], () => outlook(0.12));
    const graded = await new MistakeAnalyzer(engine, classifier).grade(position, second);
    expect(graded.loss).toBe(0);
    expect(graded.best.steps).toEqual(second.steps);
  });

  it('fails rather than guess when the engine leaves my play out', async () => {
    const analyzer = new MistakeAnalyzer(new ScriptedEngine([ranked(best, 0.16)]), classifier);
    await expect(analyzer.grade(position, second)).rejects.toThrow();
  });
});

