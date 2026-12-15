import { defineConfig } from 'vite';
import { fileURLToPath, URL } from 'node:url';

// Builds the 3D presentation. Every asset (screens, font) is inlined so build.mjs can produce
// one self-contained HTML file that works offline.
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  logLevel: 'warn',
  server: { port: 5180 },
  build: {
    outDir: 'dist/bundle',
    emptyOutDir: true,
    assetsInlineLimit: () => true,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 10000,
    target: 'es2022',
  },
});
