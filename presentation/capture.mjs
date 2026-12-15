#!/usr/bin/env node
// Captures FlowSpace screens for the 3D presentation, using the design-preview mode
// (fictional sample data, no backend). Start it first:
//   npx vite --mode design-preview --port 5174 --strictPort
// then:  npm run presentation:capture        (PW_CHANNEL=msedge reuses an installed browser)
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.PREVIEW_URL ?? 'http://localhost:5174';
const OUT = join(process.cwd(), 'presentation/src/screens');
const WS = `${BASE}/app/studio-north`;
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });

// The on-screen "Design preview" badge is useful while developing but would clutter slides;
// the presentation itself states that screens use sample data.
const HIDE_BADGE = 'div.fixed.bottom-3.left-3{display:none!important}';

async function shot(
  name,
  url,
  { width = 1440, height = 900, scale = 1.3, maxHeight = 1800, mobile = false, before } = {},
) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    isMobile: mobile,
    hasTouch: mobile,
  });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: HIDE_BADGE });
  await page.waitForTimeout(1200);
  if (before) await before(page);
  await page.waitForTimeout(500);
  const full = await page.evaluate(() => document.documentElement.scrollHeight);
  const clipH = Math.min(Math.max(full, height), maxHeight);
  const dialogOpen = (await page.locator('[role=dialog]').count()) > 0;
  await page.screenshot({
    path: join(OUT, `${name}.jpg`),
    type: 'jpeg',
    quality: 84,
    fullPage: !dialogOpen,
    clip: { x: 0, y: 0, width, height: dialogOpen ? height : clipH },
  });
  console.log(`✓ ${name}  ${width}×${dialogOpen ? height : clipH} @${scale}x`);
  await ctx.close();
}

await shot('landing', `${BASE}/`, { maxHeight: 1500 });
await shot('dashboard', `${WS}/dashboard`, { maxHeight: 1250 });
await shot('task-detail', `${WS}/dashboard`, {
  before: async (p) => {
    await p.getByRole('button', { name: /^UI design\./ }).click();
    await p.getByRole('button', { name: 'See details' }).click();
    await p.getByRole('dialog').waitFor();
  },
});
await shot('timeline-popover', `${WS}/dashboard`, {
  before: async (p) => {
    await p.getByRole('button', { name: /^UI design\./ }).click();
    await p.getByRole('button', { name: 'See details' }).waitFor();
  },
});
await shot('board', `${WS}/tasks`, { maxHeight: 1300 });
await shot('list', `${WS}/tasks?view=list`, { maxHeight: 1300 });
await shot('task-timeline', `${WS}/tasks?view=timeline`, { maxHeight: 1100 });
await shot('projects', `${WS}/projects`, { maxHeight: 1200 });
await shot('project-detail', `${WS}/projects`, {
  maxHeight: 1500,
  before: async (p) => {
    await p.getByRole('link', { name: 'Brand Refresh' }).first().click();
    await p.getByRole('heading', { level: 1, name: 'Brand Refresh' }).waitFor();
  },
});
await shot('team', `${WS}/team`, { maxHeight: 1300 });
await shot('invite', `${WS}/team`, {
  before: async (p) => {
    await p.getByRole('button', { name: 'Invite people' }).click();
    const d = p.getByRole('dialog');
    await d.getByLabel('Email (recommended)').fill('lemar@example.com');
    await d.getByRole('button', { name: 'Create invitation link' }).click();
    await d.getByText('Invitation link', { exact: true }).waitFor();
  },
});
await shot('events', `${WS}/events`, { maxHeight: 1100 });
await shot('analytics', `${WS}/analytics`, { maxHeight: 1500 });
await shot('search', `${WS}/dashboard`, {
  before: async (p) => {
    await p.keyboard.press('Control+k');
    await p.getByLabel('Search query').fill('design');
  },
});
await shot('notifications', `${WS}/dashboard`, {
  before: async (p) => {
    await p.getByRole('button', { name: /^Notifications/ }).click();
    await p.getByRole('heading', { name: 'Notifications' }).waitFor();
  },
});
await shot('mobile', `${WS}/dashboard`, {
  width: 390,
  height: 844,
  scale: 2,
  maxHeight: 1700,
  mobile: true,
});

await browser.close();
