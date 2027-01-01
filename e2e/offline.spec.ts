import { expect, type Page, test } from '@playwright/test';
import { preview } from 'vite';

/** Taps legal checkers and destinations until the turn can be confirmed. */
async function playAnyMove(page: Page): Promise<void> {
  const confirm = page.getByRole('button', { name: 'Confirm' });
  const destination = page.getByRole('button', { name: /legal destination/ }).first();
  const bearOff = page.getByRole('button', { name: 'Bear off' });
  for (let step = 0; step < 4 && !(await confirm.isVisible()); step++) {
    const canPlace = (await destination.isVisible()) || (await bearOff.isVisible());
    if (!canPlace) await page.getByRole('button', { name: /can move/ }).first().click();
    if (await bearOff.isVisible()) await bearOff.click();
    else await destination.click();
  }
  await confirm.click();
}

test('works offline from a cold start: resume, play, drill and progress', async ({ context }) => {
  const server = await preview({ preview: { port: 4173, strictPort: true }, logLevel: 'error' });
  const url = 'http://localhost:4173/';

  const first = await context.newPage();
  await first.goto(url);
  await first.getByRole('button', { name: 'New game' }).click();
  await first.getByRole('button', { name: 'Progress' }).click();
  await expect(first.getByText('Ready to use offline.')).toBeVisible();

  // Going offline in the browser alone would still let a service worker reach the server.
  await server.close();
  await context.setOffline(true);
  await first.reload();
  await expect(first.getByRole('region', { name: 'Play' })).toBeVisible();
  await first.close();

  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(url);

  // The game that was started online is still there, with its roll.
  const myTurn = page.getByText('Your turn. Tap a checker').or(page.getByText(/Tap where/));
  await expect(myTurn).toBeVisible();
  await playAnyMove(page);
  const continueGame = page.getByRole('button', { name: 'Continue game' });
  const engineRolled = page.getByText(/Computer rolled/);
  const nextTurn = myTurn.or(page.getByRole('button', { name: 'Skip turn' }));
  await expect(continueGame.or(nextTurn)).toBeVisible();
  if (await continueGame.isVisible()) {
    await expect(page.getByRole('button', { name: /^Best move/ })).toBeVisible();
    await continueGame.click();
  }
  await expect(nextTurn).toBeVisible();
  await expect(engineRolled).toBeVisible();

  await page.getByRole('button', { name: 'Drill' }).click();
  for (let position = 1; position <= 10; position++) {
    await expect(page.getByText(`${position} of 10`)).toBeVisible();
    await playAnyMove(page);
    await page.getByRole('button', { name: 'Next' }).click();
  }
  await expect(page.getByText(/\d+ of 10 correct/)).toBeVisible();

  await page.getByRole('button', { name: 'Progress' }).click();
  await expect(page.getByText(/You lose .* points per move/)).toBeVisible();
  expect(errors).toEqual([]);
});
