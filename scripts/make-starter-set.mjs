// Makes the starter set: positions from games that the engine plays against itself, sorted by lesson.
// Takes about twenty minutes on four cores. The result depends only on the numbers below.
import { fork } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

const OUTPUT = 'src/application/starter-set.json';
const WORKERS = 4;
const GAMES_PER_WORKER = 32;
const PER_LESSON = 40;
/** How often a side picks one of its top plays at random, so that the positions aren't all from perfect games. */
const WANDER = 0.3;
const WANDER_AMONG = 5;
/** The best play that ignores the lesson must lose this much. Less is unclear, and more is too obvious to teach. */
const MIN_COST = 0.08;
const MAX_COST = 0.7;
/** How many of the best plays on each side are searched to full depth, to be sure of the cost. */
const CHECKED = 4;

if (process.argv[2]) await work(Number(process.argv[2]));
else await combine();

async function combine() {
  const results = await Promise.all(
    Array.from(
      { length: WORKERS },
      (_, index) =>
        new Promise((resolve, reject) => {
          const worker = fork(import.meta.filename, [String(index + 1)]);
          worker.once('message', resolve);
          worker.once('exit', (code) => reject(new Error(`A worker stopped with code ${code}`)));
        }),
    ),
  );
  const set = {};
  for (const { lesson, key } of results.flat()) {
    const keys = (set[lesson] ??= []);
    if (keys.length < PER_LESSON && !keys.includes(key)) keys.push(key);
  }
  await writeFile(OUTPUT, `${JSON.stringify(set, null, 1)}\n`);
  for (const [lesson, keys] of Object.entries(set)) console.log(`${lesson}: ${keys.length}`);
}

async function work(seed) {
  const vite = await createServer({
    server: { middlewareMode: true, ws: false, watch: null },
    appType: 'custom',
    logLevel: 'error',
    optimizeDeps: { noDiscovery: true },
  });
  const load = (path) => vite.ssrLoadModule(path);
  const { startLocalEngine } = await load('/tests/support/local-engine.ts');
  const { SeededRandom } = await load('/tests/support/seeded-random.ts');
  const { Dice } = await load('/src/domain/dice.ts');
  const { Game } = await load('/src/domain/game.ts');
  const { followsLesson } = await load('/src/domain/lesson.ts');
  const { ThemeClassifier } = await load('/src/domain/theme.ts');
  const { findLesson } = await load('/src/application/lesson-finder.ts');
  const { engine } = await startLocalEngine();
  const classifier = new ThemeClassifier();
  const random = new SeededRandom(seed);
  const found = [];

  /** What it costs to ignore the lesson, with the best plays on both sides searched to full depth. */
  const costOf = async (position, ranked, lesson) => {
    const bestOf = async (follows) => {
      const plays = ranked.filter(({ play }) => followsLesson(lesson, position, play) === follows).slice(0, CHECKED);
      const outlooks = await Promise.all(
        plays.map(({ play, evaluation, isFullDepth }) =>
          isFullDepth ? evaluation : engine.evaluateResult(position, play.result),
        ),
      );
      return Math.max(...outlooks.map(({ equity }) => equity));
    };
    return (await bestOf(true)) - (await bestOf(false));
  };

  for (let index = 0; index < GAMES_PER_WORKER; index++) {
    let game = Game.start('starter', Dice.rollOpening(random));
    const taught = new Set();
    while (!game.result) {
      if (!game.dice) game = game.roll(Dice.roll(random));
      const { position } = game;
      if (position.legalPlays().length === 0) {
        game = game.pass();
        continue;
      }
      const ranked = await engine.rankPlays(position);
      const lesson = position.isForced ? null : findLesson(position, ranked);
      // One position per lesson from each game keeps them different.
      if (lesson && !taught.has(lesson) && classifier.classify(position) !== 'opening') {
        const cost = await costOf(position, ranked, lesson);
        if (cost >= MIN_COST && cost <= MAX_COST) {
          taught.add(lesson);
          found.push({ lesson, key: position.key });
        }
      }
      const wanders = random.next() < WANDER;
      const choice = Math.floor(random.next() * (wanders ? Math.min(WANDER_AMONG, ranked.length) : 1));
      game = game.play(ranked[choice].play);
    }
  }
  process.send(found, () => process.exit());
}
