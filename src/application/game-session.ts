import { config } from '../config';
import { BAR, type Board, type Step } from '../domain/board';
import { Dice } from '../domain/dice';
import { Game } from '../domain/game';
import { Play, stepsByChecker } from '../domain/play';
import type { Position } from '../domain/position';
import type { RandomSource } from '../domain/random';
import type { Side } from '../domain/side';
import type { Clock } from './clock';
import type { DrillScheduler } from './drill-scheduler';
import type { BackgammonEngine } from './engine';
import { isMistake, type MistakeAnalyzer } from './mistake-analyzer';
import { MY_SIDE } from './players';
import { type Decision, decisionId, type GradedPlay } from './records';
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
  | {
      readonly phase: 'my-turn';
      readonly game: Game;
      readonly position: Position;
      /** Set after a costly mistake, when I get a hint and can try once more or keep my move. */
      readonly firstTry: GradedPlay | null;
    }
  | { readonly phase: 'cannot-move' | 'grading' | 'finished'; readonly game: Game }
  /** The computer's roll, before it moves or when it can't. */
  | { readonly phase: 'engine-roll'; readonly game: Game; readonly canMove: boolean }
  | { readonly phase: 'engine-move'; readonly game: Game; readonly move: CheckerMove }
  | { readonly phase: 'feedback'; readonly game: Game; readonly graded: GradedPlay; readonly attempt: 'first' | 'second' }
  | FailedState;

/** What a game reads and saves. */
export type GameStorage = Pick<
  TrainingStorage,
  'loadActiveGame' | 'saveActiveGame' | 'recordTurn' | 'finishGame' | 'loadDecision'
>;

export interface GameSessionDependencies {
  readonly engine: BackgammonEngine;
  readonly analyzer: MistakeAnalyzer;
  readonly scheduler: DrillScheduler;
  readonly storage: GameStorage;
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
      if (!saved) {
        this.state.set({ phase: 'no-game' });
        return;
      }
      const game = Game.fromData(saved);
      // A decision about the roll that is still to be played means that I was on my second try.
      const firstTry = game.dice && (await this.deps.storage.loadDecision(decisionId(game.id, game.turns.length)));
      await this.advance(game, firstTry);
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
    await runStep(this.state, () =>
      current.firstTry ? this.finishSecondTry(next, current.position, play) : this.finishMyTurn(current, next, play),
    );
  }

  /** Goes on with the move of my first try, without trying again. */
  async keepFirstTry(): Promise<void> {
    const current = this.state.get();
    if (current.phase !== 'my-turn' || !current.firstTry) return;
    const { game, position, firstTry } = current;
    const next = game.play(Play.from(position.board, position.side, firstTry.played.steps));
    this.state.set({ phase: 'grading', game: next });
    await runStep(this.state, () => this.explain(next, firstTry, 'first'));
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

  private async finishMyTurn(
    { game, position }: { game: Game; position: Position },
    next: Game,
    play: Play,
  ): Promise<void> {
    if (position.isForced) {
      await this.deps.storage.saveActiveGame(next.toData());
      await this.advance(next);
      return;
    }
    const graded = await this.deps.analyzer.grade(position, play);
    if (graded.loss < config.feedback.interruptLoss) {
      await this.record(next, game.turns.length, graded);
      await this.advance(next);
      return;
    }
    // Only the first try counts, and it is saved at once, so closing the app doesn't undo it. The game waits before it.
    await this.record(game, game.turns.length, graded);
    this.state.set({ phase: 'my-turn', game, position, firstTry: graded });
  }

  private async finishSecondTry(next: Game, position: Position, play: Play): Promise<void> {
    await this.explain(next, await this.deps.analyzer.grade(position, play), 'second');
  }

  /** Goes on to the game after my move, and compares the move with the best one. */
  private async explain(next: Game, graded: GradedPlay, attempt: 'first' | 'second'): Promise<void> {
    await this.deps.storage.saveActiveGame(next.toData());
    this.state.set({ phase: 'feedback', game: next, graded, attempt });
  }

  /** Saves my decision, together with where the game goes on. */
  private async record(game: Game, turnIndex: number, graded: GradedPlay): Promise<void> {
    const { clock, storage, scheduler } = this.deps;
    const decision: Decision = {
      ...graded,
      id: decisionId(game.id, turnIndex),
      gameId: game.id,
      turnIndex,
      decidedAt: clock.now(),
    };
    const card = isMistake(graded.loss) ? scheduler.cardForMistake(graded, clock.today()) : null;
    await storage.recordTurn(game.toData(), decision, card);
  }

  /** Plays on until it is my turn to decide or the game is over. */
  private async advance(start: Game, firstTry: GradedPlay | null = null): Promise<void> {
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
        this.awaitMyMove(game, firstTry);
        return;
      }
      game = await this.playEngineTurn(game);
    }
  }

  private awaitMyMove(game: Game, firstTry: GradedPlay | null): void {
    const { position } = game;
    if (!position || position.legalPlays().length === 0) {
      this.state.set({ phase: 'cannot-move', game });
      return;
    }
    if (!position.isForced) this.deps.analyzer.prepare(position);
    this.state.set({ phase: 'my-turn', game, position, firstTry });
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
