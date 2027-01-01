import { config } from '../config';
import { type Habit, habitOf } from './habits';
import { learnedLesson } from './lesson-finder';
import { isMistake } from './mistake-analyzer';
import { summarize } from './progress-report';
import type { Decision } from './records';

/** What I can be good at. Each comes up in nearly every game, so that it can be rated soon. */
export const SKILLS = ['starting', 'pairs', 'capturing', 'leaving', 'finishing'] as const;
export type Skill = (typeof SKILLS)[number];

export type Level = 'strong' | 'getting there' | 'needs work';

export interface SkillReport {
  readonly skill: Skill;
  /** Null until I've needed it often enough. */
  readonly level: Level | null;
  /** The equity that my mistakes in it have cost, over the same moves. */
  readonly cost: number;
}

const SKILL_OF: Partial<Record<Habit, Skill>> = {
  hitting: 'capturing',
  pairs: 'pairs',
  leaving: 'leaving',
  finishing: 'finishing',
};

/** Whether a move called for a skill. Starting and finishing are parts of a game, and the others are lessons. */
export function needsSkill(decision: Decision, skill: Skill): boolean {
  const { theme } = decision;
  if (skill === 'starting') return theme === 'opening';
  if (skill === 'finishing' && (theme === 'race' || theme === 'bearoff')) return true;
  const lesson = learnedLesson(decision);
  return lesson !== null && SKILL_OF[habitOf(lesson)] === skill;
}

/** Rates my skills by the latest moves that needed them, because an old mistake says little about me now. */
export function rateSkills(decisions: readonly Decision[]): SkillReport[] {
  const { window, minMoves, strong, weak } = config.skills;
  const inOrder = decisions.toSorted((a, b) => a.decidedAt - b.decidedAt);
  return SKILLS.map((skill) => {
    const moves = inOrder.filter((decision) => needsSkill(decision, skill)).slice(-window);
    const { good } = summarize(moves);
    const share = good / moves.length;
    return {
      skill,
      level: moves.length < minMoves ? null : share >= strong ? 'strong' : share < weak ? 'needs work' : 'getting there',
      cost: moves.reduce((sum, { loss }) => sum + (isMistake(loss) ? loss : 0), 0),
    };
  });
}
