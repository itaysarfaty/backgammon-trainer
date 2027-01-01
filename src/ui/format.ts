import type { Habit } from '../application/habits';
import { MY_SIDE } from '../application/players';
import type { Situation } from '../application/progress-report';
import type { DrillSource } from '../application/records';
import { config } from '../config';
import type { Dice } from '../domain/dice';
import type { GameResult } from '../domain/game';
import type { Theme } from '../domain/theme';

/** All wording that depends on data, in one place. */

interface Name {
  readonly name: string;
  /** What it is, for someone who has never heard of it. */
  readonly meaning: string;
}

/** Advice is read at a glance: one short sentence each. */
interface Topic extends Name {
  /** What to do about it. */
  readonly tip: string;
}

/** Both sides can be in any of these roles, so the texts don't assume that it's me. */
export const THEME_TEXT: Record<Theme, Name> = {
  opening: { name: 'Starting out', meaning: 'The first few moves of a game.' },
  race: { name: 'Racing home', meaning: 'Both sides have passed each other, so nobody can be captured.' },
  bearoff: { name: 'Taking checkers off', meaning: 'All your checkers are home.' },
  blitz: { name: 'Attacking', meaning: 'One side captures lone checkers near its home before they find a safe spot.' },
  priming: {
    name: 'Building a wall',
    meaning: 'One side has four or more pairs in a row, and the other is stuck behind them.',
  },
  holding: {
    name: 'Waiting for a chance',
    meaning: 'One side keeps a pair in or near the other’s home, and waits there to capture a lone checker.',
  },
  'back game': {
    name: 'Coming from behind',
    meaning: 'One side is far behind, and waits with two pairs in the other’s home to capture a checker late.',
  },
  other: { name: 'Everything else', meaning: 'Positions that mix several of these.' },
};

/** What to say when I'm the one who does it. */
const LEADING_TEXT: Record<Situation['theme'], Topic> = {
  opening: { ...THEME_TEXT.opening, tip: 'Make a pair near your home.' },
  race: { name: 'Racing home', meaning: 'Nobody can be captured any more.', tip: 'Bring your farthest checkers home first.' },
  bearoff: { ...THEME_TEXT.bearoff, tip: 'Take a checker off whenever you can.' },
  blitz: {
    name: 'Attacking',
    meaning: 'The computer has lone checkers in your home.',
    tip: 'Keep capturing them, so they can’t make a pair.',
  },
  priming: {
    name: 'Building a wall',
    meaning: 'Your pairs in a row hold a checker back.',
    tip: 'Keep the wall together. Move other checkers first.',
  },
  holding: {
    name: 'Waiting for a chance',
    meaning: 'Your pair waits near the computer’s home to capture.',
    tip: 'Keep your other checkers safe while it waits.',
  },
  'back game': {
    name: 'Coming from behind',
    meaning: 'You’re far behind, with two pairs in the computer’s home.',
    tip: 'Keep both pairs, and build a wall near your home.',
  },
};

/** What to say when the computer does it to me. */
const FACING_TEXT: Partial<Record<Situation['theme'], Topic>> = {
  blitz: {
    name: 'Being attacked',
    meaning: 'The computer is after your lone checkers.',
    tip: 'Make a pair in its home. Pairs can’t be captured.',
  },
  priming: {
    name: 'Stuck behind a wall',
    meaning: 'The computer’s pairs in a row hold you back.',
    tip: 'Move up to the edge of the wall, so you can jump it.',
  },
  holding: {
    name: 'Getting past a pair',
    meaning: 'The computer’s pair near your home waits to capture.',
    tip: 'Move past it two checkers at a time.',
  },
  'back game': {
    name: 'Staying ahead',
    meaning: 'The computer is far behind, but waits in your home.',
    tip: 'Leave no checker alone on the way home.',
  },
};

export function situationText({ theme, isLeading }: Situation): Topic {
  return (isLeading ? undefined : FACING_TEXT[theme]) ?? LEADING_TEXT[theme];
}

export const HABIT_TEXT: Record<Habit, Topic> = {
  hitting: {
    name: 'Choosing when to capture',
    meaning: 'You missed a good capture, or made a bad one.',
    tip: 'Look for a capture first. Then check if you’re safe after it.',
  },
  safety: {
    name: 'Choosing when to play it safe',
    meaning: 'You took too much risk, or too little.',
    tip: 'Check how close the computer is to each lone checker.',
  },
  pairs: {
    name: 'Making pairs',
    meaning: 'The computer can’t land on two checkers together.',
    tip: 'On every roll, see if two checkers can meet.',
  },
  leaving: {
    name: 'Leaving the computer’s home',
    meaning: 'You left too early, or stayed too long.',
    tip: 'Get out before a wall goes up in front of you.',
  },
  finishing: {
    name: 'Getting home and off',
    meaning: 'You missed a chance to bring a checker home or take one off.',
    tip: 'Bring every checker home first. Then take them off.',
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

/** Whole percentages, which are easier to compare, unless that would hide a difference. */
export function formatShares(shares: readonly number[]): string[] {
  const whole = shares.map((share) => `${Math.round(share * 100)}%`);
  const hidesDifference = new Set(whole).size < new Set(shares.map(formatPercent)).size;
  return hidesDifference ? shares.map(formatPercent) : whole;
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
