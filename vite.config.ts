import { defineConfig } from 'vite';

// base relative pour fonctionner sur GitHub Pages (https://<user>.github.io/lapingame/)
export default defineConfig({
  base: './',
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 2000 }
});
