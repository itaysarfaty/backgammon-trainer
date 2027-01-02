import { config } from '../config';
import { Board } from '../domain/board';
import { Dice } from '../domain/dice';
import { Position } from '../domain/position';
import { type Lesson, LESSONS } from '../domain/lesson';
import { type RandomSource, shuffled } from '../domain/random';
import { THEMES, type ThemeClassifier } from '../domain/theme';
import { isMistake } from './mistake-analyzer';
import { MY_SIDE } from './players';
import { habitOf, type HabitReport } from './habits';
import type { DrillCard, DrillSource, GradedPlay } from './records';
import type { StarterPosition } from './starter-set';

/** A position that comes with the app, and what it teaches. An opening roll has no lesson of its own. */
export interface BuiltInCard {
  readonly card: DrillCard;
  readonly lesson: Lesson | null;
}

/** Decides which positions to drill, and when each one comes back. */
export class DrillScheduler {
  constructor(
    private readonly classifier: ThemeClassifier,
    private readonly random: RandomSource,
    private readonly starters: readonly StarterPosition[],
  ) {}

  /** A card for a mistake made today, first due after the shortest interval. */
  cardForMistake({ position, theme, lesson, loss }: GradedPlay, today: number): DrillCard {
    const id = Position.fromData(position).key;
    return { id, position, theme, lesson, source: 'mistake', schedule: schedule(0, today), lastSeenDay: null, cost: loss };
  }

  /** A card that is not scheduled until it has been missed. */
  newCard(position: Position, source: DrillSource): DrillCard {
    return {
      id: position.key,
      position: position.toData(),
      theme: this.classifier.classify(position),
      source,
      schedule: null,
      lastSeenDay: null,
    };
  }

  /**
   * Reschedules a card after an answer. Only mistakes are scheduled from
   * the start. Anything else stays unscheduled until it is missed, so that it doesn't pile up.
   */
  review(card: DrillCard, loss: number, today: number): DrillCard {
    if (isMistake(loss)) {
      return { ...card, lastSeenDay: today, schedule: schedule(0, today), cost: (card.cost ?? 0) + loss };
    }
    const lastStage = config.drill.intervalsInDays.length - 1;
    const stage = card.schedule && Math.min(card.schedule.stage + 1, lastStage);
    return { ...card, lastSeenDay: today, schedule: stage === null ? null : schedule(stage, today) };
  }

  /**
   * The same for an answer outside the daily drill. Only a miss counts there: a right answer before its day, maybe a
   * minute after the last one, says little about what I will remember.
   */
  reviewPractice(card: DrillCard, loss: number, today: number): DrillCard {
    return isMistake(loss) ? this.review(card, loss, today) : { ...card, lastSeenDay: today };
  }

  /**
   * The day's positions: the due cards that matter most, then a few opening
   * rolls and the starter set, then the cards that are due soonest. Kinds are
   * mixed, and those that get a new board are asked last, which leaves time to
   * find one.
   */
  pickDaily(cards: readonly DrillCard[], today: number, { costShares }: HabitReport): DrillCard[] {
    const { positionsPerDay, unknownCost } = config.drill;
    const shareOf = ({ lesson }: Pick<DrillCard, 'lesson'>) => (lesson ? costShares[habitOf(lesson)] : 0);
    /** A mistake of my costliest habits counts up to twice as much as another one of the same size. */
    const weight = (card: DrillCard) => (card.cost ?? unknownCost) * (1 + shareOf(card));
    const scheduled = cards
      .filter((card) => card.schedule !== null)
      .sort((a, b) => (a.schedule?.dueDay ?? 0) - (b.schedule?.dueDay ?? 0));
    const due = scheduled
      .filter((card) => isDue(card, today))
      .sort((a, b) => weight(b) - weight(a))
      .slice(0, positionsPerDay);
    const upcoming = scheduled.filter((card) => !isDue(card, today));
    // Fresh positions begin with the lessons of my costliest habits.
    const lessons = shuffled(LESSONS, this.random).sort((a, b) => shareOf({ lesson: b }) - shareOf({ lesson: a }));
    return [...mix(due, THEMES, ({ theme }) => theme), ...this.fresh(cards, lessons), ...upcoming]
      .slice(0, positionsPerDay)
      .sort((a, b) => Number(needsNewBoard(a)) - Number(needsNewBoard(b)));
  }

  /** Opening rolls and starters that are not scheduled, least recently seen first. */
  private fresh(cards: readonly DrillCard[], lessons: readonly Lesson[]): DrillCard[] {
    const builtIn = this.builtIn(cards);
    const unscheduled = (wanted: (board: BuiltInCard) => boolean) =>
      shuffled(
        builtIn.filter(wanted).flatMap(({ card }) => (card.schedule === null ? [card] : [])),
        this.random,
      );
    const bySeen = (a: DrillCard, b: DrillCard) => (a.lastSeenDay ?? 0) - (b.lastSeenDay ?? 0);
    return [
      ...unscheduled(({ lesson }) => lesson === null).sort(bySeen).slice(0, config.drill.openingsPerDay),
      ...mix(unscheduled(({ lesson }) => lesson !== null), lessons, ({ lesson }) => lesson).sort(bySeen),
    ];
  }

  /** Every opening roll and starter, each with its saved card if it has one. */
  builtIn(cards: readonly DrillCard[]): BuiltInCard[] {
    const known = new Map(cards.map((card) => [card.id, card]));
    const openings = Dice.all()
      .filter((dice) => !dice.isDouble)
      .map((dice) => this.newCard(new Position(Board.initial(), MY_SIDE, dice), 'opening'));
    const starters = this.starters.map(({ position, lesson }) => ({ ...this.newCard(position, 'starter'), lesson }));
    return [
      ...openings.map((card) => ({ card, lesson: null })),
      ...starters.map((card) => ({ card, lesson: card.lesson })),
    ].map(({ card, lesson }) => ({ card: known.get(card.id) ?? card, lesson }));
  }
}

/**
 * Whether a card was answered correctly since it was last missed. The same board
 * again would test my memory of it. An opening roll has only the one board.
 */
export function needsNewBoard({ source, schedule }: DrillCard): boolean {
  return source !== 'opening' && schedule !== null && schedule.stage > 0;
}

/** Whether a card's day has come. */
export function isDue({ schedule }: DrillCard, today: number): boolean {
  return schedule !== null && schedule.dueDay <= today;
}

function schedule(stage: number, today: number) {
  return { stage, dueDay: today + (config.drill.intervalsInDays[stage] ?? 1) };
}

/** Takes one card of each kind in turn, keeping the order within a kind. */
function mix(cards: readonly DrillCard[], kinds: readonly unknown[], kindOf: (card: DrillCard) => unknown): DrillCard[] {
  const byKind = kinds.map((kind) => cards.filter((card) => kindOf(card) === kind));
  const rounds = Math.max(...byKind.map((group) => group.length));
  return Array.from({ length: rounds }, (_, round) => byKind.flatMap((group) => group[round] ?? [])).flat();
}
