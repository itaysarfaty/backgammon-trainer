import type { GameData } from '../domain/game';
import { GameSession, type GameSessionDependencies, type GameStorage } from './game-session';
import type { Decision } from './records';
import { Store } from './store';

export interface ReplayedMistake {
  /** The finished game, and which of its mistakes it is on Review. */
  readonly gameId: string;
  readonly index: number;
  readonly session: GameSession;
}

/**
 * Plays on from a mistake in a finished game, to see where another move leads. It is a game like any other, with the
 * same clue and second try, but it's kept in memory only and counts for nothing.
 */
export class PlayOn {
  /** The mistake that I'm playing on from. It stays while I look at other screens. */
  readonly current = new Store<ReplayedMistake | null>(null);

  constructor(private readonly deps: Omit<GameSessionDependencies, 'storage'>) {}

  start(game: GameData, mistake: Decision, index: number): void {
    const session = new GameSession({
      ...this.deps,
      storage: memoryStorage(gameBefore(game, mistake, this.deps.newId())),
    });
    this.current.set({ gameId: game.id, index, session });
    void session.resume();
  }

  stop(): void {
    this.current.set(null);
  }

  /** Called when its screen goes away. A game that is over isn't shown again. */
  leave(): void {
    if (this.current.get()?.session.state.get().phase === 'finished') this.stop();
  }
}

/** The game as it was when I had to decide, with the turns that led there and the same roll. */
function gameBefore(game: GameData, { turnIndex, position }: Decision, id: string): GameData {
  return { ...game, id, turns: game.turns.slice(0, turnIndex), dice: position.dice };
}

/** Holds one game, and my first tries in it, which a session needs to go on after a failure. */
function memoryStorage(start: GameData): GameStorage {
  let game: GameData | null = start;
  const firstTries = new Map<string, Decision>();
  const save = (changed: GameData | null) => {
    game = changed;
    return Promise.resolve();
  };
  return {
    loadActiveGame: () => Promise.resolve(game),
    saveActiveGame: save,
    recordTurn: (changed, decision) => {
      firstTries.set(decision.id, decision);
      return save(changed);
    },
    loadDecision: (id) => Promise.resolve(firstTries.get(id) ?? null),
    finishGame: () => save(null),
  };
}
