import { packCard, type Packed, type PackedCard, packGame, unpackCard, unpackGame } from './packing';
import type { Decision, DrillCard, FinishedGame, TrainingData } from './records';

/** Finished games, their grades and cards, packed. The few that can't be packed are kept as they are. */
export interface PackedData {
  readonly games: readonly Packed[];
  readonly packedCards: readonly PackedCard[];
  readonly finishedGames: readonly FinishedGame[];
  /** Also those of a game that isn't finished. */
  readonly decisions: readonly Decision[];
  readonly cards: readonly DrillCard[];
}

type Records = Pick<TrainingData, 'finishedGames' | 'decisions' | 'cards'>;

export function packData({ finishedGames, decisions, cards }: Records): PackedData {
  const byGame = Map.groupBy(decisions, ({ gameId }) => gameId);
  const games: Packed[] = [];
  const unpackable: FinishedGame[] = [];
  for (const finished of finishedGames) {
    const packed = packGame({ finished, decisions: byGame.get(finished.game.id) ?? [] });
    if (packed) {
      games.push(packed);
      byGame.delete(finished.game.id);
    } else unpackable.push(finished);
  }
  const packedCards = cards.map((card) => ({ card, packed: packCard(card) }));
  return {
    games,
    packedCards: packedCards.flatMap(({ packed }) => packed ?? []),
    finishedGames: unpackable,
    decisions: [...byGame.values()].flat(),
    cards: packedCards.flatMap(({ card, packed }) => (packed ? [] : card)),
  };
}

/** Undoes packData(). Packed games get the names that they are given here. */
export function unpackData(data: PackedData, nameOf: (index: number) => string): Records {
  const games = data.games.map((game, index) => unpackGame(game, nameOf(index)));
  return {
    finishedGames: [...games.map(({ finished }) => finished), ...data.finishedGames],
    decisions: [...games.flatMap(({ decisions }) => decisions), ...data.decisions],
    cards: [...data.packedCards.map(unpackCard), ...data.cards],
  };
}
