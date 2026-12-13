import { chromium } from '@playwright/test';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
await page.goto('http://localhost:4173', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Nouvelle expédition|New Expedition/i }).first().click();
await page.waitForTimeout(2000);
const gotIt = page.getByRole('button', { name: /Compris|Got it/ });
if (await gotIt.count()) await gotIt.click();
const host = page.locator('.canvas-host');
console.log('start', await host.getAttribute('data-player-x'));
await page.keyboard.down('ArrowRight');
for (let i = 0; i < 12; i++) {
  await page.waitForTimeout(2000);
  console.log((i+1)*2 + 's', await host.getAttribute('data-player-x'), 'nearby', await host.getAttribute('data-nearby'));
}
await page.keyboard.up('ArrowRight');
await browser.close();
