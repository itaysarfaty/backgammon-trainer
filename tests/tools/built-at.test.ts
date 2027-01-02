import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { build, createServer } from 'vite';
import { builtAt } from '../../vite.built-at';

let root: string;
let source: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'built-at-'));
  source = join(root, 'src');
  await mkdir(join(source, 'ui'), { recursive: true });
  await writeFile(join(root, 'index.html'), '<script type="module" src="/src/main.js"></script>');
  await writeFile(join(source, 'main.js'), 'console.log(__BUILT_AT__);');
  await writeFile(join(source, 'ui', 'app.css'), '');
});

afterEach(() => rm(root, { recursive: true }));

async function changeAt(time: string): Promise<void> {
  for (const path of ['.', 'main.js', 'ui']) await utimes(join(source, path), 0, 0);
  await utimes(join(source, 'ui', 'app.css'), new Date(time), new Date(time));
}

it('a running development server gives each page the time of the latest change', async () => {
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, ws: false },
    plugins: builtAt(source),
  });
  try {
    for (const time of ['2027-01-01T10:00:00.000Z', '2027-01-02T18:18:14.000Z']) {
      await changeAt(time);
      expect(await server.transformIndexHtml('/', '<head></head>')).toContain(`__BUILT_AT__ = "${time}"`);
    }
  } finally {
    await server.close();
  }
});

it('a build has the time at which it was made', async () => {
  await changeAt('2027-01-01T10:00:00.000Z');
  const start = Date.now();
  const result = await build({
    root,
    configFile: false,
    logLevel: 'silent',
    build: { write: false },
    plugins: builtAt(source),
  });
  const files = [result].flat().flatMap((each) => ('output' in each ? each.output : []));
  const code = files.map((file) => (file.type === 'chunk' ? file.code : '')).join('');
  const time = Date.parse(/\d{4}-\d\d-\d\dT[\d:.]+Z/.exec(code)?.[0] ?? '');
  expect(time).toBeGreaterThanOrEqual(start);
  expect(time).toBeLessThanOrEqual(Date.now());
  expect(files.find(({ fileName }) => fileName === 'index.html')).not.toMatchObject({
    source: expect.stringContaining('__BUILT_AT__') as string,
  });
});
