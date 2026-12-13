/**
 * Parametric species helpers.
 *
 * `fallbackSpecies` is a deterministic, honestly-labelled substitute when the
 * Savant generator is unavailable. It is never presented as a Savant result.
 */
import type { RegionDefinition, RegionState, Species } from './contracts';
import { createSpecies, speciesId } from './ecology';
import { noise01 } from '$lib/sim/rng';

const GENERA = ['Aura', 'Lith', 'Kor', 'Vey', 'Nyx', 'Sel', 'Thal', 'Or'];
const EPITHETS = ['is', 'um', 'ae', 'on', 'yx', 'ora', 'ens', 'ida'];
const BODY_PLANS: Species['morphology']['bodyPlan'][] = ['radial', 'stalk', 'crawler', 'filament', 'drift'];
const DIETS: Species['diet'][] = ['mineral', 'phototroph', 'herbivore', 'detritivore', 'parasite'];

export function fallbackSpecies(seed: number, region: RegionDefinition, state: RegionState): Species {
	const index = state.species.length;
	const r = (key: string) => noise01(seed, `fallback:${region.id}:${index}:${key}`);
	const genus = GENERA[Math.floor(r('genus') * GENERA.length)];
	const name = `${genus}${EPITHETS[Math.floor(r('epithet') * EPITHETS.length)]}`;
	const targets = state.species.filter((s) => s.discovered);
	return createSpecies({
		id: speciesId(seed + index * 13, index),
		name,
		genus,
		regionId: region.id,
		niche: region.niches[Math.floor(r('niche') * region.niches.length)],
		diet: DIETS[Math.floor(r('diet') * DIETS.length)],
		morphology: {
			bodyPlan: BODY_PLANS[Math.floor(r('body') * BODY_PLANS.length)],
			sizeCm: 12 + r('size') * 120,
			segments: 2 + Math.floor(r('seg') * 8),
			symmetry: 2 + Math.floor(r('sym') * 5),
			hue: r('hue'),
			glow: r('glow'),
			appendages: [
				{ type: 'tendril', count: Math.floor(r('app') * 5), lengthCm: 4 + r('appl') * 22 }
			]
		},
		traits: {
			metabolicRate: 0.5 + r('met') * 1.3,
			growthRate: 0.5 + r('gro') * 1.3,
			mobility: r('mob'),
			photosensitivity: r('pho'),
			vibrationSensitivity: r('vib'),
			resilience: 0.2 + r('res') * 0.7
		},
		population: 15 + Math.floor(r('pop') * 40),
		carryingCapacity: 90 + Math.floor(r('k') * 150),
		relationships: targets.length
			? [{ targetSpeciesId: targets[Math.floor(r('rel') * targets.length)].id, type: 'competition', strength: 0.2 + r('rels') * 0.5 }]
			: [],
		discovered: true,
		source: 'seed',
		tick: state.tick
	});
}
