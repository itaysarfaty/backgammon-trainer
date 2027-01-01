import { config } from '../config';
import type { Play } from '../domain/play';
import { Position } from '../domain/position';
import type { Clock } from './clock';
import type { DrillScheduler } from './drill-scheduler';
import type { BackgammonEngine, RankedPlay } from './engine';
import type { MistakeAnalyzer } from './mistake-analyzer';
import type { DailyDrill, DailyDrillItem, GradedPlay } from './records';
import type { DrillRepository, MistakeRepository } from './repositories';
import { Store } from './store';
import type { VariationGenerator } from './variation-generator';

interface DrillProgress {
  readonly drill: DailyDrill;
  /** Index of the current position. */
  readonly index: number;
}

export type DrillState =
  | { readonly phase: 'loading' }
  | (DrillProgress & { readonly phase: 'question' | 'grading'; readonly position: Position })
  | (DrillProgress & { readonly phase: 'answer'; readonly graded: GradedPlay; readonly isCorrect: boolean })
  | { readonly phase: 'done'; readonly drill: DailyDrill; readonly correct: number }
  | { readonly phase: 'failed'; readonly message: string };

export interface DrillSessionDependencies {
  readonly engine: BackgammonEngine;
  readonly analyzer: MistakeAnalyzer;
  readonly scheduler: DrillScheduler;
  readonly variations: VariationGenerator;
  readonly mistakes: MistakeRepository;
  readonly drills: DrillRepository;
  readonly clock: Clock;
}

/** Runs the day's drill, which can be left and picked up again at any time. */
export class DrillSession {
  readonly state = new Store<DrillState>({ phase: 'loading' });
  private drill: DailyDrill | null = null;
  private opening: Promise<void> | undefined;
  private ranking: Promise<readonly RankedPlay[]> | undefined;

  constructor(private readonly deps: DrillSessionDependencies) {}

  /** Shows today's drill, making a new one on the first visit of the day. */
  open(): Promise<void> {
    this.opening ??= this.load().finally(() => {
      this.opening = undefined;
    });
    return this.opening;
  }

  private async load(): Promise<void> {
    const { phase } = this.state.get();
    if (this.drill?.day === this.deps.clock.today() && phase !== 'failed') return;
    this.state.set({ phase: 'loading' });
    await this.attempt(async () => {
      const today = this.deps.clock.today();
      const saved = await this.deps.drills.loadDaily();
      if (saved?.day === today) {
        this.drill = saved;
        this.showNext();
        return;
      }
      const cards = this.deps.scheduler.pickDaily(await this.deps.mistakes.listCards(), today);
      const drill = { day: today, items: cards.map((card) => ({ card, loss: null })) };
      await this.deps.drills.saveDaily(drill);
      this.drill = drill;
      this.showNext();
      // A drill is complete without variations, so a failure here is harmless.
      this.addVariations(today).catch(() => undefined);
    });
  }

  async answer(play: Play): Promise<void> {
    const current = this.state.get();
    if (current.phase !== 'question') return;
    const { index, position } = current;
    this.state.set({ ...current, phase: 'grading' });
    await this.attempt(async () => {
      const graded = await this.deps.analyzer.grade(position, play, this.ranking);
      const drill = await this.recordAnswer(index, graded.loss);
      const isCorrect = this.deps.scheduler.isCorrect(graded.loss);
      this.state.set({ phase: 'answer', drill, index, graded, isCorrect });
    });
  }

  next(): void {
    if (this.state.get().phase === 'answer') this.showNext();
  }

  private async recordAnswer(index: number, loss: number): Promise<DailyDrill> {
    const drill = this.requireDrill();
    const item = drill.items[index];
    if (!item) throw new Error('There is no such position in the drill');
    const updated = replaceItem(drill, index, { card: item.card, loss });
    this.drill = updated;
    // The same position may have been missed in a game since the drill was made.
    const stored = (await this.deps.mistakes.listCards()).find(({ id }) => id === item.card.id);
    const card = this.deps.scheduler.review(stored ?? item.card, loss, this.deps.clock.today());
    await this.deps.drills.recordAnswer(updated, card);
    return updated;
  }

  private showNext(): void {
    const drill = this.requireDrill();
    const index = drill.items.findIndex(({ loss }) => loss === null);
    const item = drill.items[index];
    if (!item) {
      const correct = drill.items.filter(({ loss }) => this.deps.scheduler.isCorrect(loss ?? 0)).length;
      this.state.set({ phase: 'done', drill, correct });
      return;
    }
    const position = Position.fromData(item.card.position);
    this.ranking = this.deps.engine.rankPlays(position);
    this.ranking.catch(() => undefined);
    this.state.set({ phase: 'question', drill, index, position });
  }

  /**
   * Replaces the day's last positions with variations of its mistakes while I
   * answer the first ones. A replaced mistake stays due for the next day.
   */
  private async addVariations(day: number): Promise<void> {
    const mistakes = this.requireDrill().items.filter(({ card }) => card.source === 'mistake');
    for (const [offset, { card }] of mistakes.slice(0, config.drill.variationsPerDay).entries()) {
      const variation = await this.deps.variations.generate(Position.fromData(card.position));
      const drill = this.requireDrill();
      const index = drill.items.length - 1 - offset;
      const current = this.state.get();
      const isReached = !('index' in current) || index <= current.index;
      if (drill.day !== day || isReached) return;
      if (!variation || drill.items.some((item) => item.card.id === variation.key)) continue;
      const item = { card: this.deps.scheduler.newCard(variation, 'variation'), loss: null };
      this.drill = replaceItem(drill, index, item);
      await this.deps.drills.saveDaily(this.drill);
    }
  }

  private requireDrill(): DailyDrill {
    if (!this.drill) throw new Error('The drill is not loaded');
    return this.drill;
  }

  private async attempt(step: () => Promise<void>): Promise<void> {
    try {
      await step();
    } catch (error) {
      this.state.set({ phase: 'failed', message: error instanceof Error ? error.message : String(error) });
    }
  }
}

function replaceItem(drill: DailyDrill, index: number, item: DailyDrillItem): DailyDrill {
  return { ...drill, items: drill.items.with(index, item) };
}
