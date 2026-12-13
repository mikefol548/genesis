import { expect, test, type Page } from '@playwright/test';

/**
 * First-expedition end-to-end path on the real product build:
 * title → tutorial → walk → proximity interaction → scan → sample →
 * datapad laboratory (E002, E003) → hypothesis → evidence → validation →
 * Resonance Scanner → sealed fault signal.
 */
/** Click a point of interest using the scene's real projected position. */
async function clickPoi(page: Page, poiId: string): Promise<void> {
	const raw = await page.locator('.canvas-host').getAttribute('data-poi-positions');
	const positions = JSON.parse(raw ?? '[]') as { id: string; x: number; y: number }[];
	const point = positions.find((p) => p.id === poiId);
	if (!point) throw new Error(`POI ${poiId} is not in the scene`);
	await page.locator('canvas').click({ position: { x: point.x, y: point.y - 30 } });
}

/** Walk right until the explorer is near the given POI (or fail). */
async function walkToPoi(page: Page, poiId: string, maxMs = 180_000): Promise<void> {
	const host = page.locator('.canvas-host');
	await page.keyboard.down('ArrowRight');
	const started = Date.now();
	try {
		while (Date.now() - started < maxMs) {
			const nearby = await host.getAttribute('data-nearby');
			if (nearby === poiId) return;
			await page.waitForTimeout(300);
		}
		throw new Error(`Explorer never reached ${poiId}`);
	} finally {
		await page.keyboard.up('ArrowRight');
	}
}

async function setRange(page: Page, scope: string, index: number, value: number): Promise<void> {
	await page.locator(`${scope} input[type=range]`).nth(index).evaluate((el, v) => {
		(el as HTMLInputElement).value = String(v);
		el.dispatchEvent(new Event('input', { bubbles: true }));
	}, value);
}

test('completes the first expedition and unlocks the Resonance Scanner', async ({ page }) => {
	test.setTimeout(600_000);
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Genesis' })).toBeVisible();
	await page.getByRole('button', { name: /Nouvelle expédition|New Expedition/i }).first().click();
	await expect(page.locator('canvas')).toBeVisible({ timeout: 45_000 });
	await page.waitForTimeout(1800);

	// Tutorial
	const gotIt = page.getByRole('button', { name: /Compris|Got it/ });
	if (await gotIt.count()) await gotIt.first().click();

	// Examine the Glass Vein by clicking it in the world, then scan it.
	await clickPoi(page, 'POI-VEYRITE');
	await expect(page.getByRole('heading', { name: /Veine de Verre|Glass Vein/ })).toBeVisible();
	await page.getByRole('button', { name: /Sismomètre|Seismometer/ }).click();
	await expect(page.getByText(/OBSERVATIONS ENREGISTRÉES|RECORDED OBSERVATIONS/)).toBeVisible();

	// Close the inspector so the explorer can move again.
	await page.locator('.inspector .close').click();

	// Walk to Lumen Roots, interact with E, scan and sample.
	await walkToPoi(page, 'POI-AURALIS');
	await page.keyboard.press('e');
	await expect(page.getByRole('heading', { name: /Racines Lumineuses|Lumen Roots/ })).toBeVisible();
	await page.getByRole('button', { name: /Scanner multispectral|Multispectral scanner/ }).click();
	await page.getByRole('button', { name: /Prélever un échantillon|Collect specimen/ }).click();
	await expect(page.getByText(/SPC-/)).toBeVisible();
	await page.locator('.inspector .close').click();

	// DataPad → laboratory: E002 at resonance, then E003.
	await page.keyboard.press('Tab');
	await expect(page.locator('.datapad')).toBeVisible();
	await page.locator('.tabs button', { hasText: /Laboratoire|Laboratory/ }).click();
	await page.locator('.exp-item', { hasText: 'E002' }).click();
	await setRange(page, '.datapad .controls', 0, 7.83);
	await page.getByRole('button', { name: /Lancer l’expérience|Run experiment/ }).click();
	await expect(page.locator('.latest .amber')).toBeVisible();

	await page.locator('.exp-item', { hasText: 'E003' }).click();
	await setRange(page, '.datapad .controls', 0, 7.83);
	await page.getByRole('button', { name: /Lancer l’expérience|Run experiment/ }).click();
	await expect(page.locator('.latest')).toContainText(/mécanosensible|mechano-sensitive/i);

	// Journal: player hypothesis, evidence, deterministic validation.
	await page.locator('.tabs button', { hasText: /Journal/ }).click();
	await page.getByPlaceholder(/Question à laquelle|Question you are trying/).fill('Qu’est-ce qui module la lumière d’Auralis ?');
	await page.getByPlaceholder(/Votre hypothèse|Your hypothesis/).fill('La résonance du Veyrite pilote la lumière d’Auralis, pas la lumière ambiante.');
	await page.getByRole('button', { name: /Enregistrer l’hypothèse|Record hypothesis/ }).click();

	const evidenceSelect = page.locator('.datapad .link-row select').first();
	const values = await evidenceSelect.locator('option').evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
	const e002 = values.find((v) => v.startsWith('RUN-E002'));
	const e003 = values.find((v) => v.startsWith('RUN-E003'));
	expect(e002).toBeTruthy();
	expect(e003).toBeTruthy();
	await evidenceSelect.selectOption(e002!);
	await page.getByRole('button', { name: /^Lier$|^Link$/ }).click();
	await evidenceSelect.selectOption(e003!);
	await page.getByRole('button', { name: /^Lier$|^Link$/ }).click();

	await page.getByRole('button', { name: /Valider la découverte|Validate discovery/ }).click();
	await expect(page.getByText(/DÉCOUVERTE VALIDÉE|DISCOVERY VALIDATED/)).toBeVisible();
	await page.keyboard.press('Escape');

	// The unlock changes the field kit: walk to the fault and use the scanner.
	await walkToPoi(page, 'POI-FAULT', 300_000);
	await page.keyboard.press('e');
	await expect(page.getByRole('heading', { name: /Faille de Résonance|Resonance Fault/ })).toBeVisible();
	await page.getByRole('button', { name: /Scanner de résonance|Resonance scanner/ }).click();
	await expect(page.locator('.obs-note').last()).toContainText(/ouverture de résonance|resonance aperture|fréquence du bassin|basin frequency/i);
});
