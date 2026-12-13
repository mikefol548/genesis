import { chromium } from '@playwright/test';

const BASE = process.env.GENESIS_URL ?? 'http://localhost:5173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE:', m.text()));

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Nouvelle expédition|New Expedition/i }).first().click();
await page.waitForTimeout(1600);
await page.goto(BASE + '/encyclopedia', { waitUntil: 'networkidle' });
await page.waitForTimeout(600);

const before = await page.locator('.species-card').count();
console.log('species before:', before);

await page.getByRole('button', { name: /Générer une espèce avec Savant/ }).click();
console.log('generation requested…');
await page.waitForSelector('.proposal, .gen-error', { timeout: 420_000 });
await page.waitForTimeout(400);
await page.screenshot({ path: '/tmp/genesis-shots/gen01-proposal.png', fullPage: true });

if (await page.locator('.gen-error').count()) {
	console.log('GEN ERROR:', (await page.locator('.gen-error').textContent())?.slice(0, 300));
} else {
	console.log('proposal:', (await page.locator('.proposal').textContent())?.replace(/\s+/g, ' ').slice(0, 500));
	const accept = page.getByRole('button', { name: /Accepter et intégrer au monde/ });
	if (await accept.count()) {
		await accept.click();
		await page.waitForTimeout(600);
		const after = await page.locator('.species-card').count();
		console.log('species after:', after, after > before ? 'PERSISTED' : 'NOT ADDED');
		await page.reload({ waitUntil: 'networkidle' });
		await page.waitForTimeout(600);
		console.log('species after reload:', await page.locator('.species-card').count());
	}
}
await browser.close();
