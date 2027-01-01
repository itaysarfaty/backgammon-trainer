import type { Habit } from '../application/habits';
import { MY_SIDE } from '../application/players';
import type { DrillSource } from '../application/records';
import { config } from '../config';
import type { Dice } from '../domain/dice';
import type { GameResult } from '../domain/game';
import type { Theme } from '../domain/theme';

/** All wording that depends on data, in one place. */

interface Topic {
  readonly name: string;
  /** What it is, for someone who has never heard of it. */
  readonly meaning: string;
  /** What to do about it. */
  readonly tip: string;
}

/** Both sides can be in any of these roles, so the texts don't assume that it's me. */
export const THEME_TEXT: Record<Theme, Topic> = {
  opening: {
    name: 'Starting out',
    meaning: 'The first few moves of a game.',
    tip: 'Make a pair near your home. If you can’t, get your farthest checkers moving.',
  },
  race: {
    name: 'Racing home',
    meaning: 'Both sides have passed each other, so nobody can be hit.',
    tip: 'Bring the checkers that are still outside home before you move the ones already there.',
  },
  bearoff: {
    name: 'Taking checkers off',
    meaning: 'All your checkers are home.',
    tip: 'Take a checker off when you can. When you can’t, fill an empty spot.',
  },
  blitz: {
    name: 'Attacking',
    meaning: 'One side hits lone checkers near its home before they find a safe spot.',
    tip: 'When you attack, keep hitting. When you’re attacked, make a pair in the computer’s home.',
  },
  priming: {
    name: 'Building a wall',
    meaning: 'One side has four or more pairs in a row, and the other is stuck behind them.',
    tip: 'Keep your own wall together. If you’re stuck behind one, move up to its edge, so you can jump over it.',
  },
  holding: {
    name: 'Waiting for a chance',
    meaning: 'One side keeps a pair in or near the other’s home, and waits there for a lone checker to hit.',
    tip: 'While your pair waits, keep your other checkers safe. With fewer steps to go than the computer, run home instead.',
  },
  'back game': {
    name: 'Coming from behind',
    meaning: 'One side is far behind, and waits with two pairs in the other’s home for a late hit.',
    tip: 'If that’s you, keep both pairs and build a wall near your home. If not, leave no checker alone on the way home.',
  },
  other: {
    name: 'Everything else',
    meaning: 'Positions that mix several of these.',
    tip: 'Look for a hit, then for a pair, then for the safest move.',
  },
};

export const HABIT_TEXT: Record<Habit, Topic> = {
  hitting: {
    name: 'Choosing when to hit',
    meaning: 'You passed up a good hit, or hit when something else was better.',
    tip: 'On every roll, first look for a hit. Then check how easily the computer could hit you back.',
  },
  safety: {
    name: 'Choosing when to play it safe',
    meaning: 'You left a checker alone when you could have been safe, or played safe when the risk was worth it.',
    tip: 'Before you confirm, look at each checker that stands alone. How many steps away is the computer?',
  },
  pairs: {
    name: 'Making pairs',
    meaning: 'You missed a chance to put two checkers together near your home, where the computer can’t land.',
    tip: 'On every roll, see if two checkers can meet on the same spot.',
  },
  leaving: {
    name: 'Choosing when to leave the computer’s home',
    meaning: 'You left the computer’s home too early, or stayed there too long.',
    tip: 'Get out before the computer builds a wall in front of you. A pair there is safe, so it can wait.',
  },
  finishing: {
    name: 'Getting your checkers home and off',
    meaning: 'You missed a chance to bring a checker home or to take one off.',
    tip: 'Once nobody can be hit, bring every checker home first. Then take one off with each die if you can.',
  },
};

export const SOURCE_TEXT: Record<DrillSource, string> = {
  mistake: 'From one of your games',
  opening: 'The first move of a game',
  variation: 'Like a mistake you made',
  starter: 'From a practice game',
};

export function formatRoll({ high, low, isDouble }: Dice): string {
  return isDouble ? `double ${high}` : `${high} and ${low}`;
}

/** Names the dice that a move takes. With a double there are up to four. */
export function nameDice(dice: readonly number[]): string {
  if (dice.length === 1) return `the ${dice.join()}`;
  return new Set(dice).size > 1 ? 'both dice' : `${dice.length} moves`;
}

/** Names a loss in words, so that the number isn't needed to understand it. */
export function gradeName(loss: number): string {
  const { mistakeLoss, interruptLoss, bigMistakeLoss } = config.feedback;
  if (loss === 0) return 'Best move';
  if (loss < mistakeLoss) return 'Good move';
  if (loss < interruptLoss) return 'Small mistake';
  return loss < bigMistakeLoss ? 'Mistake' : 'Big mistake';
}

export function formatPoints(points: number): string {
  return points.toFixed(2);
}

export function formatEquity(equity: number): string {
  return `${equity > 0 ? '+' : ''}${equity.toFixed(3)}`;
}

export function formatPercent(probability: number): string {
  return `${(probability * 100).toFixed(1)}%`;
}

export function formatResult({ winner, kind }: GameResult): { title: string; detail: string } {
  const isMine = winner === MY_SIDE;
  const nobodyOff = isMine ? 'The computer hadn’t taken any checkers off yet' : 'You hadn’t taken any checkers off yet';
  return {
    title: isMine ? 'You won' : 'The computer won',
    detail: {
      single: isMine ? 'All your checkers are off the board.' : 'All its checkers are off the board.',
      gammon: `${nobodyOff}, so this game counts double.`,
      backgammon: `${nobodyOff} and still had one far behind, so this game counts triple.`,
    }[kind],
  };
}

export function count(amount: number, noun: string): string {
  return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
}
