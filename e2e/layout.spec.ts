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
