import { isMistake } from './mistake-analyzer';
import { isIn, reportProgress, type Situation } from './progress-report';
import type { Decision } from './records';
import { needsSkill, rateSkills, type Skill, type SkillReport } from './skills';

export type Topic = { readonly skill: Skill } | { readonly situation: Situation };

export interface Advice {
  readonly skills: readonly SkillReport[];
  /** What to work on, or null while nothing stands out. */
  readonly next: Topic | null;
  /** My latest mistake of that kind. */
  readonly example: Decision | null;
}

/** The one piece of advice that the app gives, wherever it gives it. */
export function adviseOn(decisions: readonly Decision[]): Advice {
  const skills = rateSkills(decisions);
  const next = chooseTopic(decisions, skills);
  const [example = null] = decisions
    .filter((decision) => next !== null && isMistake(decision.loss) && isAbout(decision, next))
    .toSorted((a, b) => b.decidedAt - a.decidedAt);
  return { skills, next, example };
}

/** The weakest skill, and among equals the costliest one. With none to work on, a kind of position. */
function chooseTopic(decisions: readonly Decision[], skills: readonly SkillReport[]): Topic | null {
  for (const level of ['needs work', 'getting there'] as const) {
    const [costliest] = skills.filter((each) => each.level === level).sort((a, b) => b.cost - a.cost);
    if (costliest) return { skill: costliest.skill };
  }
  const { costliest } = reportProgress(decisions);
  return costliest && { situation: costliest };
}

function isAbout(decision: Decision, topic: Topic): boolean {
  return 'skill' in topic ? needsSkill(decision, topic.skill) : isIn(decision, topic.situation);
}
