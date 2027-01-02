import type { Page } from '@playwright/test';

/** Everything that the app has saved, by store. */
export function readStorage(page: Page): Promise<Record<string, unknown[]> & { packedCards: unknown[] }> {
  return page.evaluate(async () => {
    const [info] = await indexedDB.databases();
    const done = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve) => {
        request.onsuccess = () => {
          resolve(request.result);
        };
      });
    const database = await done(indexedDB.open(info?.name ?? ''));
    const names = [...database.objectStoreNames];
    const transaction = database.transaction(names);
    const all = await Promise.all(names.map(async (name) => [name, await done(transaction.objectStore(name).getAll())]));
    database.close();
    return Object.fromEntries(all) as Record<string, unknown[]> & { packedCards: unknown[] };
  });
}

/** Saves moves as games would, in which I missed most captures. */
export async function saveWeakCapturing(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const toCounts = (points: Record<number, number>) => Array.from({ length: 26 }, (_, point) => points[point] ?? 0);
    const white = toCounts({ 24: 2, 13: 5, 8: 3, 6: 5 });
    const black = toCounts({ 24: 1, 20: 1, 13: 5, 8: 3, 6: 5 });
    const position = { board: { white, black }, side: 'white', dice: [3, 1] };
    const evaluation = { equity: 0, win: 0.5, winGammon: 0.1, winBackgammon: 0, loseGammon: 0.1, loseBackgammon: 0 };
    const playOf = (...steps: number[][]) => ({ steps: steps.map(([from, to]) => ({ from, to })), evaluation });
    const hit = playOf([8, 5], [6, 5]);
    const miss = playOf([13, 10], [24, 23]);
    const decisions = Array.from({ length: 12 }, (_, index) => {
      const isGood = index < 3;
      return { id: `move ${index}`, gameId: `game ${index % 2}`, turnIndex: index, decidedAt: index, theme: 'other', lesson: 'hit', position, played: isGood ? hit : miss, best: hit, loss: isGood ? 0 : 0.2 };
    });
    const [info] = await indexedDB.databases();
    const database = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(info?.name ?? '');
      request.onsuccess = () => {
        resolve(request.result);
      };
    });
    const change = database.transaction('decisions', 'readwrite');
    for (const decision of decisions) change.objectStore('decisions').put(decision);
    await new Promise((resolve) => (change.oncomplete = resolve));
    database.close();
  });
}

/** Makes any legal move, and confirms it. */
export async function playAnyMove(page: Page): Promise<void> {
  const confirm = page.getByRole('button', { name: 'Confirm' });
  const destination = page.getByRole('button', { name: /legal destination/ }).first();
  const bearOff = page.getByRole('button', { name: 'Take it off' });
  for (let step = 0; step < 4 && !(await confirm.isEnabled()); step++) {
    const canPlace = (await destination.isVisible()) || (await bearOff.isVisible());
    if (!canPlace)
      await page
        .getByRole('button', { name: /can move/ })
        .first()
        .click();
    if (await bearOff.isVisible()) await bearOff.click();
    else await destination.click();
  }
  await confirm.click();
}

/**
 * Saves a finished game to review. In the one from its start, my second mistake is a 3 and a 1 after the computer's
 * 6 and 5. The other has one mistake, a few turns before I win.
 */
export async function saveReviewedGame(page: Page, part: 'start' | 'end'): Promise<void> {
  await page.evaluate(async (part) => {
    const toCounts = (points: Record<number, number>) => Array.from({ length: 26 }, (_, point) => points[point] ?? 0);
    const evaluation = { equity: 0, win: 0.5, winGammon: 0.1, winBackgammon: 0, loseGammon: 0.1, loseBackgammon: 0 };
    const toSteps = (steps: number[][]) => steps.map(([from, to]) => ({ from, to }));
    const turn = (side: string, dice: number[], ...steps: number[][]) => ({ side, dice, steps: toSteps(steps) });
    const mistake = (turnIndex: number, board: object, dice: number[], played: number[][], best: number[][], loss: number) => ({
      id: `reviewed:${turnIndex}`,
      gameId: 'reviewed',
      turnIndex,
      decidedAt: 0,
      theme: 'other',
      lesson: null,
      position: { board, side: 'white', dice },
      played: { steps: toSteps(played), evaluation },
      best: { steps: toSteps(best), evaluation },
      loss,
    });
    const start = toCounts({ 24: 2, 13: 5, 8: 3, 6: 5 });
    const end = { white: toCounts({ 0: 12, 6: 1, 5: 1, 1: 1 }), black: toCounts({ 6: 5, 5: 5, 4: 5 }) };
    const games = {
      start: {
        startBoard: { white: start, black: start },
        firstSide: 'black',
        turns: [
          turn('black', [6, 5], [24, 18], [18, 13]),
          turn('white', [3, 1], [6, 3], [6, 5]),
          turn('black', [2, 1], [13, 11], [11, 10]),
          turn('white', [6, 1], [24, 18], [24, 23]),
        ],
        mistakes: [
          mistake(1, { white: start, black: toCounts({ 24: 1, 13: 6, 8: 3, 6: 5 }) }, [3, 1], [[6, 3], [6, 5]], [[8, 5], [6, 5]], 0.2),
          mistake(
            3,
            {
              white: toCounts({ 24: 2, 13: 5, 8: 3, 6: 3, 5: 1, 3: 1 }),
              black: toCounts({ 24: 1, 13: 5, 10: 1, 8: 3, 6: 5 }),
            },
            [6, 1],
            [[24, 18], [24, 23]],
            [[13, 7], [8, 7]],
            0.3,
          ),
        ],
      },
      end: {
        startBoard: end,
        firstSide: 'white',
        turns: [turn('white', [2, 1], [6, 4], [5, 4])],
        mistakes: [mistake(0, end, [2, 1], [[6, 4], [5, 4]], [[6, 4], [1, 0]], 0.3)],
      },
    };
    const { mistakes, ...game } = games[part];
    const [info] = await indexedDB.databases();
    const database = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(info?.name ?? '');
      request.onsuccess = () => {
        resolve(request.result);
      };
    });
    const change = database.transaction(['decisions', 'finishedGames'], 'readwrite');
    for (const decision of mistakes) change.objectStore('decisions').put(decision);
    change.objectStore('finishedGames').put({ game: { id: 'reviewed', ...game, dice: null }, finishedAt: 1 });
    await new Promise((resolve) => (change.oncomplete = resolve));
    database.close();
  }, part);
}
