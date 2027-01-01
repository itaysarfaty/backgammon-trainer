import { config } from '../config';
import { Board } from '../domain/board';
import { Dice } from '../domain/dice';
import { Position } from '../domain/position';
import { LESSONS } from '../domain/lesson';
import { type RandomSource, shuffled } from '../domain/random';
import { THEMES, type ThemeClassifier } from '../domain/theme';
import { isMistake } from './mistake-analyzer';
import { MY_SIDE } from './players';
import type { DrillCard, DrillSource, GradedPlay } from './records';
import type { StarterPosition } from './starter-set';

/** Decides which positions to drill, and when each one comes back. */
export class DrillScheduler {
  constructor(
    private readonly classifier: ThemeClassifier,
    private readonly random: RandomSource,
    private readonly starters: readonly StarterPosition[],
  ) {}

  /** A card for a mistake made today, first due after the shortest interval. */
  cardForMistake({ position, theme, lesson }: GradedPlay, today: number): DrillCard {
    const id = Position.fromData(position).key;
    return { id, position, theme, lesson, source: 'mistake', schedule: schedule(0, today), lastSeenDay: null };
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
    if (isMistake(loss)) return { ...card, lastSeenDay: today, schedule: schedule(0, today) };
    const lastStage = config.drill.intervalsInDays.length - 1;
    const stage = card.schedule && Math.min(card.schedule.stage + 1, lastStage);
    return { ...card, lastSeenDay: today, schedule: stage === null ? null : schedule(stage, today) };
  }

  /**
   * The day's positions: due cards with their themes mixed, then a few opening
   * rolls and the starter set, then the cards that are due soonest. Those that
   * get a new board are asked last, which leaves time to find one.
   */
  pickDaily(cards: readonly DrillCard[], today: number): DrillCard[] {
    const scheduled = cards
      .filter((card) => card.schedule !== null)
      .sort((a, b) => (a.schedule?.dueDay ?? 0) - (b.schedule?.dueDay ?? 0));
    const due = scheduled.filter((card) => (card.schedule?.dueDay ?? 0) <= today);
    const upcoming = scheduled.filter((card) => (card.schedule?.dueDay ?? 0) > today);
    return [...mix(due, THEMES, ({ theme }) => theme), ...this.fresh(cards), ...upcoming]
      .slice(0, config.drill.positionsPerDay)
      .sort((a, b) => Number(needsNewBoard(a)) - Number(needsNewBoard(b)));
  }

  /** Opening rolls and starters that are not scheduled, least recently seen first. */
  private fresh(cards: readonly DrillCard[]): DrillCard[] {
    const known = new Map(cards.map((card) => [card.id, card]));
    const unscheduled = (made: readonly DrillCard[]) =>
      shuffled(
        made.map((card) => known.get(card.id) ?? card).filter((card) => card.schedule === null),
        this.random,
      );
    const bySeen = (a: DrillCard, b: DrillCard) => (a.lastSeenDay ?? 0) - (b.lastSeenDay ?? 0);
    const openings = Dice.all()
      .filter((dice) => !dice.isDouble)
      .map((dice) => this.newCard(new Position(Board.initial(), MY_SIDE, dice), 'opening'));
    const starters = this.starters.map(({ position, lesson }) => ({ ...this.newCard(position, 'starter'), lesson }));
    return [
      ...unscheduled(openings).sort(bySeen).slice(0, config.drill.openingsPerDay),
      ...mix(unscheduled(starters), shuffled(LESSONS, this.random), ({ lesson }) => lesson).sort(bySeen),
    ];
  }
}

/**
 * Whether a card was answered correctly since it was last missed. The same board
 * again would test my memory of it. An opening roll has only the one board.
 */
export function needsNewBoard({ source, schedule }: DrillCard): boolean {
  return source !== 'opening' && schedule !== null && schedule.stage > 0;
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
