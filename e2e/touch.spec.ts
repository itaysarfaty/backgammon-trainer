import { type CDPSession, expect, type Page, test } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';

let server: PreviewServer;

test.beforeAll(async () => {
  server = await preview({ preview: { port: 4179, strictPort: true }, logLevel: 'error' });
});

test.afterAll(() => server.close());

type Spot = readonly [x: number, y: number];

/** The middle of a point, near its edge of the board. */
async function spotOf(page: Page, point: number): Promise<Spot> {
  const box = await page.getByRole('group', { name: 'Board' }).locator('.point').nth(point - 1).locator('.point-area').boundingBox();
  if (!box) throw new Error(`Point ${point} isn't shown`);
  return [box.x + box.width / 2, point > 12 ? box.y + 40 : box.y + box.height - 40];
}

/** A finger on the screen. Unlike Playwright's own tap, it can slide, and it can leave out the click as an iPhone does. */
async function touch(client: CDPSession, ...path: Spot[]): Promise<void> {
  for (const [index, [x, y]] of path.entries()) {
    await client.send('Input.dispatchTouchEvent', { type: index === 0 ? 'touchStart' : 'touchMove', touchPoints: [{ x, y }] });
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** My turn with a 6 and a 2, from the first position, or from one where I take checkers off. */
async function openTurn(page: Page, white: Record<number, number>, dice: readonly number[]): Promise<CDPSession> {
  await page.goto('http://localhost:4179/');
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.getByText(/Tap a checker|Bring back your captured checker/)).toBeVisible();
  await page.evaluate(
    async ({ white, dice }) => {
      const points = (counts: Record<number, number>) => Array.from({ length: 26 }, (_, point) => counts[point] ?? 0);
      const game = {
        id: 'touch',
        startBoard: { white: points(white), black: points({ 24: 2, 13: 5, 8: 3, 6: 5 }) },
        firstSide: 'white',
        turns: [],
        dice,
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
    },
    { white, dice },
  );
  await page.reload();
  await expect(page.getByText('Your turn. Tap a checker')).toBeVisible();
  // As on an iPhone when the next tap follows quickly.
  await page.evaluate(() => {
    document.addEventListener(
      'click',
      (event) => {
        if (event.target instanceof Element && event.target.closest('.board')) event.stopImmediatePropagation();
      },
      { capture: true },
    );
  });
  return page.context().newCDPSession(page);
}

const FIRST = { 24: 2, 13: 5, 8: 3, 6: 5 };

const mineOn = (page: Page, point: number, count: number) =>
  expect(page.getByRole('group', { name: 'Board' }).locator('.point').nth(point - 1)).toHaveAttribute(
    'aria-label',
    new RegExp(`^Point ${point}, ${count === 0 ? 'empty' : `${count} of yours`}`),
  );

test('quick taps move checkers without any click', async ({ page }) => {
  const client = await openTurn(page, FIRST, [6, 2]);
  await touch(client, await spotOf(page, 24));
  await touch(client, await spotOf(page, 18));
  await touch(client, await spotOf(page, 13));
  await touch(client, await spotOf(page, 11));
  await mineOn(page, 18, 1);
  await mineOn(page, 11, 1);
  await page.getByRole('button', { name: 'Undo' }).click();
  await mineOn(page, 11, 0);
  await mineOn(page, 13, 5);
});

test('a tap may slide, also on a place where I have checkers', async ({ page }) => {
  const client = await openTurn(page, FIRST, [6, 2]);
  const [x, y] = await spotOf(page, 8);
  await touch(client, [x, y], [x + 5, y - 9], [x + 8, y - 12]);
  await expect(page.getByText('Tap where it goes')).toBeVisible();
  const [toX, toY] = await spotOf(page, 6);
  await touch(client, [toX, toY], [toX + 5, toY - 9], [toX + 8, toY - 12]);
  await mineOn(page, 8, 2);
  await mineOn(page, 6, 6);
});

test('the dice and the middle of the board take taps', async ({ page }) => {
  const client = await openTurn(page, FIRST, [6, 2]);
  await touch(client, await spotOf(page, 24));
  const die = await page.locator('.die').first().boundingBox();
  if (!die) throw new Error('The dice are not shown');
  const [x] = await spotOf(page, 22);
  await touch(client, [x, die.y + 4]);
  await mineOn(page, 22, 1);
});

test('I can change my mind, and every touch has an answer', async ({ page }) => {
  const client = await openTurn(page, FIRST, [6, 2]);
  await touch(client, await spotOf(page, 24));
  await touch(client, await spotOf(page, 13));
  await expect(page.getByRole('button', { name: /^Point 13/ })).toHaveAttribute('aria-pressed', 'true');
  await touch(client, await spotOf(page, 3));
  await expect(page.getByText('It can’t go there')).toBeVisible();
  await page.waitForTimeout(350);
  await touch(client, await spotOf(page, 13));
  await expect(page.getByText('Your turn. Tap a checker')).toBeVisible();
  await mineOn(page, 13, 5);
});

test('a dragged checker lands where I let go, or goes back', async ({ page }) => {
  const client = await openTurn(page, FIRST, [6, 2]);
  const [from, to, wrong] = [await spotOf(page, 24), await spotOf(page, 18), await spotOf(page, 3)];
  await touch(client, from, [from[0] - 40, from[1] + 20], wrong);
  await expect(page.getByText('It can’t go there')).toBeVisible();
  await mineOn(page, 24, 2);
  await touch(client, from, [from[0] - 40, from[1] + 20], to);
  await mineOn(page, 24, 1);
  await mineOn(page, 18, 1);
});

test('a checker leaves the board over its edge', async ({ page }) => {
  const client = await openTurn(page, { 6: 2, 2: 3, 0: 10 }, [6, 2]);
  const [x, y] = await spotOf(page, 6);
  await touch(client, [x, y], [x, y + 30], [x, y + 70]);
  await expect(page.getByText('11 of 15 taken off')).toBeVisible();
});
