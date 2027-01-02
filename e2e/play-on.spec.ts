import { expect, type Page, test } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';
import { BAD, GOOD, openGame, play } from './saved-game';
import { playAnyMove, readStorage, saveReviewedGame } from './storage';

const URL = 'http://localhost:4183/';
let server: PreviewServer;

test.beforeAll(async () => {
  server = await preview({ preview: { port: 4183, strictPort: true }, logLevel: 'error' });
});

test.afterAll(() => server.close());

const boardPlace = (page: Page) => page.locator('.board-surface').boundingBox();
const playFromHere = (page: Page) => page.getByRole('button', { name: 'Play from here' });

for (const colorScheme of ['light', 'dark'] as const) {
  for (const size of [
    { width: 402, height: 714 },
    { width: 320, height: 568 },
  ]) {
    test(`plays on from a mistake and saves nothing (${colorScheme}, ${size.width} wide)`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize(size);
      await page.goto(URL);
      await openGame(page);
      await expect(page.getByText('Your 3 beats its 1, so you start')).toBeVisible();
      const place = await boardPlace(page);
      await saveReviewedGame(page, 'start');
      const before = await readStorage(page);

      await page.getByRole('button', { name: 'Review' }).click();
      await page.getByRole('button', { name: 'Next mistake' }).click();
      await expect(page.getByText('Mistake 2 of 2')).toBeVisible();
      expect(await boardPlace(page)).toEqual(place);
      await playFromHere(page).click();
      await expect(page.getByText('doesn’t count')).toBeVisible();
      await expect(page.getByText('Computer’s last roll: 6, 5')).toBeVisible();
      expect(await boardPlace(page)).toEqual(place);

      await play(page, ...BAD);
      await expect(page.getByText('Not quite. Try again?')).toBeVisible();
      await play(page, ...GOOD);
      await expect(page.getByText('Right on the second try')).toBeVisible();
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(page.getByText(/Computer’s last roll/)).toBeVisible();
      expect(await boardPlace(page)).toEqual(place);

      // My real game waits where it was, and so does this one.
      await page.getByRole('button', { name: 'Play', exact: true }).click();
      await expect(page.getByText('Your 3 beats its 1, so you start')).toBeVisible();
      await page.getByRole('button', { name: 'Review' }).click();
      await expect(page.getByText('doesn’t count')).toBeVisible();

      await page.getByRole('button', { name: 'Stop' }).click();
      await expect(page.getByText('Mistake 2 of 2')).toBeVisible();
      expect(await readStorage(page)).toEqual(before);
      await page.reload();
      await expect(page.getByText('Your 3 beats its 1, so you start')).toBeVisible();
    });
  }
}

test('plays to the end, and goes back to the same mistake', async ({ page }) => {
  await page.goto(URL);
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
  await saveReviewedGame(page, 'end');
  const before = await readStorage(page);
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.getByText('Big mistake')).toBeVisible();
  await playFromHere(page).click();
  const back = page.getByRole('button', { name: 'Back to the mistake' });
  const onward = page.getByRole('button', { name: 'Continue' });
  const myTurn = page.locator('.caption').getByText(/Your turn|Not quite/);
  for (let turn = 0; turn < 20; turn++) {
    await expect(back.or(onward).or(myTurn).first()).toBeVisible();
    if (await back.isVisible()) break;
    if (await onward.isVisible()) await onward.click();
    else await playAnyMove(page);
  }
  await expect(page.getByText('You won')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Stop' })).toBeHidden();
  await back.click();
  await expect(page.getByText('Big mistake')).toBeVisible();
  expect(await readStorage(page)).toEqual(before);
});
