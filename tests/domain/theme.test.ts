import { expect, it } from 'vitest';
import { Board, type PointCounts } from '../../src/domain/board';
import { Dice } from '../../src/domain/dice';
import { Position } from '../../src/domain/position';
import { type Theme, ThemeClassifier } from '../../src/domain/theme';
import { opponentOf } from '../../src/domain/side';

const START: PointCounts = { 6: 5, 8: 3, 13: 5, 24: 2 };

const cases: [Theme, string, PointCounts, PointCounts][] = [
  ['opening', 'the starting position', START, START],
  ['opening', 'an early blot', { 6: 5, 8: 4, 13: 4, 24: 2 }, { 6: 5, 8: 3, 13: 5, 24: 1, 25: 1 }],
  ['race', 'sides that have passed', { 6: 8, 10: 7 }, { 6: 8, 9: 7 }],
  ['bearoff', 'all checkers at home', { 6: 8, 3: 7 }, { 6: 8, 9: 7 }],
  ['back game', 'two anchors, far behind', { 24: 2, 22: 2, 13: 3, 8: 3, 6: 5 }, { 7: 2, 6: 4, 5: 4, 4: 3, 2: 2 }],
  ['blitz', 'ten attackers and no anchor', { 24: 2, 13: 2, 9: 1, 8: 3, 6: 4, 5: 1, 4: 2 }, { 25: 1, 23: 1, 13: 5, 8: 3, 6: 5 }],
  ['priming', 'a four-point prime', { 24: 2, 13: 5, 7: 2, 6: 2, 5: 2, 4: 2 }, { 24: 2, 13: 5, 8: 3, 6: 5 }],
  ['holding', 'an advanced anchor', { 20: 2, 13: 4, 8: 3, 6: 6 }, { 13: 3, 8: 3, 6: 5, 4: 2, 3: 2 }],
  ['other', 'contact that fits no rule', { 24: 2, 13: 2, 10: 2, 8: 3, 6: 4, 3: 2 }, { 24: 1, 13: 2, 11: 2, 9: 2, 6: 4, 4: 2, 2: 2 }],
];

it.each(cases)('tags %s: %s', (theme, _description, white, black) => {
  const classifier = new ThemeClassifier();
  expect(classifier.classify(new Position(Board.of(white, black), 'white', new Dice(3, 1)))).toBe(theme);
  // The tag follows the side to move, not its color.
  expect(classifier.classify(new Position(Board.of(black, white), opponentOf('white'), new Dice(3, 1)))).toBe(theme);
});
