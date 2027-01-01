import { expect, type Page, test } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';

let server: PreviewServer;

test.beforeAll(async () => {
  server = await preview({ preview: { port: 4179, strictPort: true }, logLevel: 'error' });
});

test.afterAll(() => server.close());

/** Stores graded moves, as games would. */
async function saveMoves(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const toCounts = (points: Record<number, number>) => Array.from({ length: 26 }, (_, point) => points[point] ?? 0);
    // I'm the one under attack.
    const white = toCounts({ 25: 1, 23: 1, 13: 5, 8: 3, 6: 5 });
    const black = toCounts({ 24: 2, 13: 2, 9: 1, 8: 3, 6: 4, 5: 1, 4: 2 });
    const position = { board: { white, black }, side: 'white', dice: [3, 1] };
    const evaluation = { equity: 0, win: 0.5, winGammon: 0.1, winBackgammon: 0, loseGammon: 0.1, loseBackgammon: 0 };
    const playOf = (...steps: number[][]) => ({ steps: steps.map(([from, to]) => ({ from, to })), evaluation });
    const best = playOf([25, 22], [23, 22]);
    const mine = playOf([25, 22], [6, 5]);
    const totals = { opening: [14, 12], race: [9, 8], bearoff: [6, 6], blitz: [11, 6], priming: [8, 5], holding: [12, 8], 'back game': [1, 0], other: [23, 17] };
    const decisions = Object.entries(totals).flatMap(([theme, [all = 0, good = 0]]) =>
      Array.from({ length: all }, (_, index) => {
        const isGood = index < good;
        return { id: `${theme} ${index}`, decidedAt: index, theme, lesson: null, position, played: isGood ? best : mine, best, loss: isGood ? 0 : 0.2 };
      }),
    );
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

test('shows how I do in one line, and one thing to work on', async ({ page }) => {
  await page.goto('http://localhost:4179/');
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
  await saveMoves(page);
  await page.getByRole('button', { name: 'Progress' }).click();

  await expect(page.getByText('7 in 10 of your moves are good')).toBeVisible();
  const advice = page.getByRole('region', { name: 'Work on this' });
  await expect(advice).toContainText('Make a pair in the computer’s home');
  await expect(advice).toContainText('two together are safe');

  await page.getByRole('button', { name: 'See where you missed it' }).click();
  await expect(page.getByRole('button', { name: 'Best move' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(advice).toBeVisible();
});
