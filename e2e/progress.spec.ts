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
    const totals = { opening: [14, 12], race: [9, 8], bearoff: [6, 6], blitz: [11, 6], priming: [8, 5], holding: [12, 8], 'back game': [1, 0], other: [23, 17] };
    const decisions = Object.entries(totals).flatMap(([theme, [all = 0, good = 0]]) =>
      Array.from({ length: all }, (_, index) => ({ id: `${theme} ${index}`, decidedAt: index, theme, lesson: null, position, loss: index < good ? 0 : 0.2 })),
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

test('shows one picture and one thing to practice first, and the rest after a tap', async ({ page }) => {
  await page.goto('http://localhost:4179/');
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
  await saveMoves(page);
  await page.getByRole('button', { name: 'Progress' }).click();

  await expect(page.getByText('About 7 in 10 of your moves are good')).toBeVisible();
  const advice = page.getByRole('region', { name: 'Practice this next' });
  await expect(advice).toContainText('Being attacked');
  await expect(advice).toContainText('Make a pair in its home');
  await expect(advice).toContainText('5 mistakes here in 11 moves');

  const weaker = page.getByRole('region', { name: 'Weaker than your usual' });
  await expect(weaker).toBeHidden();
  await page.getByText('Where you’re strong and weak').click();
  const details = page.getByText('One side captures lone checkers near its home before they find a safe spot. 6 of 11 moves were good.');
  await expect(details).toBeHidden();
  await weaker.getByText('Attacking').click();
  await expect(details).toBeVisible();

  // A single move says little, so it is kept apart and has no share.
  await expect(page.getByRole('region', { name: 'Too few moves to tell' }).locator('summary')).toHaveText('Coming from behind');

  // One situation at a time.
  await page.getByText('Racing home').first().click();
  await expect(details).toBeHidden();

  await page.getByText('All the numbers').click();
  await expect(page.getByText('74% good moves: 62 of 84 moves')).toBeVisible();
  await expect(page.getByRole('row', { name: 'All moves 0.05' })).toBeVisible();
});
