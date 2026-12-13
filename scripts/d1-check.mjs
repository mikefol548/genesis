import { chromium } from '@playwright/test';

const BASE = process.env.GENESIS_URL ?? 'http://localhost:5173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE:', m.text()));
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /New Expedition/i }).first().click();
await page.waitForTimeout(1500);
const save = await page.evaluate(async () => {
	const raw = localStorage.getItem('genesis.expedition.v1');
	const id = JSON.parse(raw).meta.id;
	const res = await fetch('/api/expedition', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ session: raw })
	});
	const saved = { status: res.status, body: await res.text() };
	const get = await fetch(`/api/expedition?id=${id}`);
	return { saved, loaded: { status: get.status, body: (await get.text()).slice(0, 300) } };
});
console.log(JSON.stringify(save, null, 2));
await browser.close();
