import { describe, expect, it } from 'vitest';
import { validateSpeciesProposal } from '$lib/v2/generation';
import { createWorldRegions } from '$lib/v2/regions';
import type { SpeciesProposal } from '$lib/ai/generator';

const world = createWorldRegions(1337);
const region = world.regions[0];
const state = world.states[region.id];

function proposal(overrides: Partial<SpeciesProposal> = {}): SpeciesProposal {
	return {
		name: 'Testara',
		genus: 'Test',
		niche: region.niches[0],
		diet: 'mineral',
		morphology: { bodyPlan: 'radial', sizeCm: 40, segments: 4, symmetry: 5, hue: 0.3, glow: 0.4, appendages: [] },
		traits: { metabolicRate: 1, growthRate: 1, mobility: 0.3, photosensitivity: 0.4, vibrationSensitivity: 0.5, resilience: 0.5 },
		relationships: [{ targetSpeciesId: state.species[0].id, type: 'competition', strength: 0.2 }],
		rationale: 'Espèce de test cohérente avec la niche minérale.',
		confidence: 0.7,
		...overrides
	};
}

describe('V2 generation validation', () => {
	it('accepts a compatible proposal after the control simulation', () => {
		const result = validateSpeciesProposal(proposal(), region, state, 1337, state.species.length);
		expect(result.accepted).toBe(true);
		expect(result.species).toBeDefined();
		expect(result.controlSimulation?.viable).toBe(true);
	});

	it('rejects an unknown niche', () => {
		const result = validateSpeciesProposal(proposal({ niche: 'niche-impossible' }), region, state, 1337, 9);
		expect(result.accepted).toBe(false);
		expect(result.errors.join(' ')).toContain('Niche inconnue');
	});

	it('rejects a relationship to a non-existent species', () => {
		const result = validateSpeciesProposal(
			proposal({ relationships: [{ targetSpeciesId: 'SPC-GHOST-999', type: 'predation', strength: 0.5 }] }),
			region,
			state,
			1337,
			9
		);
		expect(result.accepted).toBe(false);
		expect(result.errors.join(' ')).toContain('espèce inexistante');
	});

	it('rejects a duplicate species name', () => {
		const result = validateSpeciesProposal(proposal({ name: state.species[0].name }), region, state, 1337, 9);
		expect(result.accepted).toBe(false);
		expect(result.errors.join(' ')).toContain('existe déjà');
	});

	it('is deterministic for the same proposal and seed', () => {
		const a = validateSpeciesProposal(proposal(), region, state, 1337, 9);
		const b = validateSpeciesProposal(proposal(), region, state, 1337, 9);
		expect(a.species?.id).toBe(b.species?.id);
		expect(a.controlSimulation).toEqual(b.controlSimulation);
	});
});
