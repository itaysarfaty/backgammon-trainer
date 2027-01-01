import { config } from '../config';
import { BAR, type Board, type Step } from '../domain/board';
import { Dice } from '../domain/dice';
import { Game } from '../domain/game';
import { type Play, stepsByChecker } from '../domain/play';
import type { Position } from '../domain/position';
import type { RandomSource } from '../domain/random';
import type { Side } from '../domain/side';
import type { Clock } from './clock';
import type { DrillScheduler } from './drill-scheduler';
import type { BackgammonEngine } from './engine';
import { isMistake, type MistakeAnalyzer } from './mistake-analyzer';
import { MY_SIDE } from './players';
import type { Decision, GradedPlay } from './records';
import { type FailedState, runStep, Store } from './store';
import type { TrainingStorage } from './training-storage';

/** One checker on its way, with the board before and after. */
export interface CheckerMove {
  readonly side: Side;
  readonly steps: readonly Step[];
  readonly before: Board;
  readonly after: Board;
}

export type GameState =
  | { readonly phase: 'loading' | 'no-game' }
  | { readonly phase: 'my-turn'; readonly game: Game; readonly position: Position }
  | { readonly phase: 'cannot-move' | 'grading' | 'finished'; readonly game: Game }
  /** The computer's roll, before it moves or when it can't. */
  | { readonly phase: 'engine-roll'; readonly game: Game; readonly canMove: boolean }
  | { readonly phase: 'engine-move'; readonly game: Game; readonly move: CheckerMove }
  | { readonly phase: 'feedback'; readonly game: Game; readonly graded: GradedPlay }
  | FailedState;

export interface GameSessionDependencies {
  readonly engine: BackgammonEngine;
  readonly analyzer: MistakeAnalyzer;
  readonly scheduler: DrillScheduler;
  readonly storage: TrainingStorage;
  readonly random: RandomSource;
  readonly clock: Clock;
  readonly newId: () => string;
  readonly wait: (milliseconds: number) => Promise<void>;
}

/** Runs a game against the engine, saving after every change so that it can be resumed. */
export class GameSession {
  readonly state = new Store<GameState>({ phase: 'loading' });

  constructor(private readonly deps: GameSessionDependencies) {}

  /** Picks up the unfinished game, if there is one. */
  async resume(): Promise<void> {
    await runStep(this.state, async () => {
      const saved = await this.deps.storage.loadActiveGame();
      if (saved) await this.advance(Game.fromData(saved));
      else this.state.set({ phase: 'no-game' });
    });
  }

  async startGame(): Promise<void> {
    const { phase } = this.state.get();
    if (phase !== 'no-game' && phase !== 'finished') return;
    this.state.set({ phase: 'loading' });
    const game = Game.start(this.deps.newId(), Dice.rollOpening(this.deps.random));
    await runStep(this.state, async () => {
      await this.deps.storage.saveActiveGame(game.toData());
      await this.advance(game);
    });
  }

  async confirm(play: Play): Promise<void> {
    const current = this.state.get();
    if (current.phase !== 'my-turn') return;
    const next = current.game.play(play);
    this.state.set({ phase: 'grading', game: next });
    await runStep(this.state, () => this.finishMyTurn(next, current.position, play));
  }

  /** Accepts that I have no legal move. */
  async pass(): Promise<void> {
    const current = this.state.get();
    if (current.phase !== 'cannot-move') return;
    const next = current.game.pass();
    this.state.set({ phase: 'grading', game: next });
    await runStep(this.state, async () => {
      await this.deps.storage.saveActiveGame(next.toData());
      await this.advance(next);
    });
  }

  /** Goes on with the game after feedback. */
  async continue(): Promise<void> {
    const current = this.state.get();
    if (current.phase !== 'feedback') return;
    this.state.set({ phase: 'grading', game: current.game });
    await runStep(this.state, () => this.advance(current.game));
  }

  /** Starts again from the last saved state. */
  async retry(): Promise<void> {
    if (this.state.get().phase !== 'failed') return;
    this.state.set({ phase: 'loading' });
    await this.resume();
  }

  private async finishMyTurn(next: Game, position: Position, play: Play): Promise<void> {
    if (position.isForced) {
      await this.deps.storage.saveActiveGame(next.toData());
      await this.advance(next);
      return;
    }
    const graded = await this.deps.analyzer.grade(position, play);
    await this.record(next, graded);
    if (graded.loss >= config.feedback.interruptLoss) this.state.set({ phase: 'feedback', game: next, graded });
    else await this.advance(next);
  }

  private async record(game: Game, graded: GradedPlay): Promise<void> {
    const { clock, storage, scheduler } = this.deps;
    const turnIndex = game.turns.length - 1;
    const decision: Decision = {
      ...graded,
      id: `${game.id}:${turnIndex}`,
      gameId: game.id,
      turnIndex,
      decidedAt: clock.now(),
    };
    const card = isMistake(graded.loss) ? scheduler.cardForMistake(graded, clock.today()) : null;
    await storage.recordTurn(game.toData(), decision, card);
  }

  /** Plays on until it is my turn to decide or the game is over. */
  private async advance(start: Game): Promise<void> {
    let game = start;
    for (;;) {
      if (game.result) {
        await this.deps.storage.finishGame({ game: game.toData(), finishedAt: this.deps.clock.now() });
        this.state.set({ phase: 'finished', game });
        return;
      }
      if (!game.dice) {
        game = game.roll(Dice.roll(this.deps.random));
        await this.deps.storage.saveActiveGame(game.toData());
      }
      if (game.sideToMove === MY_SIDE) {
        this.awaitMyMove(game);
        return;
      }
      game = await this.playEngineTurn(game);
    }
  }

  private awaitMyMove(game: Game): void {
    const { position } = game;
    if (!position || position.legalPlays().length === 0) {
      this.state.set({ phase: 'cannot-move', game });
      return;
    }
    if (!position.isForced) this.deps.analyzer.prepare(position);
    this.state.set({ phase: 'my-turn', game, position });
  }

  private async playEngineTurn(game: Game): Promise<Game> {
    const { position } = game;
    if (!position) throw new Error('The engine has no roll to play');
    const { showRollMs, afterHitMs } = config.play;
    this.state.set({ phase: 'engine-roll', game, canMove: true });
    const [ranked] = await Promise.all([this.deps.engine.rankPlays(position), this.deps.wait(showRollMs)]);
    const play = ranked[0]?.play;
    const next = play ? game.play(play) : game.pass();
    await this.deps.storage.saveActiveGame(next.toData());
    if (play) await this.showEnginePlay(game, play);
    else {
      this.state.set({ phase: 'engine-roll', game, canMove: false });
      await this.deps.wait(afterHitMs);
    }
    return next;
  }

  /** Moves the computer's checkers one at a time, resting longer when one of mine is hit. */
  private async showEnginePlay(game: Game, play: Play): Promise<void> {
    for (const move of movesByChecker(game.board, game.sideToMove, play.steps)) {
      this.state.set({ phase: 'engine-move', game, move });
      await this.deps.wait(showTimeOf(move));
    }
  }
}

/** A turn as it is shown, one checker after the other. */
export function movesByChecker(board: Board, side: Side, steps: readonly Step[]): CheckerMove[] {
  let before = board;
  return stepsByChecker(steps).map((taken) => {
    const after = taken.reduce((current, step) => current.step(side, step), before);
    const move = { side, steps: taken, before, after };
    before = after;
    return move;
  });
}

/** How long a move of the computer stays on the screen: longer when it hits. */
export function showTimeOf({ before, after }: CheckerMove): number {
  const { slideMs, afterMoveMs, afterHitMs } = config.play;
  return slideMs + (countHits(before, after) > 0 ? afterHitMs : afterMoveMs);
}

/** How many of my checkers went to the bar between two boards. */
export function countHits(before: Board, after: Board): number {
  return after.count(MY_SIDE, BAR) - before.count(MY_SIDE, BAR);
}
