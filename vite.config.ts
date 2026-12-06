import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// Zwei Einstiegsseiten: index.html (Verwaltung) und mini.html (Mini-Seite).
// base './' hält die Adressen relativ, wie bisher (GitHub Pages, QR-Codes, PWA).
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        mini: resolve(__dirname, 'mini.html'),
      },
    },
  },
});
