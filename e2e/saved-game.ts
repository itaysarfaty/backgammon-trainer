import { expect, type Page } from '@playwright/test';

/** Saves a game at its first roll, a 3 and a 1, in an app without one, and opens it. */
export async function openGame(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
  await page.evaluate(async () => {
    const points: Record<number, number> = { 24: 2, 13: 5, 8: 3, 6: 5 };
    const start = Array.from({ length: 26 }, (_, point) => points[point] ?? 0);
    const game = { id: 'game', startBoard: { white: start, black: start }, firstSide: 'white', turns: [], dice: [3, 1] };
    const [info] = await indexedDB.databases();
    const database = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(info?.name ?? '');
      request.onsuccess = () => {
        resolve(request.result);
      };
    });
    const change = database.transaction('activeGame', 'readwrite');
    change.objectStore('activeGame').put(game, 'active');
    await new Promise((resolve) => (change.oncomplete = resolve));
    database.close();
  });
  await page.reload();
}

/** Moves checkers, each given by the points that it leaves and reaches, and confirms. */
export async function play(page: Page, ...moves: [number, number][]): Promise<void> {
  for (const [from, to] of moves) {
    await page.getByRole('button', { name: new RegExp(`^Point ${from}[,:]`) }).click();
    await page.getByRole('button', { name: new RegExp(`^Point ${to}[,:]`) }).click();
  }
  await page.getByRole('button', { name: 'Confirm' }).click();
}

/** A costly mistake with that roll, and the best move. */
export const BAD: [number, number][] = [[6, 3], [6, 5]];
export const GOOD: [number, number][] = [[8, 5], [6, 5]];
