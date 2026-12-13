import { expect, test, type Page } from '@playwright/test';

/**
 * First-expedition end-to-end path:
 * start → explore → scan → collect → experiment → hypothesis → evidence →
 * validate discovery → Resonance Scanner → new exploration affordance.
 *
 * Canvas coordinates are derived from the Pixar scene's layout rule:
 * scale = max(viewport / 1600x900), world centered.
 */
const WORLD = { w: 1600, h: 900 };
const POI = {
	veyrite: { x: 470, y: 390 },
	auralis: { x: 815, y: 350 },
	fault: { x: 905, y: 520 }
};

async function clickWorld(page: Page, point: { x: number; y: number }): Promise<void> {
	const canvas = page.locator('canvas');
	const box = await canvas.boundingBox();
	if (!box) throw new Error('Canvas is not visible');
	const scale = Math.max(box.width / WORLD.w, box.height / WORLD.h);
	const offsetX = (box.width - WORLD.w * scale) / 2;
	const offsetY = (box.height - WORLD.h * scale) / 2;
	await canvas.click({ position: { x: offsetX + point.x * scale, y: offsetY + point.y * scale } });
}

async function setRange(page: Page, index: number, value: number): Promise<void> {
	await page.locator('.controls input[type=range]').nth(index).evaluate((el, v) => {
		(el as HTMLInputElement).value = String(v);
		el.dispatchEvent(new Event('input', { bubbles: true }));
	}, value);
}

test('completes the first expedition and unlocks the Resonance Scanner', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Genesis' })).toBeVisible();
	await page.getByRole('button', { name: /New Expedition/i }).first().click();
	await expect(page.locator('canvas')).toBeVisible();
	await page.waitForTimeout(1500);

	// Explore: scan the Veyrite outcrop with two instruments.
	await clickWorld(page, POI.veyrite);
	await expect(page.getByRole('heading', { name: 'The Glass Vein' })).toBeVisible();
	await page.getByRole('button', { name: /Seismometer/i }).click();
	await page.getByRole('button', { name: /Spectrometer/i }).click();
	await expect(page.getByText(/RECORDED OBSERVATIONS · 2/)).toBeVisible();

	// Explore: scan and sample Auralis.
	await clickWorld(page, POI.auralis);
	await page.getByRole('button', { name: /Multispectral scanner/i }).click();
	await page.getByRole('button', { name: /Luminometer/i }).click();
	await page.getByRole('button', { name: /Collect specimen/i }).click();
	await expect(page.getByText(/Specimen SPC-/)).toBeVisible();

	// Laboratory: run E002 at resonance.
	await page.goto('/lab');
	await page.getByRole('button', { name: /Auralis biological response/i }).click();
	await setRange(page, 0, 7.83);
	await page.getByRole('button', { name: /Run experiment/i }).click();
	await expect(page.locator('.run-detail .summary')).toContainText(/responding strongly|Luminescence/i);

	// Laboratory: run E003 controlled comparison at resonance.
	await page.getByRole('button', { name: /Controlled stimulus comparison/i }).click();
	await setRange(page, 0, 7.83);
	await page.getByRole('button', { name: /Run experiment/i }).click();
	await expect(page.locator('.run-detail .summary')).toContainText(/mechano-sensitive|Vibration alone/i);

	// Journal: player-authored hypothesis.
	await page.goto('/journal');
	await page.getByRole('button', { name: /Hypotheses/i }).click();
	await page.getByPlaceholder(/Question you are trying to answer/i).fill('What drives Auralis luminescence?');
	await page.getByPlaceholder(/Your hypothesis/i).fill('Veyrite resonance drives Auralis light, not ambient light.');
	await page.getByRole('button', { name: /Record hypothesis/i }).click();

	// Link the two experimental runs as supporting evidence.
	const evidenceSelect = page.locator('.link-row select').first();
	const values = await evidenceSelect.locator('option').evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
	const e002 = values.find((v) => v.startsWith('RUN-E002'));
	const e003 = values.find((v) => v.startsWith('RUN-E003'));
	expect(e002).toBeTruthy();
	expect(e003).toBeTruthy();
	await evidenceSelect.selectOption(e002!);
	await page.getByRole('button', { name: /^Link$/ }).click();
	await evidenceSelect.selectOption(e003!);
	await page.getByRole('button', { name: /^Link$/ }).click();

	// Deterministic validation → discovery → technology unlock.
	await page.getByRole('button', { name: /Validate discovery/i }).click();
	await expect(page.getByText(/DISCOVERY VALIDATED/)).toBeVisible();
	await page.getByRole('button', { name: /Discoveries/i }).click();
	await expect(page.getByRole('heading', { name: 'Resonance Scanner' })).toBeVisible();

	// The unlock changes the field kit: the sealed fault now yields a signal.
	await page.goto('/expedition');
	await page.waitForTimeout(1500);
	await clickWorld(page, POI.fault);
	await page.getByRole('button', { name: /Resonance scanner/i }).click();
	await expect(page.locator('.obs-note').last()).toContainText(/resonance aperture|basin frequency/i);
});
