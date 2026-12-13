import { chromium } from '@playwright/test';
const BASE = process.env.GENESIS_URL ?? 'http://localhost:5180';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('PAGEERROR:', e.message); });
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); } else if (m.text().startsWith('[art]')) console.log('ART:', m.text()); });

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: '/tmp/genesis-shots/art-01-title.png' });

await page.getByRole('button', { name: /Nouvelle expédition|New Expedition/i }).first().click();
await page.waitForTimeout(2200);
const gotIt = page.getByRole('button', { name: /Compris|Got it/ });
if (await gotIt.count()) await gotIt.first().click();
await page.waitForTimeout(600);
await page.screenshot({ path: '/tmp/genesis-shots/art-02-start.png' });

const host = page.locator('.canvas-host');
console.log('art loaded:', await host.getAttribute('data-art-loaded'), 'missing:', await host.getAttribute('data-art-missing'), 'x:', await host.getAttribute('data-player-x'));

await page.keyboard.down('ArrowRight');
await page.waitForTimeout(4000);
await page.keyboard.up('ArrowRight');
await page.waitForTimeout(400);
console.log('after walk x:', await host.getAttribute('data-player-x'), 'camera:', await host.getAttribute('data-camera-x'));
await page.screenshot({ path: '/tmp/genesis-shots/art-03-walk.png' });

await page.keyboard.down('ArrowRight');
await page.waitForTimeout(6000);
await page.keyboard.up('ArrowRight');
await page.waitForTimeout(400);
console.log('further x:', await host.getAttribute('data-player-x'), 'nearby:', await host.getAttribute('data-nearby'));
await page.screenshot({ path: '/tmp/genesis-shots/art-04-far.png' });

console.log('console errors:', errors.length);
await browser.close();
