// Draws the icons in build/ from the same Grosik that lives in the app. Run it after changing either of them.
// It needs a browser: run `npx playwright install chromium`, or set CHROMIUM_PATH to one you have.
// electron-builder turns the picture into the formats of each system.
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({ configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, ws: false } });
const { GrosikFace } = await vite.ssrLoadModule('/src/renderer/components/Grosik.tsx');
const { rosette } = await vite.ssrLoadModule('/src/renderer/components/Hero.tsx');
await vite.close();

const grosik = renderToStaticMarkup(createElement(GrosikFace));

// macOS draws a grey frame around icons that are not an 824 px rounded square on a 1024 px canvas.
const page = `<!doctype html>
<style>
  body { margin: 0; background: transparent; }
  .tile {
    position: absolute; inset: 100px; overflow: hidden; border-radius: 185px;
    background: linear-gradient(#1f8a5c, #14613f);
  }
  .tile > svg { position: absolute; }
  .pattern { inset: -160px; }
  .shadow { position: absolute; inset: 100px; border-radius: 185px; box-shadow: 0 10px 20px #0000004d; }
  .tile > .grosik { left: 67px; top: 38px; width: 690px; filter: drop-shadow(0 14px 14px #00000040); }
</style>
<div class="shadow"></div>
<div class="tile">
  <svg class="pattern" viewBox="-100 -100 200 200">
    <path d="${rosette(9, 22, 9)}" fill="none" stroke="#fff" stroke-width="0.4" opacity="0.24" />
  </svg>
  ${grosik.replace('<svg', '<svg class="grosik"')}
</div>`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const tab = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
await tab.setContent(page);
await writeFile('build/icon.png', await tab.screenshot({ omitBackground: true }));
// Windows shows icons without a margin.
await writeFile('build/icon-windows.png', await tab.screenshot({ omitBackground: true, clip: { x: 100, y: 100, width: 824, height: 824 } }));
await browser.close();
