import { config } from '../config';
import { Board } from '../domain/board';
import { Dice } from '../domain/dice';
import { Position } from '../domain/position';
import { type RandomSource, shuffled } from '../domain/random';
import { THEMES, type ThemeClassifier } from '../domain/theme';
import type { DrillCard, DrillSource, GradedPlay } from './records';

/** Decides which positions to drill, and when each one comes back. */
export class DrillScheduler {
  constructor(
    private readonly classifier: ThemeClassifier,
    private readonly random: RandomSource,
  ) {}

  /** A card for a mistake made today, first due after the shortest interval. */
  cardForMistake({ position, theme }: GradedPlay, today: number): DrillCard {
    return {
      id: Position.fromData(position).key,
      position,
      theme,
      source: 'mistake',
      schedule: schedule(0, today),
      lastSeenDay: null,
    };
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

  isCorrect(loss: number): boolean {
    return loss < config.drill.correctBelowLoss;
  }

  /**
   * Reschedules a card after an answer. Openings and variations answered
   * correctly the first time stay unscheduled, so that they don't pile up.
   */
  review(card: DrillCard, loss: number, today: number): DrillCard {
    if (!this.isCorrect(loss)) return { ...card, lastSeenDay: today, schedule: schedule(0, today) };
    const lastStage = config.drill.intervalsInDays.length - 1;
    const stage = card.schedule && Math.min(card.schedule.stage + 1, lastStage);
    return { ...card, lastSeenDay: today, schedule: stage === null ? null : schedule(stage, today) };
  }

  /**
   * The day's positions: due cards with their themes mixed, then opening
   * rolls, then the cards that are due soonest.
   */
  pickDaily(cards: readonly DrillCard[], today: number): DrillCard[] {
    const scheduled = cards
      .filter((card) => card.schedule !== null)
      .sort((a, b) => (a.schedule?.dueDay ?? 0) - (b.schedule?.dueDay ?? 0));
    const due = scheduled.filter((card) => (card.schedule?.dueDay ?? 0) <= today);
    const upcoming = scheduled.filter((card) => (card.schedule?.dueDay ?? 0) > today);
    return [...mixThemes(due), ...this.unscheduledOpenings(cards), ...upcoming].slice(
      0,
      config.drill.positionsPerDay,
    );
  }

  /** Opening rolls that are not scheduled, least recently seen first. */
  private unscheduledOpenings(cards: readonly DrillCard[]): DrillCard[] {
    const known = new Map(cards.map((card) => [card.id, card]));
    const openings = Dice.all()
      .filter((dice) => !dice.isDouble)
      .map((dice) => this.newCard(new Position(Board.initial(), 'white', dice), 'opening'))
      .map((opening) => known.get(opening.id) ?? opening)
      .filter((card) => card.schedule === null);
    return shuffled(openings, this.random).sort((a, b) => (a.lastSeenDay ?? 0) - (b.lastSeenDay ?? 0));
  }
}

function schedule(stage: number, today: number) {
  return { stage, dueDay: today + (config.drill.intervalsInDays[stage] ?? 1) };
}

/** Takes one card of each theme in turn, keeping the order within a theme. */
function mixThemes(cards: readonly DrillCard[]): DrillCard[] {
  const byTheme = THEMES.map((theme) => cards.filter((card) => card.theme === theme));
  const rounds = Math.max(...byTheme.map((group) => group.length));
  return Array.from({ length: rounds }, (_, round) => byTheme.flatMap((group) => group[round] ?? [])).flat();
}
