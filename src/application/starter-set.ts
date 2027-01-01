import type { Lesson } from '../domain/lesson';
import { Position } from '../domain/position';
import { MY_SIDE } from './players';
import keysByLesson from './starter-set.json';

export interface StarterPosition {
  readonly lesson: Lesson;
  readonly position: Position;
}

/**
 * Positions to learn from before there are enough mistakes, each with a lesson.
 * scripts/make-starter-set.mjs takes them from games of the engine against itself.
 */
export function loadStarterSet(): StarterPosition[] {
  const byLesson: Partial<Record<Lesson, readonly string[]>> = keysByLesson;
  return Object.entries(byLesson).flatMap(([lesson, keys]) =>
    keys.map((key) => ({ lesson: lesson as Lesson, position: Position.fromKey(key, MY_SIDE) })),
  );
}
