import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/** Above the engine's 23 MB. Workbox leaves out larger files with only a warning. */
const MAX_PRECACHED_BYTES = 30 * 1024 * 1024;

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // A new version waits until the person asks for it or next starts the app.
      registerType: 'prompt',
      includeManifestIcons: false,
      workbox: {
        globPatterns: ['**/*.{html,js,css,wasm,png,webmanifest}'],
        maximumFileSizeToCacheInBytes: MAX_PRECACHED_BYTES,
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
        background_color: '#faf9f5',
        theme_color: '#faf9f5',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
