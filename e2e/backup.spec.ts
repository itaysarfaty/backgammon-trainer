import { expect, test } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';

let server: PreviewServer;

test.beforeAll(async () => {
  server = await preview({ preview: { port: 4180, strictPort: true }, logLevel: 'error' });
});

test.afterAll(() => server.close());

test('saves a copy, and restores it only after I confirm', async ({ page }) => {
  await page.addInitScript(() => {
    // Without sharing, the copy is downloaded.
    Object.defineProperty(navigator, 'canShare', { value: () => false });
  });
  await page.goto('http://localhost:4180/');
  await page.getByRole('button', { name: 'Settings' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a copy' }).click();
  const copy = await (await download).path();

  const confirmation = page.getByRole('alertdialog', { name: 'Confirm restore' });
  await page.getByLabel('Restore').setInputFiles(copy);
  await confirmation.getByRole('button', { name: 'Cancel' }).click();
  await expect(confirmation).toBeHidden();

  await page.getByLabel('Restore').setInputFiles(copy);
  const restarted = page.waitForEvent('load');
  await confirmation.getByRole('button', { name: 'Replace my data' }).click();
  await restarted;
  await expect(page.getByRole('region', { name: 'Play' })).toBeVisible();
});

test('remembers whether to show what I can move', async ({ page }) => {
  await page.goto('http://localhost:4180/');
  await page.getByRole('button', { name: 'Settings' }).click();
  const choice = page.getByRole('switch', { name: 'Show what I can move' });
  await expect(choice).not.toBeChecked();
  await page.getByText('Puts a dot on those checkers.').click();
  await expect(choice).toBeChecked();
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(choice).toBeChecked();
});
