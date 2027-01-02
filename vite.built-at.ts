import { readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Gives the app the time of its version. A build has its own time. A development server runs for days while the
 * code changes, so each page that it serves gets the time of the latest change to `folder` instead.
 */
export function builtAt(folder: string): Plugin[] {
  return [
    {
      name: 'built-at',
      apply: 'build',
      config: () => ({ define: { __BUILT_AT__: JSON.stringify(new Date().toISOString()) } }),
    },
    {
      name: 'changed-at',
      apply: 'serve',
      transformIndexHtml: async () => {
        const changedAt = JSON.stringify((await latestChange(folder)).toISOString());
        return [{ tag: 'script', children: `globalThis.__BUILT_AT__ = ${changedAt};`, injectTo: 'head-prepend' }];
      },
    },
  ];
}

/** When a file in the folder, or in one of its folders, last changed. */
async function latestChange(folder: string): Promise<Date> {
  const entries = await readdir(folder, { recursive: true });
  const times = await Promise.all(entries.map(async (entry) => (await stat(join(folder, entry))).mtimeMs));
  return new Date(Math.max(...times));
}
