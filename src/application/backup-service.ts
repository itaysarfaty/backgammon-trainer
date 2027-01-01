import { z } from 'zod';
import { Game, type GameData } from '../domain/game';
import { Position, type PositionData } from '../domain/position';
import { THEMES } from '../domain/theme';
import type { TrainingData } from './records';
import type { BackupRepository } from './repositories';

const FORMAT = 'backgammon-trainer';
const VERSION = 1;

const whole = z.number().int().nonnegative();
const probability = z.number().min(0).max(1);
const side = z.enum(['white', 'black']);
const dice = z.tuple([whole, whole]).readonly();
const board = z.object({ white: z.array(whole), black: z.array(whole) });
const steps = z.array(z.object({ from: whole, to: whole }));
const theme = z.enum(THEMES);
const position = z.object({ board, side, dice }).refine(loads((data: PositionData) => Position.fromData(data)), 'Impossible position');
const game = z
  .object({
    id: z.string().min(1),
    startBoard: board,
    firstSide: side,
    turns: z.array(z.object({ side, dice, steps })),
    dice: dice.nullable(),
  })
  .refine(loads((data: GameData) => Game.fromData(data)), 'Impossible game');
const evaluatedPlay = z.object({
  steps,
  evaluation: z.object({
    equity: z.number().min(-3).max(3),
    win: probability,
    winGammon: probability,
    winBackgammon: probability,
    loseGammon: probability,
    loseBackgammon: probability,
  }),
});
const decision = z.object({
  id: z.string().min(1),
  gameId: z.string().min(1),
  turnIndex: whole,
  decidedAt: whole,
  position,
  theme,
  played: evaluatedPlay,
  best: evaluatedPlay,
  loss: z.number().min(0).max(6),
});
const card = z.object({
  id: z.string().min(1),
  position,
  theme,
  source: z.enum(['mistake', 'opening', 'variation']),
  schedule: z.object({ stage: whole, dueDay: whole }).nullable(),
  lastSeenDay: whole.nullable(),
});
const backup = z.object({
  format: z.literal(FORMAT),
  version: z.literal(VERSION),
  data: z.object({
    activeGame: game.nullable(),
    finishedGames: z.array(z.object({ game, finishedAt: whole })),
    decisions: z.array(decision),
    cards: z.array(card),
    dailyDrill: z
      .object({ day: whole, items: z.array(z.object({ card, loss: z.number().min(0).nullable() })) })
      .nullable(),
  }),
});

/** Turns all stored data into JSON and back. */
export class BackupService {
  constructor(private readonly repository: BackupRepository) {}

  async export(): Promise<string> {
    return JSON.stringify({ format: FORMAT, version: VERSION, data: await this.repository.readAll() });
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
    if (result.success) return result.data.data;
    const [issue] = result.error.issues;
    const place = issue?.path.join('.') ?? '';
    throw new Error(`This is not a usable backup (${place || 'file'}: ${issue?.message ?? 'unknown problem'}).`);
  }

  /** Replaces everything stored with the backup. */
  async restore(data: TrainingData): Promise<void> {
    await this.repository.replaceAll(data);
  }
}

function loads<T>(load: (data: T) => unknown): (data: T) => boolean {
  return (data) => {
    try {
      load(data);
      return true;
    } catch {
      return false;
    }
  };
}
