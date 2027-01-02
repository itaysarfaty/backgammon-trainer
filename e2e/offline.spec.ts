import { expect, type Page, test } from '@playwright/test';
import { preview } from 'vite';

/** Taps legal checkers and destinations until the turn can be confirmed. */
async function playAnyMove(page: Page): Promise<void> {
  const confirm = page.getByRole('button', { name: 'Confirm' });
  const destination = page.getByRole('button', { name: /legal destination/ }).first();
  const bearOff = page.getByRole('button', { name: 'Take it off' });
  for (let step = 0; step < 4 && !(await confirm.isEnabled()); step++) {
    const canPlace = (await destination.isVisible()) || (await bearOff.isVisible());
    if (!canPlace) await page.getByRole('button', { name: /can move/ }).first().click();
    if (await bearOff.isVisible()) await bearOff.click();
    else await destination.click();
  }
  await confirm.click();
}

/** Answers a drill position, with a second try if the first is wrong. */
async function answerPosition(page: Page): Promise<void> {
  const next = page.getByRole('button', { name: 'Next' });
  const retry = page.getByText('Not quite. Try again');
  await playAnyMove(page);
  await expect(next.or(retry)).toBeVisible();
  if (await retry.isVisible()) await playAnyMove(page);
  await next.click();
}

test('works offline from a cold start: resume, play, drill and progress', async ({ context }) => {
  const server = await preview({ preview: { port: 4173, strictPort: true }, logLevel: 'error' });
  const url = 'http://localhost:4173/';

  const first = await context.newPage();
  await first.goto(url);
  await first.getByRole('button', { name: 'New game' }).click();
  await first.getByRole('button', { name: 'Settings' }).click();
  await expect(first.getByText(/Works offline/)).toBeVisible();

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

  // The app's own fonts are saved with it.
  const fonts = await page.evaluate(async () => {
    const loaded = await Promise.all(['16px "Atkinson Hyperlegible Next"', '16px "Geist Mono"'].map((font) => document.fonts.load(font)));
    return loaded.map((faces) => faces.length);
  });
  expect(fonts).toEqual([1, 1]);

  // The game that was started online is still there, with its roll.
  const myTurn = page.getByText(/Tap a checker|Bring back your captured checker/);
  await expect(myTurn).toBeVisible();
  await playAnyMove(page);
  // A costly mistake gets a second try.
  const keep = page.getByRole('button', { name: 'Keep mine' });
  const continueGame = page.getByRole('button', { name: 'Continue', exact: true });
  const engineRolled = page.getByText(/Computer’s last roll/);
  const nextTurn = myTurn.or(page.getByRole('button', { name: 'Skip turn' }));
  await expect(continueGame.or(engineRolled).or(keep)).toBeVisible();
  if (await keep.isVisible()) {
    await keep.click();
    await expect(continueGame).toBeVisible();
  }
  if (await continueGame.isVisible()) {
    await page.getByRole('button', { name: 'Best move' }).click();
    await expect(page.getByText('The best move', { exact: true })).toBeVisible();
    await continueGame.click();
  }
  await expect(nextTurn).toBeVisible();
  await expect(engineRolled).toBeVisible();

  await page.getByRole('button', { name: 'Drill' }).click();
  for (let position = 1; position <= 10; position++) {
    await expect(page.getByText(`${position} of 10`)).toBeVisible();
    await answerPosition(page);
  }
  const done = page.getByText('Done for today');
  const repeat = page.getByText('You missed this one. Once more');
  for (;;) {
    await expect(done.or(repeat)).toBeVisible();
    if (await done.isVisible()) break;
    await answerPosition(page);
  }

  await page.getByRole('button', { name: 'Progress' }).click();
  await expect(page.getByText('Still getting to know you')).toBeVisible();
  expect(errors).toEqual([]);
});
