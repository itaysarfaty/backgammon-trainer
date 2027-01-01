import { expect, type Page, test } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';

let server: PreviewServer;

test.beforeAll(async () => {
  server = await preview({ preview: { port: 4177, strictPort: true }, logLevel: 'error' });
});

test.afterAll(() => server.close());

const LIGHT = 'rgb(248, 245, 238)';
const DARK = 'rgb(22, 21, 19)';
const paper = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);

test('follows the device until I choose light or dark, and remembers the choice', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('http://localhost:4177/');
  await page.getByRole('button', { name: 'Progress' }).click();
  expect(await paper(page)).toBe(DARK);

  await page.getByText('Settings', { exact: true }).click();
  const choose = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await choose('light');
  expect(await paper(page)).toBe(LIGHT);

  await page.emulateMedia({ colorScheme: 'light' });
  await choose('dark');
  expect(await paper(page)).toBe(DARK);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Play' })).toBeVisible();
  expect(await paper(page)).toBe(DARK);

  await page.getByRole('button', { name: 'Progress' }).click();
  await page.getByText('Settings', { exact: true }).click();
  await choose('system');
  expect(await paper(page)).toBe(LIGHT);
});
