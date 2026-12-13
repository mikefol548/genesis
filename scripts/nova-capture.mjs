import { chromium } from '@playwright/test';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:5180', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /Nouvelle expédition|New Expedition/i }).first().click();
await page.waitForTimeout(1800);
const gotIt = page.getByRole('button', { name: /Compris|Got it/ });
if (await gotIt.count()) await gotIt.first().click();
await page.getByRole('button', { name: /^NOVA$/ }).click();
await page.waitForTimeout(400);
const responsePromise = page.waitForResponse((r) => r.url().includes('/api/nova') && r.request().method() === 'POST', { timeout: 600000 });
await page.getByRole('button', { name: /Lancer l’investigation NOVA|Run NOVA investigation/ }).click();
const response = await responsePromise;
const data = await response.json();
console.log('HTTP', response.status());
if (data.ok) {
  console.log('claims:', data.investigation.claims.length, 'verified:', data.investigation.evidenceVerified);
  console.log('protocol:', data.investigation.suggestedProtocol ? JSON.stringify(data.investigation.suggestedProtocol).slice(0, 400) : 'none');
  console.log('blueprint:', data.investigation.suggestedBlueprint ? JSON.stringify(data.investigation.suggestedBlueprint).slice(0, 400) : 'none');
  console.log('usage:', JSON.stringify(data.usage));
} else {
  console.log('ISSUES:', JSON.stringify(data.issues ?? data.error, null, 1).slice(0, 1500));
  console.log('RAW tail:', String(data.raw ?? '').slice(-1800));
}
await browser.close();
