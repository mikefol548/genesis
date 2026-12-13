import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = 'http://localhost:5173';
const OUT = '/tmp/genesis-shots';
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (msg) => {
	if (msg.type() === 'error') console.log('CONSOLE ERROR:', msg.text());
});
page.on('pageerror', (err) => console.log('PAGE ERROR:', err.message));

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/01-title.png` });

// New expedition
const start = page.getByRole('button', { name: /New Expedition/i });
if (await start.count()) await start.first().click();
await page.waitForTimeout(2500);
await page.screenshot({ path: `${OUT}/02-expedition.png` });

// Click the Veyrite POI on the canvas (world 1600x900 centered in 1440x900)
const canvas = page.locator('canvas');
if (await canvas.count()) {
	await canvas.click({ position: { x: 390, y: 390 } });
	await page.waitForTimeout(700);
	await page.screenshot({ path: `${OUT}/03-veyrite-selected.png` });
	// scan with first instrument
	const scanBtn = page.getByRole('button', { name: /Multispectral scanner/i });
	if (await scanBtn.count()) {
		await scanBtn.first().click();
		await page.waitForTimeout(600);
		await page.screenshot({ path: `${OUT}/04-observation.png` });
	}
}

for (const [route, name] of [
	['/map', '05-map'],
	['/lab', '06-lab'],
	['/journal', '07-journal'],
	['/encyclopedia', '08-codex'],
	['/archive', '09-archive']
]) {
	await page.goto(BASE + route, { waitUntil: 'networkidle' });
	await page.waitForTimeout(600);
	await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false });
}

await browser.close();
console.log('done');
