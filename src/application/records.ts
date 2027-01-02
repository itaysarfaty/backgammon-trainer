import { z } from 'zod';
import type { Step } from '../domain/board';
import { Game, type GameData } from '../domain/game';
import { LESSONS } from '../domain/lesson';
import { Play } from '../domain/play';
import { Position, type PositionData } from '../domain/position';
import { SIDES } from '../domain/side';
import { THEMES } from '../domain/theme';
import type { Evaluation } from './engine';

/**
 * Everything the app stores and exports. Each record is described once, as a
 * schema that checks imported data, and its type is taken from that schema.
 */

const whole = z.number().int().nonnegative();
const id = z.string().min(1);
const probability = z.number().min(0).max(1);
const loss = z.number().min(0).max(6);
const side = z.enum(SIDES);
const theme = z.enum(THEMES);
/** Left out of records made before there were lessons, and null when a position teaches no one thing. */
const lesson = z.enum(LESSONS).nullable().optional();
const die = z.number().int().min(1).max(6);
const dice = z.tuple([die, die]).readonly();
const board = z.object({ white: z.array(whole), black: z.array(whole) });
const steps = z.array(z.object({ from: whole, to: whole }).readonly()).readonly();

const position: z.ZodType<PositionData> = z
  .object({ board, side, dice })
  .refine(works((data: PositionData) => Position.fromData(data)), 'Impossible position');

const game: z.ZodType<GameData> = z
  .object({
    id,
    startBoard: board,
    firstSide: side,
    turns: z.array(z.object({ side, dice, steps })),
    /** The roll still to be played, if any. */
    dice: dice.nullable(),
  })
  .refine(works((data: GameData) => Game.fromData(data)), 'Impossible game');

const evaluation: z.ZodType<Evaluation> = z.object({
  equity: z.number().min(-3).max(3),
  win: probability,
  winGammon: probability,
  winBackgammon: probability,
  loseGammon: probability,
  loseBackgammon: probability,
});

const evaluatedPlay = z.object({ steps, evaluation }).readonly();

/** One play of mine compared with the engine's best. */
const gradedPlay = z.object({
  position,
  theme,
  lesson,
  played: evaluatedPlay,
  best: evaluatedPlay,
  /** Equity lost against the best play. */
  loss,
});
export type GradedPlay = Readonly<z.infer<typeof gradedPlay>>;

/** A graded play from a game. The game itself may have gone on with a second try. */
const decision = gradedPlay
  .extend({ id, gameId: id, turnIndex: whole, decidedAt: whole })
  .refine(
    works((data: GradedPlay) => [data.played, data.best].map((play) => replay(data.position, play.steps))),
    'Impossible play',
  )
  .readonly();
export type Decision = z.infer<typeof decision>;

/** Each turn of a game has at most one decision: my first try. */
export function decisionId(gameId: string, turnIndex: number): string {
  return `${gameId}:${turnIndex}`;
}

const finishedGame = z.object({ game, finishedAt: whole }).readonly();
export type FinishedGame = z.infer<typeof finishedGame>;

/** A position to drill. */
const drillCard = z
  .object({
    /** The position's key, so that the same mistake is saved only once. */
    id,
    position,
    theme,
    lesson,
    source: z.enum(['mistake', 'opening', 'variation', 'starter']),
    /** The index into the repetition intervals, and the next day. Null until the position has been missed. */
    schedule: z.object({ stage: whole, dueDay: whole }).readonly().nullable(),
    lastSeenDay: whole.nullable(),
    /** What my misses of it have cost so far. Left out of cards made before this was kept. */
    cost: z.number().min(0).optional(),
  })
  .readonly();
export type DrillCard = z.infer<typeof drillCard>;
export type DrillSource = DrillCard['source'];

const dailyDrill = z
  .object({
    day: whole,
    items: z
      .array(
        z
          .object({
            card: drillCard,
            /** A position that teaches the same as the card's, asked in its place. */
            variant: position.optional(),
            /** The loss of my first answer, or null before I answer. */
            loss: loss.nullable(),
            /** The loss when I answered a missed position once more at the end. Left out until then. */
            repeatLoss: loss.optional(),
          })
          .readonly(),
      )
      .readonly(),
  })
  .readonly();
export type DailyDrill = z.infer<typeof dailyDrill>;
export type DailyDrillItem = DailyDrill['items'][number];

export const trainingData = z
  .object({
    activeGame: game.nullable(),
    finishedGames: z.array(finishedGame).readonly(),
    decisions: z.array(decision).readonly(),
    cards: z.array(drillCard).readonly(),
    dailyDrill: dailyDrill.nullable(),
  })
  .readonly();
export type TrainingData = z.infer<typeof trainingData>;

function replay(data: PositionData, taken: readonly Step[]): Play {
  const { board: start, side: mover } = Position.fromData(data);
  return Play.from(start, mover, taken);
}

/** Lets the domain decide: data is good when loading it doesn't throw. */
function works<T>(load: (data: T) => unknown): (data: T) => boolean {
  return (data) => {
    try {
      load(data);
      return true;
    } catch {
      return false;
    }
  };
}
