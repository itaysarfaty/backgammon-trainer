import { config } from '../config';
import { followsLesson, type Lesson } from '../domain/lesson';
import { Position } from '../domain/position';
import { randomInt, type RandomSource, shuffled } from '../domain/random';
import type { Topic } from './advice';
import type { Clock } from './clock';
import type { DrillStorage } from './drill-replay';
import { type BuiltInCard, type DrillScheduler, isDue } from './drill-scheduler';
import { DrillSession, type DrillSessionDependencies } from './drill-session';
import { isSituation } from './progress-report';
import type { DailyDrill, DrillCard } from './records';
import type { Skill } from './skills';
import { Store } from './store';
import type { TrainingStorage } from './training-storage';

/** The lessons of the boards that call for a skill, and of those that are mixed in because they don't. */
interface Mix {
  readonly calls: readonly Lesson[];
  readonly others: readonly Lesson[];
}

/** For starting there are only the opening rolls, and some of them make a pair and others can't. */
const MIXES: Record<Exclude<Skill, 'starting'>, Mix> = {
  pairs: { calls: ['pair up'], others: ['hit', 'run'] },
  capturing: { calls: ['hit'], others: ['hold fire'] },
  leaving: { calls: ['run'], others: ['wait'] },
  finishing: { calls: ['take off', 'come home'], others: ['stay safe'] },
};

interface PracticeDependencies extends Omit<DrillSessionDependencies, 'storage' | 'isPractice'> {
  readonly storage: Pick<TrainingStorage, 'listCards' | 'listDecisions' | 'loadDailyDrill' | 'saveCard'>;
  readonly random: RandomSource;
  readonly clock: Clock;
  readonly scheduler: DrillScheduler;
}

export interface PracticeRound {
  readonly topic: Topic;
  readonly session: DrillSession;
}

/**
 * Short rounds on one topic, as often as I like. A round is kept in memory only. What outlives it are the cards of its
 * boards, so that those I missed come back in the daily drill, which a round otherwise leaves alone.
 */
export class Practice {
  /** The round that I'm in. It stays while I look at other screens. */
  readonly round = new Store<PracticeRound | null>(null);
  /** When each board was last asked since the app started, counted in rounds. */
  private readonly askedIn = new Map<string, number>();
  private rounds = 0;

  constructor(private readonly deps: PracticeDependencies) {}

  /** Whether there are enough boards on a topic, for this round and for a different one after it. */
  async canStart(topic: Topic): Promise<boolean> {
    const all = groupsFor(topic, this.deps.scheduler.builtIn([]));
    const { boardsPerRound, minBoards } = config.practice;
    if (all.flat().length < minBoards) return false;
    const open = await this.openGroups(topic);
    const most = open.length === 1 ? boardsPerRound : Math.ceil(boardsPerRound / 2);
    return open.every((group) => group.length >= most);
  }

  start(topic: Topic): void {
    const { storage, ...deps } = this.deps;
    const session = new DrillSession({
      ...deps,
      storage: roundStorage(storage, () => this.pick(topic)),
      isPractice: true,
    });
    this.round.set({ topic, session });
  }

  stop(): void {
    this.round.set(null);
  }

  /** Called when its screen goes away. A round that is over isn't shown again. */
  leave(): void {
    const phase = this.round.get()?.session.state.get().phase;
    if (phase === 'done' || phase === 'failed') this.stop();
  }

  private async pick(topic: Topic): Promise<DailyDrill> {
    const { random, clock } = this.deps;
    const { boardsPerRound } = config.practice;
    const groups = await this.openGroups(topic);
    // Two or three of five, so that counting them gives nothing away.
    const first = groups.length === 1 ? boardsPerRound : Math.floor(boardsPerRound / 2) + randomInt(random, 2);
    const picked = groups.flatMap((group, index) => group.slice(0, index === 0 ? first : boardsPerRound - first));
    if (picked.length < boardsPerRound) throw new Error('There are not enough boards for this');
    this.rounds++;
    for (const { id } of picked) this.askedIn.set(id, this.rounds);
    return { day: clock.today(), items: shuffled(picked, random).map((card) => ({ card, loss: null })) };
  }

  /** The boards that may be asked now, the best choices first. */
  private async openGroups(topic: Topic): Promise<DrillCard[][]> {
    const { storage, scheduler, clock, random } = this.deps;
    const today = clock.today();
    const [cards, drill] = await Promise.all([storage.listCards(), storage.loadDailyDrill()]);
    const inDrill = new Set(
      drill?.day === today
        ? drill.items.flatMap(({ card, variant }) => [card.id, ...(variant ? [Position.fromData(variant).key] : [])])
        : [],
    );
    /** Those of the daily drill stay out, also when it hasn't been made yet. */
    const isOpen = ({ card }: BuiltInCard) => !inDrill.has(card.id) && !isDue(card, today);
    /** Not asked lately, then not waiting for its own day, then not seen for long. */
    const order = ({ id, schedule, lastSeenDay }: DrillCard) =>
      [this.askedIn.get(id) ?? 0, Number(schedule !== null), lastSeenDay ?? 0] as const;
    return groupsFor(topic, scheduler.builtIn(cards).filter(isOpen)).map((group) =>
      shuffled(group, random)
        // Boards where the skill is possible but wrong teach more than those where it isn't possible.
        .sort((a, b) => Number(b.isTempting) - Number(a.isTempting))
        .map(({ card }) => card)
        .sort((a, b) => compare(order(a), order(b))),
    );
  }
}

type Candidate = BuiltInCard & { readonly isTempting: boolean };

/** One group of boards for a topic that mixes by itself, or those that call for a skill and those that don't. */
function groupsFor(topic: Topic, boards: readonly BuiltInCard[]): Candidate[][] {
  const alike = (wanted: (board: BuiltInCard) => boolean) => [
    boards.filter(wanted).map((board) => ({ ...board, isTempting: true })),
  ];
  // Boards of another kind would have nothing to do with the advice. Within one kind, the best moves differ.
  if ('situation' in topic) {
    return alike(({ card }) => isSituation(card.theme, Position.fromData(card.position), topic.situation));
  }
  if (topic.skill === 'starting') return alike(({ card }) => card.theme === 'opening');
  const { calls, others } = MIXES[topic.skill];
  return [calls, others].map((lessons) =>
    boards
      .filter(({ lesson }) => lesson !== null && lessons.includes(lesson))
      .map((board) => ({ ...board, isTempting: allows(board.card, calls) })),
  );
}

/** Whether a legal move does what one of the lessons says. */
function allows({ position: data }: DrillCard, lessons: readonly Lesson[]): boolean {
  const position = Position.fromData(data);
  return position.legalPlays().some((play) => lessons.some((lesson) => followsLesson(lesson, position, play)));
}

function compare(a: readonly number[], b: readonly number[]): number {
  return a.map((value, index) => value - (b[index] ?? 0)).find((difference) => difference !== 0) ?? 0;
}

/** Keeps the round in memory, and saves nothing but the card of each answer. */
function roundStorage(real: PracticeDependencies['storage'], pick: () => Promise<DailyDrill>): DrillStorage {
  let round: DailyDrill | null = null;
  return {
    listCards: () => real.listCards(),
    listDecisions: () => real.listDecisions(),
    loadDailyDrill: async () => (round ??= await pick()),
    saveDailyDrill: (changed) => {
      round = changed;
      return Promise.resolve();
    },
    recordAnswer: async (changed, card) => {
      await real.saveCard(card);
      round = changed;
    },
  };
}
