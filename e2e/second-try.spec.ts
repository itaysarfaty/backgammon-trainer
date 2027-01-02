import { expect, type Page, test } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';
import { BAD, GOOD, openGame, play } from './saved-game';

const URL = 'http://localhost:4181/';
let server: PreviewServer;

test.beforeAll(async () => {
  server = await preview({ preview: { port: 4181, strictPort: true }, logLevel: 'error' });
});

test.afterAll(() => server.close());

const clue = (page: Page) => page.getByText('Not quite. Try again?');
const boardPlace = (page: Page) => page.locator('.board-surface').boundingBox();

for (const colorScheme of ['light', 'dark'] as const) {
  test(`a costly mistake gets a clue and a second try (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 402, height: 714 });
    await page.goto(URL);
    await openGame(page);
    const place = await boardPlace(page);
    await play(page, ...BAD);
    await expect(clue(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Best move' })).toBeHidden();
    expect(await boardPlace(page)).toEqual(place);

    // It is still there after the app was closed.
    await page.reload();
    await expect(clue(page)).toBeVisible();
    await play(page, ...GOOD);
    await expect(page.getByText('Right on the second try')).toBeVisible();
    expect(await boardPlace(page)).toEqual(place);
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText(/Computer’s last roll/)).toBeVisible();
  });
}

test('I can keep my move, also on the narrowest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(URL);
  await openGame(page);
  const place = await boardPlace(page);
  await play(page, ...BAD);
  await expect(clue(page)).toBeVisible();
  expect(await boardPlace(page)).toEqual(place);
  const keep = page.getByRole('button', { name: 'Keep mine' });
  expect(await keep.evaluate((button) => button.scrollWidth <= button.clientWidth)).toBe(true);

  // Once a checker has moved, Undo is there, and keeping my move comes back with the checker.
  await page.getByRole('button', { name: /^Point 8[,:]/ }).click();
  await page.getByRole('button', { name: /^Point 5[,:]/ }).click();
  await expect(keep).toBeHidden();
  await page.getByRole('button', { name: 'Undo' }).click();
  await keep.click();
  await expect(page.getByText(/^(Big mistake|Mistake)$/)).toBeVisible();
  await page.getByRole('button', { name: 'Best move' }).click();
  await expect(page.getByText('The best move', { exact: true })).toBeVisible();
  expect(await boardPlace(page)).toEqual(place);
});

test('a second try that is still wrong is compared, and there is no third', async ({ page }) => {
  await page.goto(URL);
  await openGame(page);
  await play(page, ...BAD);
  await expect(clue(page)).toBeVisible();
  await play(page, ...BAD);
  await expect(page.getByText(/^(Big mistake|Mistake)$/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Best move' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText(/Computer’s last roll/)).toBeVisible();
});
