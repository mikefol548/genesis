import { describe, expect, it } from 'vitest';
import { ART_MANIFEST, ESSENTIAL_ASSETS, assetByKey } from '$lib/art/manifest';

describe('art asset manifest', () => {
	it('has unique keys', () => {
		expect(new Set(ART_MANIFEST.map((a) => a.key)).size).toBe(ART_MANIFEST.length);
	});

	it('uses the documented file tree and naming conventions', () => {
		for (const asset of ART_MANIFEST) {
			expect(asset.path.startsWith('/art/')).toBe(true);
			expect(asset.path).toMatch(/^\/art\/[a-z0-9/.-]+$/);
			expect(asset.path).toMatch(/\.(png|webp|json)$/);
			expect(asset.path).not.toContain(' ');
		}
	});

	it('declares valid dimensions and resolution', () => {
		for (const asset of ART_MANIFEST) {
			expect(asset.width).toBeGreaterThan(0);
			expect(asset.height).toBeGreaterThan(0);
			expect(asset.resolution ?? 1).toBeGreaterThanOrEqual(1);
		}
	});

	it('requires anchors on world-placed props and organisms', () => {
		for (const asset of ART_MANIFEST.filter((a) => a.category === 'poi' || a.category === 'organism')) {
			expect(asset.anchor).toBeDefined();
		}
	});

	it('keeps a non-empty essential set', () => {
		expect(ESSENTIAL_ASSETS.length).toBeGreaterThan(5);
		expect(ESSENTIAL_ASSETS).toContain('character.explorer');
	});

	it('declares every parallax layer for every region', () => {
		for (const biome of ['SHALLOWS', 'GLASS_TERRACE', 'DEEP_GALLERY']) {
			for (const layer of ['sky', 'far', 'mid', 'ridge']) {
				expect(assetByKey(`bg.${biome}.${layer}`)).toBeDefined();
			}
		}
	});

	it('declares modular organism parts for every body plan', () => {
		for (const plan of ['radial', 'stalk', 'crawler', 'filament', 'drift']) {
			expect(ART_MANIFEST.some((a) => a.key.startsWith(`organism.${plan}.core`))).toBe(true);
		}
		for (const type of ['tendril', 'fin', 'spore', 'leg', 'frond']) {
			expect(assetByKey(`organism.appendage.${type}`)).toBeDefined();
		}
	});
});
