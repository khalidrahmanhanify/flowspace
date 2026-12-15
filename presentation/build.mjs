#!/usr/bin/env node
// Builds presentation/dist/FlowSpace-Presentation.html: one self-contained file (Three.js,
// styles, font and every screen capture inlined) that runs offline by double-clicking it.
import { build } from 'vite';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const bundleDir = join(here, 'dist/bundle');

await build({ configFile: join(here, 'vite.config.mjs') });

let html = readFileSync(join(bundleDir, 'index.html'), 'utf8');
const assets = join(bundleDir, 'assets');
const files = readdirSync(assets);

html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/assets\/([^"]+)"[^>]*>/g, (_, f) => {
  return `<style>${readFileSync(join(assets, f), 'utf8')}</style>`;
});
html = html.replace(
  /<script type="module"[^>]*src="\.\/assets\/([^"]+)"[^>]*><\/script>/g,
  (_, f) => {
    const js = readFileSync(join(assets, f), 'utf8').replace(/<\/script/gi, '<\\/script');
    return `<script type="module">${js}</script>`;
  },
);

const leftover = html.match(/\.\/assets\/[^"')\s]+/g);
if (leftover) {
  console.error('Unexpected external assets left in HTML:', leftover);
  process.exit(1);
}

const out = join(here, 'dist/FlowSpace-Presentation.html');
writeFileSync(out, html);
const mb = (statSync(out).size / 1024 / 1024).toFixed(1);
console.log(`✓ ${out} (${mb} MB, from ${files.length} bundled files)`);
