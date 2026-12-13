import { chromium } from '@playwright/test';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE:', m.text()));
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Nouvelle expédition|New Expedition/i }).first().click();
await page.waitForTimeout(1600);
const gotIt = page.getByRole('button', { name: /Compris|Got it/ });
if (await gotIt.count()) await gotIt.click();
await page.keyboard.press('Tab');
await page.waitForTimeout(500);
for (const [label, file] of [['Laboratoire', 'v2-lab'], ['Atelier', 'v2-workshop'], ['Codex', 'v2-codex-datapad']]) {
  const tab = page.locator('.tabs button', { hasText: label });
  if (await tab.count()) { await tab.first().click(); await page.waitForTimeout(500); await page.screenshot({ path: `/tmp/genesis-shots/${file}.png` }); }
}
// free protocol
await page.locator('.tabs button', { hasText: 'Laboratoire' }).click();
await page.waitForTimeout(300);
const free = page.locator('.lab-switch button', { hasText: 'Protocole libre' });
if (await free.count()) { await free.click(); await page.waitForTimeout(400); await page.screenshot({ path: '/tmp/genesis-shots/v2-protocol.png' }); }
// workshop interactions
await page.locator('.tabs button', { hasText: 'Atelier' }).click();
await page.waitForTimeout(300);
const test = page.getByRole('button', { name: /Tester le prototype/ });
if (await test.count()) { await test.click(); await page.waitForTimeout(400); await page.screenshot({ path: '/tmp/genesis-shots/v2-workshop-tested.png' }); console.log('tested:', (await page.locator('.tested').textContent())?.replace(/\s+/g,' ').slice(0,200)); }
await browser.close();
console.log('v2 ui done');
