import { z } from 'zod';
import type { BackgammonEngine, Evaluation, RankedPlay } from '../../application/engine';
import { BAR, type Board, OFF } from '../../domain/board';
import { Play } from '../../domain/play';
import type { Position } from '../../domain/position';
import { opponentOf, type Side } from '../../domain/side';
import type { EngineTransport } from './transport';

/** The engine reports a two-ply search as 3 plies, counting the play itself. */
const FULL_DEPTH = 3;

const evaluationSchema = z.object({
  eq: z.number(),
  info: z.object({ plies: z.number() }),
  probability: z.object({
    win: z.number(),
    winG: z.number(),
    winBG: z.number(),
    loseG: z.number(),
    loseBG: z.number(),
  }),
});
const movesSchema = z.array(
  z.object({
    play: z.array(z.object({ from: z.string(), to: z.string() })),
    evaluation: evaluationSchema,
  }),
);

/**
 * GNU Backgammon through bgweb-api's JSON interface, described in
 * docs/engine.md. The side to move is always sent as "x".
 */
export class GnubgEngine implements BackgammonEngine {
  constructor(private readonly transport: EngineTransport) {}

  async load(): Promise<void> {
    await this.transport.request('load', '');
  }

  async rankPlays({ board, side, dice }: Position): Promise<readonly RankedPlay[]> {
    const input = { ...boardInput(board, side), dice: dice.toData(), 'score-moves': true };
    const moves = movesSchema.parse(await this.request('rank', input));
    const ranked = moves.map(({ play, evaluation }) => ({
      play: Play.from(
        board,
        side,
        play.map(({ from, to }) => ({ from: parsePoint(from), to: parsePoint(to) })),
      ),
      evaluation: toEvaluation(evaluation),
      isFullDepth: evaluation.info.plies >= FULL_DEPTH,
    }));
    // The engine sorts all plays together, so the rough guess for a play that it
    // dropped early can beat the plays that it searched. Those go first.
    return ranked.sort((a, b) => Number(b.isFullDepth) - Number(a.isFullDepth));
  }

  async evaluateResult({ side, dice }: Position, result: Board): Promise<Evaluation> {
    const input = { ...boardInput(result, side), dice: dice.toData() };
    return toEvaluation(evaluationSchema.parse(await this.request('evaluate', input)));
  }

  private async request(method: 'rank' | 'evaluate', input: object): Promise<unknown> {
    const output: unknown = JSON.parse(await this.transport.request(method, JSON.stringify(input)));
    const failure = z.object({ error: z.string() }).safeParse(output);
    if (failure.success) throw new Error(`The engine rejected the position: ${failure.data.error}`);
    return output;
  }
}

function boardInput(board: Board, side: Side) {
  return {
    board: { x: pointsInput(board, side), o: pointsInput(board, opponentOf(side)) },
    player: 'x',
    cubeful: false,
  };
}

/** Each side's checkers by its own point numbers, as our boards store them too. */
function pointsInput(board: Board, side: Side): Record<string, number> {
  return Object.fromEntries(
    board.occupiedPoints(side).map((point) => [point === BAR ? 'bar' : point, board.count(side, point)]),
  );
}

function parsePoint(name: string): number {
  if (name === 'bar') return BAR;
  return name === 'off' ? OFF : Number(name);
}

function toEvaluation({ eq, probability }: z.infer<typeof evaluationSchema>): Evaluation {
  return {
    equity: eq,
    win: probability.win,
    winGammon: probability.winG,
    winBackgammon: probability.winBG,
    loseGammon: probability.loseG,
    loseBackgammon: probability.loseBG,
  };
}
