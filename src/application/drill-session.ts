import { config } from '../config';
import type { Play } from '../domain/play';
import { Position } from '../domain/position';
import type { Clock } from './clock';
import type { DrillStorage } from './drill-replay';
import { type DrillScheduler, needsNewBoard } from './drill-scheduler';
import { hintFor } from './explanation';
import { reportHabits } from './habits';
import { isMistake, type MistakeAnalyzer } from './mistake-analyzer';
import type { DailyDrill, DailyDrillItem, GradedPlay } from './records';
import { type FailedState, runStep, Store } from './store';
import type { VariationGenerator } from './variation-generator';

interface DrillProgress {
  readonly drill: DailyDrill;
  /** Index of the current position. */
  readonly index: number;
  /**
   * What I am answering with: my first try, a second one after a hint, or the
   * repeat at the end of a position that I missed.
   */
  readonly attempt: 'first' | 'second' | 'repeat';
}

export type DrillState =
  | { readonly phase: 'loading' }
  | (DrillProgress & { readonly phase: 'question'; readonly position: Position; /** Set for a second try. */ readonly hint: string | null })
  | (DrillProgress & { readonly phase: 'grading'; readonly position: Position; readonly play: Play })
  | (DrillProgress & { readonly phase: 'answer'; readonly graded: GradedPlay })
  | { readonly phase: 'done'; readonly drill: DailyDrill }
  | FailedState;

export interface DrillSessionDependencies {
  readonly analyzer: MistakeAnalyzer;
  readonly scheduler: DrillScheduler;
  readonly variations: VariationGenerator;
  readonly storage: DrillStorage;
  readonly clock: Clock;
  /**
   * A round of practice instead of the day's drill. It doesn't belong to a day, asks each position only once, and
   * a right answer changes no schedule.
   */
  readonly isPractice?: boolean;
}

/** Runs the day's drill, which can be left and picked up again at any time, or a round of practice. */
export class DrillSession {
  readonly state = new Store<DrillState>({ phase: 'loading' });
  private drill: DailyDrill | null = null;
  private opening: Promise<void> | undefined;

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
    const isCurrent = this.drill !== null && (this.deps.isPractice || this.drill.day === this.deps.clock.today());
    if (isCurrent && phase !== 'failed') return;
    this.state.set({ phase: 'loading' });
    await runStep(this.state, async () => {
      const today = this.deps.clock.today();
      const saved = await this.deps.storage.loadDailyDrill();
      if (saved && (this.deps.isPractice || saved.day === today)) {
        this.drill = saved;
        this.showNext();
        return;
      }
      const habits = reportHabits(await this.deps.storage.listDecisions());
      const cards = this.deps.scheduler.pickDaily(await this.deps.storage.listCards(), today, habits);
      const drill = { day: today, items: cards.map((card) => ({ card, loss: null })) };
      await this.deps.storage.saveDailyDrill(drill);
      this.drill = drill;
      this.showNext();
      // A drill is complete without new boards, so a failure here is harmless.
      this.addNewBoards(today).catch(() => undefined);
    });
  }

  /** Grades my answer. A wrong first try gets a hint and a second try before the best move is shown. */
  async answer(play: Play): Promise<void> {
    const current = this.state.get();
    if (current.phase !== 'question') return;
    const { index, position, attempt, drill: asked } = current;
    this.state.set({ phase: 'grading', drill: asked, index, attempt, position, play });
    await runStep(this.state, async () => {
      const graded = await this.deps.analyzer.grade(position, play);
      // Only the first try counts, and it is saved at once, so closing the app doesn't undo it.
      if (attempt === 'first') await this.recordAnswer(index, graded.loss);
      if (attempt === 'repeat') await this.recordRepeat(index, graded.loss);
      const drill = this.requireDrill();
      if (attempt === 'first' && isMistake(graded.loss)) {
        this.state.set({ phase: 'question', drill, index, attempt: 'second', position, hint: hintFor(graded) });
      } else this.state.set({ phase: 'answer', drill, index, attempt, graded });
    });
  }

  next(): void {
    if (this.state.get().phase === 'answer') this.showNext();
  }

  private async recordAnswer(index: number, loss: number): Promise<void> {
    const cards = await this.deps.storage.listCards();
    // No waiting from here to the save, or a variation added meanwhile would be lost.
    const { scheduler, storage, clock, isPractice } = this.deps;
    const drill = this.requireDrill();
    const item = drill.items[index];
    if (!item) throw new Error('There is no such position in the drill');
    const updated = replaceItem(drill, index, { ...item, loss });
    this.drill = updated;
    // The same position may have been missed in a game since the drill was made.
    const card = cards.find(({ id }) => id === item.card.id) ?? item.card;
    const today = clock.today();
    const reviewed = isPractice ? scheduler.reviewPractice(card, loss, today) : scheduler.review(card, loss, today);
    await storage.recordAnswer(updated, reviewed);
  }

  /** Notes how a repeat went. The position comes back tomorrow either way. */
  private async recordRepeat(index: number, repeatLoss: number): Promise<void> {
    const drill = this.requireDrill();
    const item = drill.items[index];
    if (!item) throw new Error('There is no such position in the drill');
    await this.change(index, { ...item, repeatLoss });
  }

  private showNext(): void {
    const drill = this.requireDrill();
    const unanswered = drill.items.findIndex(({ loss }) => loss === null);
    const attempt = unanswered >= 0 ? 'first' : 'repeat';
    const index = unanswered >= 0 ? unanswered : drill.items.findIndex((each) => isMissed(each) && !isRepeated(each));
    const item = drill.items[index];
    if (!item || (this.deps.isPractice && attempt === 'repeat')) {
      this.state.set({ phase: 'done', drill });
      return;
    }
    const position = Position.fromData(item.variant ?? item.card.position);
    this.deps.analyzer.prepare(position);
    this.state.set({ phase: 'question', drill, index, attempt, position, hint: null });
  }

  /** Looks for new boards while I answer the first positions. */
  private async addNewBoards(day: number): Promise<void> {
    await this.varyRepeats(day);
    await this.addVariations(day);
  }

  /** Gives each position that I have answered correctly before a new board that teaches the same. */
  private async varyRepeats(day: number): Promise<void> {
    for (const [index, { card }] of this.requireDrill().items.entries()) {
      if (!needsNewBoard(card) || !this.canChange(day, index)) continue;
      const variant = await this.deps.variations.generate(Position.fromData(card.position));
      if (variant && this.canChange(day, index) && !this.isAsked(variant)) {
        await this.change(index, { card, variant: variant.toData(), loss: null });
      }
    }
  }

  /**
   * Turns the last positions before the repeats into variations of the day's new
   * mistakes. A replaced mistake stays due for the next day.
   */
  private async addVariations(day: number): Promise<void> {
    const mistakes = this.requireDrill().items.filter(({ card }) => card.source === 'mistake' && !needsNewBoard(card));
    for (const { card } of mistakes.slice(0, config.drill.variationsPerDay)) {
      const variation = await this.deps.variations.generate(Position.fromData(card.position));
      const index = this.requireDrill().items.findLastIndex(
        ({ card: last }) => last.source !== 'variation' && !needsNewBoard(last),
      );
      if (!this.canChange(day, index)) return;
      if (!variation || this.isAsked(variation)) continue;
      await this.change(index, { card: this.deps.scheduler.newCard(variation, 'variation'), loss: null });
    }
  }

  /** Whether the day's position at this index hasn't been shown yet. */
  private canChange(day: number, index: number): boolean {
    const drill = this.requireDrill();
    const current = this.state.get();
    return (
      drill.day === day && drill.items[index]?.loss === null && 'index' in current && current.index < index
    );
  }

  private isAsked(position: Position): boolean {
    return this.requireDrill().items.some(({ card }) => card.id === position.key);
  }

  private async change(index: number, item: DailyDrillItem): Promise<void> {
    this.drill = replaceItem(this.requireDrill(), index, item);
    await this.deps.storage.saveDailyDrill(this.drill);
  }

  private requireDrill(): DailyDrill {
    if (!this.drill) throw new Error('The drill is not loaded');
    return this.drill;
  }
}

function replaceItem(drill: DailyDrill, index: number, item: DailyDrillItem): DailyDrill {
  return { ...drill, items: drill.items.with(index, item) };
}

/** Whether my first answer was wrong. */
export function isMissed({ loss }: DailyDrillItem): boolean {
  return loss !== null && isMistake(loss);
}

function isRepeated({ repeatLoss }: DailyDrillItem): boolean {
  return repeatLoss !== undefined;
}

/** Whether I missed a position at first, and then got it right at the end. */
export function isFixed({ repeatLoss }: DailyDrillItem): boolean {
  return repeatLoss !== undefined && !isMistake(repeatLoss);
}

/** How the day went, and how far its repeats are. */
export function summarizeDrill({ items }: DailyDrill) {
  const missed = items.filter(isMissed);
  return {
    correct: items.filter((item) => item.loss !== null && !isMissed(item)).length,
    missed: missed.length,
    repeated: missed.filter(isRepeated).length,
    fixed: missed.filter(isFixed).length,
  };
}
