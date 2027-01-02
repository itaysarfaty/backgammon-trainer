import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { builtAt } from './vite.built-at.ts';

/** Above the engine's 23 MB. Workbox leaves out larger files with only a warning. */
const MAX_PRECACHED_BYTES = 30 * 1024 * 1024;

export default defineConfig({
  plugins: [
    react(),
    builtAt(fileURLToPath(new URL('src', import.meta.url))),
    VitePWA({
      // src/infrastructure/service-worker.ts registers it.
      injectRegister: false,
      includeManifestIcons: false,
      workbox: {
        globPatterns: ['**/*.{html,js,css,wasm,woff2,png,webmanifest}'],
        maximumFileSizeToCacheInBytes: MAX_PRECACHED_BYTES,
        // A saved new version serves the next start of the app at once. Waiting for every old page
        // to close isn't reliable on an iPhone, which keeps an app in memory after it is left.
        skipWaiting: true,
        // Lets the first visit load the engine from the files just saved.
        clientsClaim: true,
        // The name already has a content hash, so an update downloads the engine only when it changed.
        dontCacheBustURLsMatching: /^assets\//,
      },
      manifest: {
        name: 'Backgammon Trainer',
        short_name: 'Backgammon',
        description: 'Play backgammon against GNU Backgammon and drill your mistakes, offline.',
        id: '/',
        start_url: '/',
        display: 'standalone',
        background_color: '#f8f5ee',
        theme_color: '#f8f5ee',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
