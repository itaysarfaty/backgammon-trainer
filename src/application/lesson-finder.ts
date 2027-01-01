import { config } from '../config';
import { followsLesson, type Lesson, LESSONS } from '../domain/lesson';
import { Play } from '../domain/play';
import { Position } from '../domain/position';
import type { RankedPlay } from './engine';
import type { GradedPlay } from './records';

/**
 * Finds what the good plays of a position have in common and the best of the
 * other plays gets wrong. The engine gives no reasons, so this claims only what
 * can be checked: every good play does it, and every play that doesn't is a
 * mistake. Returns null when nothing fits, or when it would fit too many bad
 * plays to be of help.
 */
export function findLesson(position: Position, ranked: readonly RankedPlay[]): Lesson | null {
  const best = ranked[0];
  if (!best) return null;
  // A play that the engine dropped before the full search is never one of the good ones.
  const good = ranked.filter(
    ({ evaluation, isFullDepth }) =>
      isFullDepth === best.isFullDepth &&
      best.evaluation.equity - evaluation.equity < config.feedback.mistakeLoss,
  );
  const fitting = LESSONS.flatMap((lesson) => {
    const following = ranked.filter(({ play }) => followsLesson(lesson, position, play));
    const isShared = good.every((each) => following.includes(each));
    const share = good.length / following.length;
    const isTelling = following.length < ranked.length && share >= config.drill.lessonMinShare;
    return isShared && isTelling ? [{ lesson, share }] : [];
  });
  return fitting.sort((a, b) => b.share - a.share)[0]?.lesson ?? null;
}

/** The position's lesson, if my move was good and followed it, or was a mistake and ignored it. */
export function learnedLesson({ lesson, position: data, played, loss }: GradedPlay): Lesson | null {
  if (!lesson) return null;
  const position = Position.fromData(data);
  const isFollowed = followsLesson(lesson, position, Play.from(position.board, position.side, played.steps));
  const isGood = loss < config.feedback.mistakeLoss;
  return isFollowed === isGood ? lesson : null;
}
