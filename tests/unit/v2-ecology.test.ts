import { describe, expect, it } from 'vitest';
import { createRegionState, createSpecies, stepRegion, type EcologyContext } from '$lib/v2/ecology';
import { generateRegion } from '$lib/v2/regions';

const region = generateRegion(1337, 0);
const ctx: EcologyContext = { seed: 1337, region, resonanceHz: 7.83, tidePhase: 0.2 };

function species(id: string, overrides: Parameters<typeof createSpecies>[0] extends never ? never : Partial<Parameters<typeof createSpecies>[0]> = {}) {
	return createSpecies({
		id,
		name: id,
		genus: 'Test',
		regionId: region.id,
		niche: region.niches[0],
		diet: 'phototroph',
		morphology: { bodyPlan: 'stalk', sizeCm: 30, segments: 4, symmetry: 2, hue: 0.4, glow: 0.5, appendages: [] },
		...overrides
	});
}

describe('V2 dynamic ecology', () => {
	it('is deterministic', () => {
		const state = createRegionState(region.id, [species('SPC-A'), species('SPC-B')]);
		const a = stepRegion(state, ctx, 12);
		const b = stepRegion(state, ctx, 12);
		expect(a).toEqual(b);
		expect(a.tick).toBe(12);
	});

	it('records a population history per species per day', () => {
		const state = createRegionState(region.id, [species('SPC-A')]);
		const next = stepRegion(state, ctx, 5);
		expect(next.history.length).toBe(5);
		expect(next.history.every((h) => h.regionId === region.id)).toBe(true);
	});

	it('makes predation measurably reduce the prey population', () => {
		const prey = species('SPC-PREY', { population: 80, carryingCapacity: 200 });
		const predator = species('SPC-PRED', {
			population: 40,
			carryingCapacity: 120,
			relationships: [{ targetSpeciesId: 'SPC-PREY', type: 'predation', strength: 1 }]
		});
		const withoutPredation = stepRegion(createRegionState(region.id, [{ ...prey }, { ...predator, relationships: [] }]), ctx, 20);
		const withPredation = stepRegion(createRegionState(region.id, [prey, predator]), ctx, 20);
		const preyWithout = withoutPredation.species.find((s) => s.id === 'SPC-PREY')!.population;
		const preyWith = withPredation.species.find((s) => s.id === 'SPC-PREY')!.population;
		expect(preyWith).toBeLessThan(preyWithout);
		expect(withPredation.species.find((s) => s.id === 'SPC-PRED')!.population).toBeGreaterThan(0);
	});

	it('creates a descendant species with recorded lineage, not arbitrary appearance', () => {
		const parent = species('SPC-ROOT', { population: 120, carryingCapacity: 260 });
		let state = createRegionState(region.id, [parent]);
		state = stepRegion(state, ctx, 24);
		const children = state.species.filter((s) => s.lineage.parentId === 'SPC-ROOT');
		expect(children.length).toBe(1);
		expect(children[0].lineage.generation).toBe(1);
		expect(children[0].provenance.source).toBe('evolution');
		const event = state.events.find((e) => e.kind === 'speciation');
		expect(event?.speciesId).toBe(children[0].id);
	});

	it('supports aggregated distant simulation with final snapshots only', () => {
		const state = createRegionState(region.id, [species('SPC-A'), species('SPC-B')]);
		const detailed = stepRegion(state, ctx, 8, { recordHistory: true });
		const aggregated = stepRegion(state, ctx, 8, { recordHistory: false });
		expect(detailed.history.length).toBe(16);
		expect(aggregated.history.length).toBe(2);
		expect(aggregated.history[0].tick).toBe(8);
		// Populations agree: aggregation changes recording, not the simulation.
		expect(aggregated.species.map((s) => s.population)).toEqual(detailed.species.map((s) => s.population));
	});

	it('keeps each region independent when stepped separately', () => {
		const a = stepRegion(createRegionState('REG-A', [species('SPC-A')]), ctx, 6);
		const b = stepRegion(createRegionState('REG-B', [species('SPC-B')]), ctx, 6);
		expect(a.species[0].id).toBe('SPC-A');
		expect(b.species[0].id).toBe('SPC-B');
		expect(a.history.every((h) => h.regionId === 'REG-A')).toBe(true);
	});
});
