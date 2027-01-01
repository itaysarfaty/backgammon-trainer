import { config } from '../config';
import { Dice, rollDie } from '../domain/dice';
import { Game } from '../domain/game';
import type { Play } from '../domain/play';
import type { Position } from '../domain/position';
import type { RandomSource } from '../domain/random';
import type { Side } from '../domain/side';
import type { Clock } from './clock';
import type { DrillScheduler } from './drill-scheduler';
import type { BackgammonEngine, RankedPlay } from './engine';
import type { MistakeAnalyzer } from './mistake-analyzer';
import type { Decision, GradedPlay } from './records';
import type { GameRepository, MistakeRepository } from './repositories';
import { Store } from './store';

/** I always play white. */
export const MY_SIDE: Side = 'white';

export type GameState =
  | { readonly phase: 'loading' | 'no-game' }
  | { readonly phase: 'my-turn'; readonly game: Game; readonly position: Position }
  | { readonly phase: 'cannot-move' | 'grading' | 'engine-turn' | 'finished'; readonly game: Game }
  | { readonly phase: 'feedback'; readonly game: Game; readonly graded: GradedPlay }
  | { readonly phase: 'failed'; readonly message: string };

export interface GameSessionDependencies {
  readonly engine: BackgammonEngine;
  readonly analyzer: MistakeAnalyzer;
  readonly scheduler: DrillScheduler;
  readonly games: GameRepository;
  readonly mistakes: MistakeRepository;
  readonly random: RandomSource;
  readonly clock: Clock;
  readonly newId: () => string;
  readonly wait: (milliseconds: number) => Promise<void>;
}

/** Runs a game against the engine, saving after every change so that it can be resumed. */
export class GameSession {
  readonly state = new Store<GameState>({ phase: 'loading' });
  private ranking: Promise<readonly RankedPlay[]> | undefined;

  constructor(private readonly deps: GameSessionDependencies) {}

  /** Picks up the unfinished game, if there is one. */
  async resume(): Promise<void> {
    await this.attempt(async () => {
      const saved = await this.deps.games.loadActive();
      if (saved) await this.advance(Game.fromData(saved));
      else this.state.set({ phase: 'no-game' });
    });
  }

  async startGame(): Promise<void> {
    const { phase } = this.state.get();
    if (phase !== 'no-game' && phase !== 'finished') return;
    this.state.set({ phase: 'loading' });
    const game = Game.start(this.deps.newId(), this.rollOpening());
    await this.attempt(async () => {
      await this.deps.games.saveActive(game.toData());
      await this.advance(game);
    });
  }

  async confirm(play: Play): Promise<void> {
    const current = this.state.get();
    if (current.phase !== 'my-turn') return;
    const { game, position } = current;
    this.state.set({ phase: 'grading', game });
    await this.attempt(() => this.finishMyTurn(game, position, play));
  }

  /** Accepts that I have no legal move. */
  async pass(): Promise<void> {
    const current = this.state.get();
    if (current.phase !== 'cannot-move') return;
    const next = current.game.pass();
    this.state.set({ phase: 'grading', game: next });
    await this.attempt(async () => {
      await this.deps.games.saveActive(next.toData());
      await this.advance(next);
    });
  }

  /** Goes on with the game after feedback. */
  async continue(): Promise<void> {
    const current = this.state.get();
    if (current.phase !== 'feedback') return;
    this.state.set({ phase: 'grading', game: current.game });
    await this.attempt(() => this.advance(current.game));
  }

  /** Starts again from the last saved state. */
  async retry(): Promise<void> {
    if (this.state.get().phase !== 'failed') return;
    this.state.set({ phase: 'loading' });
    await this.resume();
  }

  private async finishMyTurn(game: Game, position: Position, play: Play): Promise<void> {
    const next = game.play(play);
    if (position.isForced) {
      await this.deps.games.saveActive(next.toData());
      await this.advance(next);
      return;
    }
    const graded = await this.deps.analyzer.grade(position, play, this.ranking);
    await this.record(next, graded);
    if (graded.loss >= config.feedback.interruptLoss) this.state.set({ phase: 'feedback', game: next, graded });
    else await this.advance(next);
  }

  private async record(game: Game, graded: GradedPlay): Promise<void> {
    const { clock, mistakes, scheduler } = this.deps;
    const turnIndex = game.turns.length - 1;
    const decision: Decision = {
      ...graded,
      id: `${game.id}:${turnIndex}`,
      gameId: game.id,
      turnIndex,
      decidedAt: clock.now(),
    };
    const isMistake = graded.loss >= config.feedback.mistakeLoss;
    const card = isMistake ? scheduler.cardForMistake(graded, clock.today()) : null;
    await mistakes.recordTurn(game.toData(), decision, card);
  }

  /** Plays on until it is my turn to decide or the game is over. */
  private async advance(start: Game): Promise<void> {
    let game = start;
    for (;;) {
      if (game.result) {
        await this.deps.games.finish({ game: game.toData(), finishedAt: this.deps.clock.now() });
        this.state.set({ phase: 'finished', game });
        return;
      }
      if (!game.dice) {
        game = game.roll(Dice.roll(this.deps.random));
        await this.deps.games.saveActive(game.toData());
      }
      if (game.sideToMove === MY_SIDE) {
        this.awaitMyMove(game);
        return;
      }
      game = await this.playEngineTurn(game);
      await this.deps.games.saveActive(game.toData());
    }
  }

  private awaitMyMove(game: Game): void {
    const { position } = game;
    if (!position || position.legalPlays().length === 0) {
      this.state.set({ phase: 'cannot-move', game });
      return;
    }
    this.ranking = undefined;
    if (!position.isForced) {
      // Work ahead while I think. A failure here shows up when I confirm.
      this.ranking = this.deps.engine.rankPlays(position);
      this.ranking.catch(() => undefined);
    }
    this.state.set({ phase: 'my-turn', game, position });
  }

  private async playEngineTurn(game: Game): Promise<Game> {
    const { position } = game;
    if (!position) throw new Error('The engine has no roll to play');
    this.state.set({ phase: 'engine-turn', game });
    const [ranked] = await Promise.all([
      this.deps.engine.rankPlays(position),
      this.deps.wait(config.play.engineMinThinkMs),
    ]);
    return ranked[0] ? game.play(ranked[0].play) : game.pass();
  }

  private rollOpening(): Record<Side, number> {
    for (;;) {
      const white = rollDie(this.deps.random);
      const black = rollDie(this.deps.random);
      if (white !== black) return { white, black };
    }
  }

  private async attempt(step: () => Promise<void>): Promise<void> {
    try {
      await step();
    } catch (error) {
      this.state.set({ phase: 'failed', message: error instanceof Error ? error.message : String(error) });
    }
  }
}
