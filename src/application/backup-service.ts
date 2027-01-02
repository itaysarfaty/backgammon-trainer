import { z } from 'zod';
import { packData, unpackData } from './packed-data';
import { type TrainingData, trainingData } from './records';
import type { TrainingStorage } from './training-storage';

const FORMAT = 'backgammon-trainer';

/** Copies saved before games were packed. They must stay readable. */
const firstVersion = z.object({ format: z.literal(FORMAT), version: z.literal(1), data: trainingData });

const packed = z.base64().transform((text) => Uint8Array.from(atob(text), (character) => character.charCodeAt(0)));

const secondVersion = z.object({
  format: z.literal(FORMAT),
  version: z.literal(2),
  games: z.array(packed),
  packedCards: z.array(z.tuple([packed, packed])),
  /** Whatever isn't packed. */
  data: trainingData,
});

const backup = z.discriminatedUnion('version', [firstVersion, secondVersion]);

/** Turns all stored data into JSON and back. */
export class BackupService {
  constructor(private readonly storage: TrainingStorage) {}

  async export(): Promise<string> {
    const { activeGame, dailyDrill, ...records } = await this.storage.readAll();
    const { games, packedCards, ...others } = packData(records);
    const content: z.input<typeof secondVersion> = {
      format: FORMAT,
      version: 2,
      games: games.map(toText),
      packedCards: packedCards.map(({ key, value }) => [toText(key), toText(value)]),
      data: { activeGame, dailyDrill, finishedGames: [...others.finishedGames], decisions: [...others.decisions], cards: [...others.cards] },
    };
    return JSON.stringify(content);
  }

  /** Checks a backup without storing it. Throws an error meant for the reader. */
  parse(json: string): TrainingData {
    let content: unknown;
    try {
      content = JSON.parse(json);
    } catch {
      throw new Error('This file is not valid JSON.');
    }
    const result = backup.safeParse(content);
    if (!result.success) {
      const [issue] = result.error.issues;
      const place = issue?.path.join('.') ?? '';
      throw new Error(`This is not a usable backup (${place || 'file'}: ${issue?.message ?? 'unknown problem'}).`);
    }
    if (result.data.version === 1) return result.data.data;
    const { games, packedCards, data } = result.data;
    try {
      const cards = packedCards.map(([key, value]) => ({ key, value }));
      // Reading a packed game replays it, so a damaged one fails here or in the checks that every record gets.
      const records = unpackData({ ...data, games, packedCards: cards }, (index) => `saved-${index}`);
      return trainingData.parse({ ...data, ...records });
    } catch {
      throw new Error('This is not a usable backup (a game or drill position in it is damaged).');
    }
  }

  /** Replaces everything stored with the backup. */
  async restore(data: TrainingData): Promise<void> {
    await this.storage.replaceAll(data);
  }
}

function toText(bytes: Uint8Array): string {
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));
}
