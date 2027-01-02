import { expect, type Page, test } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';

let server: PreviewServer;

test.beforeAll(async () => {
  server = await preview({ preview: { port: 4175, strictPort: true }, logLevel: 'error' });
});

test.afterAll(() => server.close());

/** Tries to scroll everything, and returns how far the page and its main area went. */
function scrollAll(page: Page): Promise<{ page: number; main: number }> {
  return page.evaluate(() => {
    const main = document.querySelector('main');
    window.scrollTo(0, 500);
    main?.scrollTo(0, 500);
    return { page: window.scrollY, main: main?.scrollTop ?? -1 };
  });
}

test('a game fits on a phone without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto('http://localhost:4175/');
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.getByText(/Tap a checker|Bring back your captured checker/)).toBeVisible();
  expect(await scrollAll(page)).toEqual({ page: 0, main: 0 });
  // The board uses the whole width, and is taller than it must be.
  const board = await page.locator('.board-surface').boundingBox();
  expect(board?.width).toBeGreaterThan(380);
  expect(board?.height).toBeGreaterThan(400);
});

test('a long screen scrolls inside the app, and the next one starts at its top', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 360 });
  await page.goto('http://localhost:4175/');
  await page.getByRole('button', { name: 'Settings' }).click();
  const scrolled = await scrollAll(page);
  expect(scrolled.page).toBe(0);
  expect(scrolled.main).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Review' }).click();
  expect(await page.locator('main').evaluate((main) => main.scrollTop)).toBe(0);
});

/** Stores a finished game with two mistakes: the first needs a long sentence, the second only short ones. */
async function saveMistakes(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const toCounts = (points: Record<number, number>) => Array.from({ length: 26 }, (_, point) => points[point] ?? 0);
    const evaluation = { equity: 0, win: 0.5, winGammon: 0.1, winBackgammon: 0, loseGammon: 0.1, loseBackgammon: 0 };
    const playOf = (...steps: number[][]) => ({ steps: steps.map(([from, to]) => ({ from, to })), evaluation });
    const shared = { gameId: 'game', turnIndex: 0, decidedAt: 0, lesson: null };
    const long = {
      ...shared,
      id: 'long',
      theme: 'race',
      position: {
        board: { white: toCounts({ 8: 1, 7: 1, 6: 13 }), black: toCounts({ 6: 15 }) },
        side: 'white',
        dice: [2, 1],
      },
      played: playOf([6, 4], [6, 5]),
      best: playOf([8, 6], [7, 6]),
      loss: 0.3,
    };
    const short = {
      ...shared,
      id: 'short',
      theme: 'blitz',
      position: {
        board: {
          white: toCounts({ 25: 1, 23: 1, 13: 5, 8: 3, 6: 5 }),
          black: toCounts({ 24: 2, 13: 2, 9: 1, 8: 3, 6: 4, 5: 1, 4: 2 }),
        },
        side: 'white',
        dice: [3, 1],
      },
      played: playOf([25, 22], [6, 5]),
      best: playOf([25, 22], [23, 22]),
      loss: 0.2,
    };
    const start = toCounts({ 24: 2, 13: 5, 8: 3, 6: 5 });
    const game = { id: 'game', startBoard: { white: start, black: start }, firstSide: 'white', turns: [], dice: null };
    const [info] = await indexedDB.databases();
    const database = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open(info?.name ?? '');
      request.onsuccess = () => {
        resolve(request.result);
      };
    });
    const change = database.transaction(['decisions', 'finishedGames'], 'readwrite');
    for (const decision of [long, short]) change.objectStore('decisions').put(decision);
    change.objectStore('finishedGames').put({ game, finishedAt: 0 });
    await new Promise((resolve) => (change.oncomplete = resolve));
    database.close();
  });
}

test('the board stays put between mistakes, and the buttons are in view', async ({ page }) => {
  await page.goto('http://localhost:4175/');
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
  await saveMistakes(page);
  await page.getByRole('button', { name: 'Review' }).click();
  const board = page.locator('.board-surface');
  for (const size of [
    { width: 402, height: 714 },
    { width: 375, height: 553 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(size);
    await expect(page.getByText('Mistake 1 of 2')).toBeVisible();
    await page.getByRole('button', { name: 'Best move' }).click();
    await expect(page.getByText('You need all 15 home before you can take any off.')).toBeVisible();
    const before = await board.boundingBox();
    await page.getByRole('button', { name: 'Next mistake' }).click();
    await expect(page.getByText('Mistake 2 of 2')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next mistake' })).toBeDisabled();
    for (const name of ['Best move', 'Your move']) {
      expect(await board.boundingBox()).toEqual(before);
      await page.getByRole('button', { name }).click();
    }
    expect(await board.boundingBox()).toEqual(before);
    expect(await scrollAll(page)).toEqual({ page: 0, main: 0 });
    await page.getByRole('button', { name: 'Previous mistake' }).click();
  }
});

test('the board is in the same place on Play, Drill and Review', async ({ page }) => {
  await page.goto('http://localhost:4175/');
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
  await saveMistakes(page);
  const board = page.locator('.board-surface');
  for (const size of [
    { width: 402, height: 714 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(size);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
    const place = await board.boundingBox();
    await page.getByRole('button', { name: 'Review' }).click();
    await expect(page.getByText('Mistake 1 of 2')).toBeVisible();
    expect(await board.boundingBox()).toEqual(place);
    await page.getByRole('button', { name: 'Drill' }).click();
    await expect(page.getByText('What’s your best move?')).toBeVisible();
    expect(await board.boundingBox()).toEqual(place);
  }
});

/** Makes any legal move, and confirms it. */
async function playAnyMove(page: Page): Promise<void> {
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

test('the board never moves during a drill', async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 714 });
  await page.goto('http://localhost:4175/');
  await page.getByRole('button', { name: 'Drill' }).click();
  await expect(page.getByText('What’s your best move?')).toBeVisible();
  // Looks at every frame, so that a short jump counts too.
  const places = await page.evaluateHandle(async () => {
    await document.fonts.ready;
    const seen = new Set<string>();
    const look = () => {
      const board = document.querySelector('.board-surface')?.getBoundingClientRect();
      if (board) seen.add([board.x, board.y, board.width, board.height].map(Math.round).join());
      requestAnimationFrame(look);
    };
    look();
    return seen;
  });
  const next = page.getByRole('button', { name: 'Next', exact: true });
  const retry = page.getByText('Not quite. Try again');
  for (let position = 1; position <= 3; position++) {
    await playAnyMove(page);
    await expect(next.or(retry)).toBeVisible();
    if (await retry.isVisible()) await playAnyMove(page);
    await next.click();
    await expect(page.getByText(`${position + 1} of 10`)).toBeVisible();
  }
  expect(await places.evaluate((seen) => [...seen])).toHaveLength(1);
  // And it stays close to the thumb.
  const board = await page.locator('.board-surface').boundingBox();
  const menu = await page.getByRole('navigation').boundingBox();
  expect((menu?.y ?? 0) - ((board?.y ?? 0) + (board?.height ?? 0))).toBeLessThan(175);
});
