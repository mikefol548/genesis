import { describe, expect, it } from 'vitest';
import { createWorldRegions, discoverRegion, generateRegion, travelTo } from '$lib/v2/regions';

describe('V2 persistent regions', () => {
	it('generates the same region for the same seed and index', () => {
		const a = generateRegion(1337, 1);
		const b = generateRegion(1337, 1);
		expect(a).toEqual(b);
		expect(a.provenance.definitionHash).toBe(b.provenance.definitionHash);
		expect(a.provenance.definitionHash).toMatch(/^h[0-9a-f]+$/);
	});

	it('creates three regions with only the first discovered', () => {
		const world = createWorldRegions(1337);
		expect(world.regions.length).toBe(3);
		expect(world.regions.filter((r) => r.discovered).map((r) => r.id)).toEqual(['REG-SHALLOWS']);
		expect(world.regions.map((r) => r.biome)).toEqual(['SHALLOWS', 'GLASS_TERRACE', 'DEEP_GALLERY']);
	});

	it('refuses travel to an undiscovered region', () => {
		const world = createWorldRegions(1337);
		const res = travelTo(world, 'REG-DEEP_GALLERY');
		expect(res.ok).toBe(false);
		expect(res.error).toContain('non découverte');
	});

	it('preserves region state across travel', () => {
		let world = createWorldRegions(1337);
		world = discoverRegion(world, 'REG-GLASS_TERRACE');
		world.states['REG-SHALLOWS'].tick = 42;
		const res = travelTo(world, 'REG-GLASS_TERRACE');
		expect(res.ok).toBe(true);
		expect(res.world.currentRegionId).toBe('REG-GLASS_TERRACE');
		expect(res.world.states['REG-SHALLOWS'].tick).toBe(42);
		const back = travelTo(res.world, 'REG-SHALLOWS');
		expect(back.ok).toBe(true);
		expect(back.world.currentRegionId).toBe('REG-SHALLOWS');
	});

	it('seeds each region with living species', () => {
		const world = createWorldRegions(1337);
		for (const region of world.regions) {
			expect(world.states[region.id].species.length).toBe(3);
			expect(world.states[region.id].species.every((s) => s.population > 0)).toBe(true);
		}
	});
});
