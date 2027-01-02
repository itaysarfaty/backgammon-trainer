import { BAR, Board, CHECKERS_PER_SIDE, OFF, opposite, type Step } from '../domain/board';
import { Dice } from '../domain/dice';
import type { Turn } from '../domain/game';
import { without } from '../domain/legal-plays';
import type { Lesson } from '../domain/lesson';
import { Position } from '../domain/position';
import { opponentOf, type Side, SIDES } from '../domain/side';
import type { Theme } from '../domain/theme';
import { DigitReader, DigitWriter } from './digits';
import type { Evaluation } from './engine';
import { MY_SIDE } from './players';
import { type Decision, decisionId, type DrillCard, type DrillSource, type FinishedGame } from './records';

/**
 * The form in which finished games and drill cards are stored, about 50 times smaller than the records themselves.
 *
 * A game is stored as the choices made in it: each step is its place among those that the board allows, and replaying
 * them gives every board. What is packed can only be read by the same rules, in the same order. So never change this
 * format, Board.canStep() or the lists below. Add a new format beside it, and read both.
 */
export type Packed = Uint8Array<ArrayBuffer>;

/** A finished game with its graded plays. */
export interface GameRecord {
  readonly finished: FinishedGame;
  readonly decisions: readonly Decision[];
}

export interface PackedCard {
  /** The card's position, which no other card has. */
  readonly key: Packed;
  readonly value: Packed;
}

/** New names go at the end: what is stored is the place in the list. */
const THEME_CODES: readonly Theme[] = ['opening', 'race', 'bearoff', 'blitz', 'priming', 'holding', 'back game', 'other'];
const LESSON_CODES: readonly (Lesson | null | undefined)[] = [
  undefined, null, 'hit', 'hold fire', 'stay safe', 'be bold', 'pair up', 'run', 'wait', 'take off', 'come home',
];
const SOURCE_CODES: readonly DrillSource[] = ['mistake', 'opening', 'variation', 'starter'];
/** Room for more names than there are. */
const NAMES = 32;
const STAGES = 16;
const DAYS = 2 ** 16;
const COSTS = 2 ** 16;
/** A time in milliseconds is stored in two halves. */
const HALF_TIME = 2 ** 24;
const ROLLS = Dice.all();

/** How a move is graded: the best one, or another one whose loss is or isn't the difference of the two equities. */
const BEST = 0;
const WORSE = 1;
const WORSE_BY = 2;
const GRADES = 3;

/**
 * Packs a game with its graded plays. Returns null if anything but the times of single plays would be lost, as with a
 * game that doesn't begin at the start or has no end. The caller then has to keep the records themselves.
 */
export function packGame(record: GameRecord): Packed | null {
  return packed(
    () => writeGame(record),
    (bytes) => sameData(withoutTimes(unpackGame(bytes, record.finished.game.id)), withoutTimes(record)),
  );
}

export function unpackGame(bytes: Uint8Array, id: string): GameRecord {
  const reader = new DigitReader(bytes);
  const finishedAt = reader.get(HALF_TIME) * HALF_TIME + reader.get(HALF_TIME);
  const firstSide: Side = reader.get(2) === 0 ? 'white' : 'black';
  const turns: Turn[] = [];
  const grades: Omit<Decision, 'id' | 'gameId' | 'decidedAt'>[] = [];
  let board = Board.initial();
  let side = firstSide;
  for (let left = reader.getSmall(); left > 0; left--) {
    const dice = at(ROLLS, reader.get(ROLLS.length));
    const { steps, result } = readSteps(reader, board, side, dice);
    if (side === MY_SIDE && reader.get(2) === 1) {
      grades.push({ turnIndex: turns.length, ...readGrade(reader, new Position(board, side, dice), steps) });
    }
    turns.push({ side, dice: dice.toData(), steps });
    board = result;
    side = opponentOf(side);
  }
  // Damaged data hardly ever replays to a game that ends.
  if (!SIDES.some((each) => board.isFinished(each))) throw new Error('This game has no end');
  const game = { id, startBoard: Board.initial().toData(), firstSide, turns, dice: null };
  return {
    finished: { game, finishedAt },
    // The times only put plays in order: those of a game come one after the other, and end when it does.
    decisions: grades.map((grade) => ({
      ...grade,
      id: decisionId(id, grade.turnIndex),
      gameId: id,
      decidedAt: Math.max(0, finishedAt - turns.length + grade.turnIndex),
    })),
  };
}

function writeGame({ finished: { game, finishedAt }, decisions }: GameRecord): Packed {
  const writer = new DigitWriter();
  writer.put(Math.floor(finishedAt / HALF_TIME), HALF_TIME);
  writer.put(finishedAt % HALF_TIME, HALF_TIME);
  writer.put(game.firstSide === 'white' ? 0 : 1, 2);
  writer.putSmall(game.turns.length);
  const byTurn = new Map(decisions.map((decision) => [decision.turnIndex, decision]));
  let board = Board.fromData(game.startBoard);
  for (const [index, { side, dice: data, steps }] of game.turns.entries()) {
    const dice = new Dice(...data);
    writer.put(
      ROLLS.findIndex((roll) => roll.equals(dice)),
      ROLLS.length,
    );
    writeSteps(writer, board, side, dice, steps);
    if (side === MY_SIDE) {
      const decision = byTurn.get(index);
      writer.put(decision ? 1 : 0, 2);
      if (decision) writeGrade(writer, new Position(board, side, dice), steps, decision);
    }
    board = steps.reduce((current, step) => current.step(side, step), board);
  }
  return writer.toBytes();
}

/** A grade, next to the steps with which the game went on: after a clue, they can differ from my first try. */
function writeGrade(writer: DigitWriter, { board, side, dice }: Position, taken: readonly Step[], grade: Decision): void {
  const { theme, lesson, played, best, loss } = grade;
  writeName(writer, THEME_CODES, theme);
  writeName(writer, LESSON_CODES, lesson);
  const isTaken = sameData(played.steps, taken);
  writer.put(isTaken ? 0 : 1, 2);
  if (!isTaken) writeSteps(writer, board, side, dice, played.steps);
  writeEvaluation(writer, played.evaluation, EVEN);
  const isBest = loss === 0 && sameData(played, best);
  const isDifference = loss === lossBetween(played.evaluation, best.evaluation);
  const kind = isBest ? BEST : isDifference ? WORSE : WORSE_BY;
  writer.put(kind, GRADES);
  if (kind === WORSE_BY) writer.putSmall(toThousandths(loss));
  if (kind === BEST) return;
  writeSteps(writer, board, side, dice, best.steps);
  writeEvaluation(writer, best.evaluation, played.evaluation);
}

function readGrade(reader: DigitReader, position: Position, taken: readonly Step[]) {
  const { board, side, dice } = position;
  const theme = at(THEME_CODES, reader.get(NAMES));
  const lesson = LESSON_CODES[reader.get(NAMES)];
  const steps = reader.get(2) === 0 ? taken : readSteps(reader, board, side, dice).steps;
  const played = { steps, evaluation: readEvaluation(reader, EVEN) };
  const shared = { position: position.toData(), theme, ...(lesson !== undefined && { lesson }), played };
  const kind = reader.get(GRADES);
  if (kind === BEST) return { ...shared, best: played, loss: 0 };
  const loss = kind === WORSE_BY ? reader.getSmall() / 1000 : null;
  const best = {
    steps: readSteps(reader, board, side, dice).steps,
    evaluation: readEvaluation(reader, played.evaluation),
  };
  return { ...shared, best, loss: loss ?? lossBetween(played.evaluation, best.evaluation) };
}

interface Option extends Step {
  readonly die: number;
}

/** The steps that the board allows with the remaining dice, in a fixed order. A turn goes on until there are none. */
function optionsOn(board: Board, side: Side, remaining: readonly number[]): Option[] {
  const points = board.occupiedPoints(side);
  return remaining
    .filter((die, index) => remaining.indexOf(die) === index)
    .flatMap((die) =>
      points
        .filter((from) => board.canStep(side, from, die))
        .map((from) => ({ from, to: Math.max(OFF, from - die), die })),
    );
}

function writeSteps(writer: DigitWriter, board: Board, side: Side, dice: Dice, steps: readonly Step[]): void {
  const choices = findChoices(board, side, dice.pips, steps);
  if (!choices) throw new Error('The rules do not allow these steps');
  for (const { index, count } of choices) writer.put(index, count);
}

interface Choice {
  readonly index: number;
  readonly count: number;
}

/** Two dice can take a checker off from the same point, and the wrong one may leave the rest impossible. */
function findChoices(board: Board, side: Side, remaining: readonly number[], steps: readonly Step[]): Choice[] | null {
  const options = optionsOn(board, side, remaining);
  const [next, ...later] = steps;
  if (!next) return options.length === 0 ? [] : null;
  for (const [index, option] of options.entries()) {
    if (option.from !== next.from || option.to !== next.to) continue;
    const rest = findChoices(board.step(side, next), side, without(remaining, option.die), later);
    if (rest) return [{ index, count: options.length }, ...rest];
  }
  return null;
}

function readSteps(reader: DigitReader, start: Board, side: Side, dice: Dice): { steps: Step[]; result: Board } {
  const steps: Step[] = [];
  let result = start;
  let remaining = dice.pips;
  for (;;) {
    const options = optionsOn(result, side, remaining);
    if (options.length === 0) return { steps, result };
    const { from, to, die } = at(options, reader.get(options.length));
    steps.push({ from, to });
    result = result.step(side, { from, to });
    remaining = without(remaining, die);
  }
}

const EVEN: Evaluation = { equity: 0, win: 0.5, winGammon: 0, winBackgammon: 0, loseGammon: 0, loseBackgammon: 0 };

/** The engine gives three decimals. Two plays of one position have similar chances, so the second is a small change. */
function writeEvaluation(writer: DigitWriter, evaluation: Evaluation, near: Evaluation): void {
  for (const chance of CHANCES) {
    writer.putSigned(toThousandths(evaluation[chance]) - toThousandths(near[chance]));
  }
  // The equity follows from the chances, except for rounding.
  writer.putSigned(toThousandths(evaluation.equity) - equityOf(evaluation));
}

function readEvaluation(reader: DigitReader, near: Evaluation): Evaluation {
  const chanceOf = (chance: (typeof CHANCES)[number]) => (toThousandths(near[chance]) + reader.getSigned()) / 1000;
  const chances = {
    win: chanceOf('win'),
    winGammon: chanceOf('winGammon'),
    winBackgammon: chanceOf('winBackgammon'),
    loseGammon: chanceOf('loseGammon'),
    loseBackgammon: chanceOf('loseBackgammon'),
  };
  return { equity: (equityOf(chances) + reader.getSigned()) / 1000, ...chances };
}

const CHANCES = ['win', 'winGammon', 'winBackgammon', 'loseGammon', 'loseBackgammon'] as const;

function equityOf(chances: Omit<Evaluation, 'equity'>): number {
  const { win, winGammon, winBackgammon, loseGammon, loseBackgammon } = chances;
  return toThousandths(2 * win - 1 + winGammon + winBackgammon - loseGammon - loseBackgammon);
}

function lossBetween(played: Evaluation, best: Evaluation): number {
  return Math.max(0, toThousandths(best.equity - played.equity)) / 1000;
}

function toThousandths(value: number): number {
  return Math.round(value * 1000);
}

/** Packs a card. Returns null if anything would be lost. */
export function packCard(card: DrillCard): PackedCard | null {
  return packed(
    () => ({ key: writePosition(Position.fromData(card.position)), value: writeCard(card) }),
    (written) => sameData(unpackCard(written), { ...card, ...(card.cost !== undefined && { cost: roundCost(card.cost) }) }),
  );
}

export function unpackCard({ key, value }: { readonly key: Uint8Array; readonly value: Uint8Array }): DrillCard {
  const position = readPosition(new DigitReader(key));
  const reader = new DigitReader(value);
  const theme = at(THEME_CODES, reader.get(NAMES));
  const lesson = LESSON_CODES[reader.get(NAMES)];
  const source = at(SOURCE_CODES, reader.get(NAMES));
  const schedule = reader.get(2) === 1 ? { stage: reader.get(STAGES), dueDay: reader.get(DAYS) } : null;
  const lastSeenDay = reader.get(2) === 1 ? reader.get(DAYS) : null;
  const cost = reader.get(2) === 1 ? reader.get(COSTS) / 1000 : undefined;
  return {
    id: position.key,
    position: position.toData(),
    theme,
    ...(lesson !== undefined && { lesson }),
    source,
    schedule,
    lastSeenDay,
    ...(cost !== undefined && { cost }),
  };
}

function writeCard({ theme, lesson, source, schedule, lastSeenDay, cost }: DrillCard): Packed {
  const writer = new DigitWriter();
  writeName(writer, THEME_CODES, theme);
  writeName(writer, LESSON_CODES, lesson);
  writeName(writer, SOURCE_CODES, source);
  writer.put(schedule ? 1 : 0, 2);
  if (schedule) {
    writer.put(schedule.stage, STAGES);
    writer.put(schedule.dueDay, DAYS);
  }
  writer.put(lastSeenDay === null ? 0 : 1, 2);
  if (lastSeenDay !== null) writer.put(lastSeenDay, DAYS);
  writer.put(cost === undefined ? 0 : 1, 2);
  if (cost !== undefined) writer.put(toThousandths(cost), COSTS);
  return writer.toBytes();
}

/** Costs are sums of losses with three decimals. This removes floating point noise. */
function roundCost(cost: number): number {
  return toThousandths(cost) / 1000;
}

/** Who holds each point of the side to move, and with how many of the checkers not placed yet. */
function writePosition({ board, side, dice }: Position): Packed {
  const writer = new DigitWriter();
  const other = opponentOf(side);
  writer.put(side === 'white' ? 0 : 1, 2);
  writer.put(
    ROLLS.findIndex((roll) => roll.equals(dice)),
    ROLLS.length,
  );
  writer.put(board.count(side, BAR), CHECKERS_PER_SIDE + 1);
  writer.put(board.count(other, BAR), CHECKERS_PER_SIDE + 1);
  for (let point = 1; point < BAR; point++) {
    const mine = board.count(side, point);
    const theirs = board.count(other, opposite(point));
    writer.put(mine > 0 ? 1 : theirs > 0 ? 2 : 0, 3);
    if (mine + theirs > 0) writer.putSmall(mine + theirs - 1);
  }
  return writer.toBytes();
}

function readPosition(reader: DigitReader): Position {
  const side = reader.get(2) === 0 ? 'white' : 'black';
  const dice = at(ROLLS, reader.get(ROLLS.length));
  const mine: Record<number, number> = { [BAR]: reader.get(CHECKERS_PER_SIDE + 1) };
  const theirs: Record<number, number> = { [BAR]: reader.get(CHECKERS_PER_SIDE + 1) };
  for (let point = 1; point < BAR; point++) {
    const holder = reader.get(3);
    if (holder === 1) mine[point] = reader.getSmall() + 1;
    if (holder === 2) theirs[opposite(point)] = reader.getSmall() + 1;
  }
  return new Position(side === 'white' ? Board.of(mine, theirs) : Board.of(theirs, mine), side, dice);
}

function writeName<T>(writer: DigitWriter, codes: readonly T[], name: T): void {
  writer.put(codes.indexOf(name), NAMES);
}

/** Data that can't be written, or that reads back differently, isn't packed. */
function packed<T>(write: () => T, isComplete: (written: T) => boolean): T | null {
  try {
    const written = write();
    return isComplete(written) ? written : null;
  } catch {
    return null;
  }
}

function withoutTimes({ finished, decisions }: GameRecord) {
  const inOrder = decisions.toSorted((a, b) => a.turnIndex - b.turnIndex);
  return { finished, decisions: inOrder.map((decision) => ({ ...decision, decidedAt: 0 })) };
}

/** Whether two pieces of plain data are the same. A field that is undefined counts as left out. */
function sameData(one: unknown, other: unknown): boolean {
  if (typeof one !== 'object' || typeof other !== 'object' || !one || !other) return one === other;
  const fields = new Set([...Object.keys(one), ...Object.keys(other)]);
  return [...fields].every((field) => sameData(Reflect.get(one, field), Reflect.get(other, field)));
}

function at<T>(list: readonly T[], index: number): T {
  const item = list[index];
  if (item === undefined) throw new Error('This data was not packed by these rules');
  return item;
}
