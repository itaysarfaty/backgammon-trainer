import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config';

/**
 * Browsers leave out `crypto.randomUUID` on plain http addresses other than localhost. The app needs it
 * for ids, so this adds it back, for this development server only.
 */
const RANDOM_UUID = `
  crypto.randomUUID ??= () =>
    '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
      (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));
`;

/** The development server for a phone on the same Wi-Fi: `npm run dev:phone`. */
export default mergeConfig(
  base,
  defineConfig({
    // Its own cache, so that it can run beside `npm run dev`.
    cacheDir: 'node_modules/.vite-phone',
    server: { host: true, port: 5174, strictPort: true, allowedHosts: ['.local'] },
    plugins: [
      {
        name: 'random-uuid-over-http',
        apply: 'serve',
        transformIndexHtml: () => [{ tag: 'script', children: RANDOM_UUID, injectTo: 'head-prepend' }],
      },
    ],
  }),
);
