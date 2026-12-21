import { defineConfig } from 'vite';
import { serviceWorker } from './pwa/plugin.js';

export default defineConfig({
  // Relative asset paths, so the built game works from any folder or host.
  base: './',
  plugins: [serviceWorker()], // offline support for the installed app
  build: {
    outDir: 'dist',
    target: 'es2020',
    modulePreload: { polyfill: false }, // single bundle, nothing to preload
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
});
