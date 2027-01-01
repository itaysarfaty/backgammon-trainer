import { describe, expect, it } from 'vitest';
import { explain } from '../../src/application/explanation';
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

describe('explanations', () => {
  const graded = {
    position: position.toData(),
    theme: 'opening',
    played: { steps: second.steps, evaluation: outlook(0, { win: 0.5, winGammon: 0.14, loseGammon: 0.14 }) },
    loss: 0.1,
  } as const;
  const against = (changes: Parameters<typeof outlook>[1]) =>
    explain({ ...graded, best: { steps: best.steps, evaluation: outlook(0.1, changes) } });

  it('names gains first and then costs', () => {
    expect(against({ win: 0.54, winGammon: 0.14, loseGammon: 0.23 })).toBe(
      'The best move wins 4% more games, but loses 9% more gammons.',
    );
  });

  it('lists several gains by size and leaves out tiny changes', () => {
    expect(against({ win: 0.525, winGammon: 0.143, loseGammon: 0.1 })).toBe(
      'The best move loses 4% fewer gammons and wins 3% more games.',
    );
  });

  it('mentions backgammons when they make the difference', () => {
    expect(against({ win: 0.5, winGammon: 0.14, loseGammon: 0.04, winBackgammon: 0.3 })).toBe(
      'The best move wins 30% more backgammons and loses 10% fewer gammons.',
    );
  });

  it('says so when nothing stands out', () => {
    expect(against({ win: 0.501, winGammon: 0.14, loseGammon: 0.14 })).toContain('No single chance stands out');
    expect(explain({ ...graded, best: graded.played, loss: 0 })).toBe('You found the best move.');
  });
});
