import { cp, mkdtemp, readFile, rename, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { preview, type PreviewServer } from 'vite';
import { BAD, openGame, play } from './saved-game';
import { saveReviewedGame, saveWeakCapturing } from './storage';

const URL = 'http://localhost:4174/';
let folder: string;
let server: PreviewServer;

test.beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'trainer-'));
  await cp('dist', folder, { recursive: true });
  server = await preview({
    build: { outDir: folder },
    preview: { port: 4174, strictPort: true },
    logLevel: 'error',
  });
});

test.afterEach(() => server.close());

/** Publishes a version with another title and, as in every build, another name for the script. */
async function publish(title: string): Promise<void> {
  const page = join(folder, 'index.html');
  const html = await readFile(page, 'utf8');
  const script = /assets\/index-[^"]*\.js/.exec(html)?.[0] ?? '';
  const newScript = `assets/index-${title}.js`;
  const worker = join(folder, 'sw.js');
  const revision = /(url:"index\.html",revision:")[^"]*/;
  const files = await readFile(worker, 'utf8');
  expect(files).toMatch(revision);
  expect(files).toContain(`"${script}"`);

  await rename(join(folder, script), join(folder, newScript));
  await writeFile(page, html.replace(script, newScript).replace(/<title>.*<\/title>/, `<title>${title}</title>`));
  await writeFile(worker, files.replace(script, newScript).replace(revision, `$1${title}`));
}

/** Installs the app and starts a game. */
async function install(page: Page): Promise<void> {
  await page.goto(URL);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByText(/Works offline/)).toBeVisible();
  await expect(page.getByText('Up to date')).toBeVisible();
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.getByText(/Tap a checker|Bring back your captured checker/)).toBeVisible();
}

/** Leaves the app and comes back to it, as the page sees it. */
async function comeBack(page: Page): Promise<void> {
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}

test('moves to a new version right after it is opened, and keeps the game', async ({ page }) => {
  await install(page);
  await publish('Second');
  await page.reload();
  await expect(page).toHaveTitle('Second');
  await expect(page.getByText(/Tap a checker|Bring back your captured checker/)).toBeVisible();
});

test('notices a new version that took over before the app had started', async ({ page }) => {
  await install(page);
  await publish('Second');
  // Opening the saved games takes until the browser's own check has replaced the service worker.
  await page.addInitScript(() => {
    const open = indexedDB.open.bind(indexedDB);
    const takenOver = new Promise((resolve) => {
      // The app must start after the event, not in the middle of it.
      navigator.serviceWorker.addEventListener('controllerchange', () => setTimeout(resolve, 100));
    });
    if (document.cookie.includes('delayed')) return;
    document.cookie = 'delayed=1';
    indexedDB.open = (...request) => {
      const opening = open(...request);
      const listen = opening.addEventListener.bind(opening);
      opening.addEventListener = (type: string, listener: EventListenerOrEventListenerObject) => {
        listen(type, (event) => {
          void takenOver.then(() => {
            if (typeof listener === 'function') listener.call(opening, event);
          });
        });
      };
      return opening;
    };
  });
  await page.reload();
  await expect(page).toHaveTitle('Second');
  await expect(page.getByText(/Tap a checker|Bring back your captured checker/)).toBeVisible();
});

test('finds a new version when it comes back into view', async ({ page }) => {
  await install(page);
  await publish('Second');
  await comeBack(page);
  await expect(page).toHaveTitle('Second');
  await expect(page.getByText(/Tap a checker|Bring back your captured checker/)).toBeVisible();
});

test('never restarts a half-made turn by itself', async ({ page }) => {
  await install(page);
  await page.getByRole('button', { name: /can move/ }).first().click();
  await page.getByRole('button', { name: /legal destination/ }).first().click();
  const undo = page.getByRole('button', { name: 'Undo' });
  await expect(undo).toBeVisible();
  await publish('Second');
  await comeBack(page);
  await expect(page.getByText('update ready')).toBeAttached();
  await comeBack(page);
  await expect(undo).toBeVisible();
  await expect(page).toHaveTitle('Backgammon Trainer');

  await page.getByRole('button', { name: /^Settings/ }).click();
  await page.getByRole('button', { name: 'Update now' }).click();
  await expect(page).toHaveTitle('Second');
});

test('never restarts a second try by itself', async ({ page }) => {
  await page.goto(URL);
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByText(/Works offline/)).toBeVisible();
  await page.getByRole('button', { name: 'Play' }).click();
  await openGame(page);
  await play(page, ...BAD);
  const clue = page.getByText('Not quite. Try again?');
  await expect(clue).toBeVisible();
  await publish('Second');
  await comeBack(page);
  await expect(page.getByText('update ready')).toBeAttached();
  await comeBack(page);
  await expect(clue).toBeVisible();
  await expect(page).toHaveTitle('Backgammon Trainer');
});

test('never restarts a round of practice by itself, also while I look at another screen', async ({ page }) => {
  await install(page);
  await saveWeakCapturing(page);
  await page.getByRole('button', { name: 'Progress' }).click();
  await page.getByRole('region', { name: 'Work on next' }).getByRole('button').click();
  await page.getByRole('button', { name: 'Practice' }).click();
  await expect(page.getByText('1 of 5')).toBeVisible();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await publish('Second');
  await comeBack(page);
  await expect(page.getByText('update ready')).toBeAttached();
  await comeBack(page);
  await page.getByRole('button', { name: 'Progress' }).click();
  await expect(page.getByText('1 of 5')).toBeVisible();
  await expect(page).toHaveTitle('Backgammon Trainer');

  // Once I've left it, nothing is in the way.
  await page.getByRole('button', { name: 'Stop' }).click();
  await comeBack(page);
  await expect(page).toHaveTitle('Second');
});

test('never restarts while I play on from a mistake, also while I look at another screen', async ({ page }) => {
  await install(page);
  await saveReviewedGame(page, 'start');
  await page.getByRole('button', { name: 'Review' }).click();
  await page.getByRole('button', { name: 'Play from here' }).click();
  await expect(page.getByText('doesn’t count')).toBeVisible();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await publish('Second');
  await comeBack(page);
  await expect(page.getByText('update ready')).toBeAttached();
  await comeBack(page);
  await page.getByRole('button', { name: 'Review' }).click();
  await expect(page.getByText('doesn’t count')).toBeVisible();
  await expect(page).toHaveTitle('Backgammon Trainer');
});
