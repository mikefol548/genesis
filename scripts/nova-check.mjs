import { chromium } from '@playwright/test';

const BASE = process.env.GENESIS_URL ?? 'http://localhost:5173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE:', m.text()));
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Nouvelle expédition|New Expedition/i }).first().click();
await page.waitForTimeout(1800);
const gotIt = page.getByRole('button', { name: /Compris|Got it/ });
if (await gotIt.count()) await gotIt.first().click();

await page.getByRole('button', { name: /^NOVA$/ }).click();
await page.waitForTimeout(500);
await page.screenshot({ path: '/tmp/genesis-shots/12-nova-panel.png' });
const stats = await page.locator('.context-stats').textContent();
console.log('CONTEXT STATS:', stats?.replace(/\s+/g, ' '));

await page.getByRole('button', { name: /Run NOVA investigation/i }).click();
console.log('investigation sent, waiting…');
await page.waitForSelector('.insight, .error', { timeout: 300_000 });
await page.waitForTimeout(500);
await page.screenshot({ path: '/tmp/genesis-shots/13-nova-result.png', fullPage: true });
if (await page.locator('.error').count()) {
	console.log('ERROR:', await page.locator('.error').textContent());
} else {
	console.log('INSIGHT:', (await page.locator('.lead').textContent())?.slice(0, 400));
	console.log('VERIFIED:', await page.locator('.verified, .warn').textContent());
	console.log('USAGE:', await page.locator('.usage').textContent());
	console.log('CLAIMS:', await page.locator('.claim').count());
	console.log('PROTOCOL PROPOSAL:', await page.locator('.proposal .prop-title').first().textContent().catch(() => 'none'));
	console.log('PROPOSAL COUNT:', await page.locator('.proposal').count());
}
await browser.close();
