import { expect, type Page, test } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';
import { openGame } from './saved-game';
import { playAnyMove, readStorage, saveWeakCapturing } from './storage';

const URL = 'http://localhost:4182/';
let server: PreviewServer;

test.beforeAll(async () => {
  server = await preview({ preview: { port: 4182, strictPort: true }, logLevel: 'error' });
});

test.afterAll(() => server.close());

const boardPlace = (page: Page) => page.locator('.board-surface').boundingBox();

async function openTip(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Progress' }).click();
  await page.getByRole('region', { name: 'Work on next' }).getByRole('button').click();
}

/** Answers the position on the screen, with a second try if it gets one. */
async function answerOne(page: Page): Promise<void> {
  const next = page.getByRole('button', { name: 'Next', exact: true });
  const retry = page.getByText('Not quite. Try again');
  await playAnyMove(page);
  await expect(next.or(retry)).toBeVisible();
  if (await retry.isVisible()) await playAnyMove(page);
  await next.click();
}

for (const colorScheme of ['light', 'dark'] as const) {
  for (const size of [
    { width: 402, height: 714 },
    { width: 320, height: 568 },
  ]) {
    test(`a round of practice saves only its cards (${colorScheme}, ${size.width} wide)`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize(size);
      await page.goto(URL);
      await openGame(page);
      await expect(page.getByText('Your 3 beats its 1, so you start')).toBeVisible();
      const place = await boardPlace(page);
      await saveWeakCapturing(page);
      await page.getByRole('button', { name: 'Drill' }).click();
      await expect(page.getByText('1 of 10')).toBeVisible();
      // The drill looks for new boards in the background only when there are old mistakes, so it is settled now.
      const before = await readStorage(page);

      await openTip(page);
      await expect(page.getByText('Look for a capture first')).toBeVisible();
      await page.getByRole('button', { name: 'Practice' }).click();
      await expect(page.getByText('1 of 5')).toBeVisible();
      expect(await boardPlace(page)).toEqual(place);
      for (let position = 1; position <= 5; position++) {
        await expect(page.getByText(`${position} of 5`)).toBeVisible();
        await answerOne(page);
      }
      await expect(page.getByText('Round finished')).toBeVisible();

      const after = await readStorage(page);
      expect({ ...after, packedCards: [] }).toEqual({ ...before, packedCards: [] });
      expect(after.packedCards).toHaveLength(before.packedCards.length + 5);

      await page.getByRole('button', { name: 'Another round' }).click();
      await expect(page.getByText('1 of 5')).toBeVisible();
      await page.getByRole('button', { name: 'Stop' }).click();
      await expect(page.getByText('Look for a capture first')).toBeVisible();
    });
  }
}

test('a round waits while I look at another screen', async ({ page }) => {
  await page.goto(URL);
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
  await saveWeakCapturing(page);
  await openTip(page);
  await page.getByRole('button', { name: 'Practice' }).click();
  await expect(page.getByText('1 of 5')).toBeVisible();
  await answerOne(page);
  await expect(page.getByText('2 of 5')).toBeVisible();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'New game' })).toBeVisible();
  await page.getByRole('button', { name: 'Progress' }).click();
  await expect(page.getByText('2 of 5')).toBeVisible();
});
