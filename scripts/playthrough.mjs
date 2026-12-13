import { chromium } from '@playwright/test';

const BASE = process.env.GENESIS_URL ?? 'http://localhost:5173';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE:', m.text()));
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));

const step = (name) => console.log('STEP:', name);
const canvasClick = async (x, y) => {
	await page.locator('canvas').click({ position: { x, y } });
	await page.waitForTimeout(500);
};

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /New Expedition/i }).first().click();
await page.waitForTimeout(2000);

step('scan Veyrite with seismometer + spectrometer');
await canvasClick(390, 390);
await page.getByRole('button', { name: /Seismometer/i }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: /Spectrometer/i }).click();
await page.waitForTimeout(400);

step('scan + collect Auralis');
await canvasClick(735, 350);
await page.getByRole('button', { name: /Multispectral scanner/i }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: /Luminometer/i }).click();
await page.waitForTimeout(400);
await page.getByRole('button', { name: /Collect specimen/i }).click();
await page.waitForTimeout(500);
console.log('energy/inventory:', await page.locator('.meter .val').allTextContents());

step('laboratory E002 at resonance');
await page.goto(BASE + '/lab', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Auralis biological response/i }).click();
await page.waitForTimeout(300);
const setRange = async (index, value) => {
	await page.locator('.controls input[type=range]').nth(index).evaluate((el, v) => {
		el.value = String(v);
		el.dispatchEvent(new Event('input', { bubbles: true }));
	}, value);
};
await setRange(0, 7.83);
await page.getByRole('button', { name: /Run experiment/i }).click();
await page.waitForTimeout(600);
console.log('E002 run:', (await page.locator('.run-detail .summary').textContent())?.slice(0, 120));

step('E003 controlled comparison at resonance');
await page.getByRole('button', { name: /Controlled stimulus comparison/i }).click();
await page.waitForTimeout(300);
await setRange(0, 7.83);
await page.getByRole('button', { name: /Run experiment/i }).click();
await page.waitForTimeout(600);
console.log('E003 run:', (await page.locator('.run-detail .summary').textContent())?.slice(0, 140));

step('journal: hypothesis + evidence + validation');
await page.goto(BASE + '/journal', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Hypotheses/i }).click();
await page.getByPlaceholder(/Question you are trying to answer/i).fill('What drives Auralis luminescence?');
await page.getByPlaceholder(/Your hypothesis/i).fill('Veyrite resonance drives Auralis light, not ambient light.');
await page.getByRole('button', { name: /Record hypothesis/i }).click();
await page.waitForTimeout(400);
const runs = await page.locator('.link-row select option').allTextContents();
console.log('evidence options:', runs.length);
const selects = page.locator('.link-row select');
const values = await selects.nth(0).locator('option').evaluateAll((opts) => opts.map((o) => o.value));
const e002 = values.find((v) => v.startsWith('RUN-E002'));
const e003 = values.find((v) => v.startsWith('RUN-E003'));
console.log('linking', e002, e003);
await selects.nth(0).selectOption(e002);
await page.getByRole('button', { name: /^Link$/ }).click();
await page.waitForTimeout(400);
await selects.nth(0).selectOption(e003);
await page.getByRole('button', { name: /^Link$/ }).click();
await page.waitForTimeout(400);
const validate = page.getByRole('button', { name: /Validate discovery/i });
console.log('validate enabled:', await validate.count(), await validate.isEnabled().catch(() => false));
if (await validate.count()) {
	await validate.click();
	await page.waitForTimeout(600);
}
console.log('toast:', await page.locator('.toast').textContent().catch(() => 'none'));
await page.screenshot({ path: '/tmp/genesis-shots/10-validated.png' });

step('expedition: resonance scanner on the fault');
await page.goto(BASE + '/expedition', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await canvasClick(825, 520);
await page.getByRole('button', { name: /Resonance scanner/i }).click();
await page.waitForTimeout(600);
await page.screenshot({ path: '/tmp/genesis-shots/11-scanner.png' });
console.log('scanner notes:', (await page.locator('.obs-note').last().textContent())?.slice(0, 160));

await browser.close();
console.log('PLAYTHROUGH OK');
