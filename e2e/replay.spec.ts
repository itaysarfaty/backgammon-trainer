import { expect, type Page, test } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';

let server: PreviewServer;

test.beforeAll(async () => {
  server = await preview({ preview: { port: 4178, strictPort: true }, logLevel: 'error' });
});

test.afterAll(() => server.close());

/** Puts a game into storage in which the computer has just moved two checkers, the second one hitting mine. */
async function saveGameAfterHit(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const points = (counts: Record<number, number>) => Array.from({ length: 26 }, (_, point) => counts[point] ?? 0);
    const game = {
      id: 'replay',
      startBoard: { white: points({ 24: 2, 13: 5, 8: 3, 6: 4, 4: 1 }), black: points({ 24: 2, 13: 5, 8: 3, 6: 5 }) },
      firstSide: 'black',
      turns: [{ side: 'black', dice: [5, 3], steps: [{ from: 13, to: 8 }, { from: 24, to: 21 }] }],
      dice: [6, 2],
    };
    const [info] = await indexedDB.databases();
    const database = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(info?.name ?? '');
      request.onsuccess = () => {
        resolve(request.result);
      };
    });
    const change = database.transaction('activeGame', 'readwrite');
    const store = change.objectStore('activeGame');
    const keys = store.getAllKeys();
    keys.onsuccess = () => {
      store.put(game, keys.result[0]);
    };
    await new Promise((resolve) => (change.oncomplete = resolve));
    database.close();
  });
}

test("shows the computer's last move only when I ask", async ({ page }) => {
  await page.goto('http://localhost:4178/');
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.getByText(/Tap a checker|Bring back your captured checker/)).toBeVisible();
  await saveGameAfterHit(page);
  await page.reload();

  const marks = page.locator('.left-behind, .checker.is-ringed');
  await expect(page.getByText('Computer captured with 5 and 3')).toBeVisible();
  await expect(marks).toHaveCount(0);

  await page.evaluate(() => {
    document.addEventListener('animationstart', ({ target }) => {
      if (target instanceof Element && target.matches('.is-sliding.black')) document.body.append('[slid]');
    });
  });
  await page.getByRole('button', { name: 'Show its move' }).click();
  await expect(page.getByText('Computer rolled 5 and 3')).toBeVisible();
  await expect(page.getByText('Computer captured your checker')).toBeVisible();
  await expect(page.getByText('Gold shows where its checkers went')).toBeVisible();
  // Both checkers slid, not only the first.
  expect((await page.locator('body').innerText()).match(/\[slid\]/g)).toHaveLength(2);
  // Two places left, two reached, and my hit checker.
  await expect(marks).toHaveCount(5);

  await page.getByRole('button', { name: 'Back to my turn' }).click();
  await expect(page.getByText('Bring back your captured checker')).toBeVisible();
  await expect(marks).toHaveCount(0);

  // The link would leave a half-made turn, so it goes away with the first move.
  await page.getByRole('button', { name: /can move/ }).click();
  await page.getByRole('button', { name: /legal destination/ }).first().click();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show its move' })).toHaveCount(0);
});
