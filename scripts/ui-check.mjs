import { chromium } from '@playwright/test';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE:', m.text()));
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Nouvelle expédition|New Expedition/i }).first().click();
await page.waitForTimeout(1800);
await page.screenshot({ path: '/tmp/genesis-shots/g01-tutorial.png' });
const got = page.getByRole('button', { name: /Compris|Got it/ });
if (await got.count()) { await got.click(); await page.waitForTimeout(400); }
await page.screenshot({ path: '/tmp/genesis-shots/g02-world.png' });
// click the Veyrite POI (world x 1000, ground ~666, art centered ~-30)
await page.locator('canvas').click({ position: { x: 1000, y: 630 } });
await page.waitForTimeout(700);
await page.screenshot({ path: '/tmp/genesis-shots/g03-inspector.png' });
// scan with seismometer
const seis = page.getByRole('button', { name: /Sismomètre|Seismometer/ });
if (await seis.count()) { await seis.first().click(); await page.waitForTimeout(500); }
await page.screenshot({ path: '/tmp/genesis-shots/g04-observation.png' });
// close inspector then datapad
const close = page.locator('.inspector .close');
if (await close.count()) await close.click();
await page.keyboard.press('Tab');
await page.waitForTimeout(600);
await page.screenshot({ path: '/tmp/genesis-shots/g05-datapad-mission.png' });
for (const [label, file] of [['Journal', 'g06-datapad-journal'], ['Codex', 'g07-datapad-codex'], ['Archives', 'g08-datapad-archive'], ['Laboratoire', 'g09-datapad-lab']]) {
  const tab = page.locator('.tabs button', { hasText: label });
  if (await tab.count()) { await tab.first().click(); await page.waitForTimeout(500); await page.screenshot({ path: `/tmp/genesis-shots/${file}.png` }); }
}
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
console.log('nearby:', await page.locator('.canvas-host').getAttribute('data-nearby'));
await browser.close();
console.log('ui check done');
