import { BAR, type Board } from '../domain/board';
import type { Position } from '../domain/position';
import { hasLeadingRole, type Theme, ThemeClassifier } from '../domain/theme';
import { config } from '../config';
import { ENGINE_SIDE, MY_SIDE } from './players';

/**
 * One line each, which has to fit on a narrow phone, on what the board shows. Every word of them can be read off the board, and none gives away the
 * best move. To change the wording, change it here.
 */

/** When it's me who attacks, blocks or waits, and when it's the computer. The same rules as in `theme.ts`. */
const ROLE_TEXT: Partial<Record<Theme, { mine: string; its: string }>> = {
  blitz: {
    mine: 'The computer has no pair in your home',
    its: 'You have no pair in the computer’s home',
  },
  priming: {
    mine: 'You have a wall in front of the computer',
    its: 'The computer has a wall in front of you',
  },
  holding: {
    mine: 'Your back checkers are safe',
    its: 'The computer’s back checkers are safe',
  },
  'back game': {
    mine: 'You’re far behind in the race home',
    its: 'The computer is far behind in the race',
  },
};

const LEADER_TEXT = {
  me: 'You’re closer to home than the computer',
  computer: 'The computer is closer to home than you',
  nobody: 'You’re both about as far from home',
} as const;

const RACE_TEXT = {
  me: 'No more captures, and you’re ahead',
  computer: 'No more captures, and you’re behind',
  nobody: 'No more captures, and it’s about even',
} as const;

/** What I'm looking at in a drill. */
export function describeSituation(position: Position): string {
  const { board, side } = position;
  if (board.count(side, BAR) > 0) return 'One of your checkers was captured';
  const theme = new ThemeClassifier().classify(position);
  if (theme === 'bearoff') return 'All your checkers are home';
  if (theme === 'opening') return 'The game has just started';
  if (theme === 'race') return RACE_TEXT[leaderOf(board)];
  const role = ROLE_TEXT[theme];
  if (role) return hasLeadingRole(theme, position) ? role.mine : role.its;
  return LEADER_TEXT[leaderOf(board)];
}

function leaderOf(board: Board): 'me' | 'computer' | 'nobody' {
  // How many fewer steps I have to go than the computer.
  const lead = board.pipCount(ENGINE_SIDE) - board.pipCount(MY_SIDE);
  if (Math.abs(lead) < config.drill.minLeadSteps) return 'nobody';
  return lead > 0 ? 'me' : 'computer';
}
