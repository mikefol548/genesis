/**
 * Persistent regional geography.
 *
 * Regions are generated once from the expedition seed, hashed for provenance
 * and never rewritten. Travelling between regions preserves each region's
 * ecological state and history.
 */
import type { Biome, RegionDefinition, RegionState, Species } from './contracts';
import { createRegionState, createSpecies, speciesId } from './ecology';
import { hashString, noise01 } from '$lib/sim/rng';
import { SHALLOWS_POIS } from '$lib/sim/world';
import type { PointOfInterest } from '$lib/domain/types';

export const REGION_ORDER: Biome[] = ['SHALLOWS', 'GLASS_TERRACE', 'DEEP_GALLERY'];

const BIOME_NAMES: Record<Biome, { name: string; niches: string[] }> = {
	SHALLOWS: {
		name: 'Les Hauts-Fonds',
		niches: ['surface-minérale', 'eau-peu-profonde', 'marge-lumineuse', 'creux-de-pâture']
	},
	GLASS_TERRACE: {
		name: 'La Terrasse de Verre',
		niches: ['face-cristalline', 'corniche-ventée', 'replat-sec', 'fissure-chaude']
	},
	DEEP_GALLERY: {
		name: 'La Galerie Profonde',
		niches: ['cavité', 'chimiosynthèse', 'eau-profonde', 'veine-résonante']
	}
};

function canonical(region: Omit<RegionDefinition, 'provenance'> & { provenance: Omit<RegionDefinition['provenance'], 'definitionHash'> }): string {
	return JSON.stringify({
		id: region.id,
		version: region.version,
		name: region.name,
		biome: region.biome,
		seed: region.seed,
		climate: region.climate,
		terrain: region.terrain,
		niches: region.niches
	});
}

/**
 * Generate a region deterministically. The same seed and index always produce
 * the same definition, including its hash.
 */
export function generateRegion(seed: number, index: number, tick = 0): RegionDefinition {
	const biome = REGION_ORDER[index % REGION_ORDER.length];
	const r = (key: string) => noise01(seed, `region:${index}:${key}`);
	const base = BIOME_NAMES[biome];
	const draft = {
		id: `REG-${biome}`,
		version: 1,
		name: base.name,
		biome,
		seed: (seed + index * 7919) >>> 0,
		climate: {
			temperatureC: 8 + r('temp') * 18,
			pressureBar: 0.92 + r('pressure') * 0.22,
			humidity: 0.35 + r('humidity') * 0.55,
			illuminationLux: biome === 'DEEP_GALLERY' ? 40 + r('lux') * 260 : 400 + r('lux') * 2600,
			waterSaturation: 0.2 + r('water') * 0.75
		},
		terrain: {
			roughness: 0.3 + r('rough') * 0.55,
			waterLevel: 0.35 + r('waterlevel') * 0.4,
			palette: {
				sky: Math.floor(r('sky') * 3),
				ground: Math.floor(r('ground') * 3),
				accent: Math.floor(r('accent') * 3)
			},
			groundAmplitude: 18 + r('amp') * 46,
			groundFrequency: 0.0011 + r('freq') * 0.0022
		},
		niches: base.niches,
		discovered: index === 0,
		source: 'seed' as const
	};
	const partial: RegionDefinition = {
		...draft,
		provenance: { createdAtTick: tick, definitionHash: '' }
	};
	const definitionHash = `h${hashString(canonical(partial)).toString(16)}`;
	return { ...partial, provenance: { ...partial.provenance, definitionHash } };
}

export function initialSpecies(region: RegionDefinition, seed: number, tick = 0): Species[] {
	const base = region.seed;
	const plans: { name: string; genus: string; body: Species['morphology']['bodyPlan']; diet: Species['diet']; niche: string; hue: number }[] = [
		{ name: 'Auralis', genus: 'Aura', body: 'stalk', diet: 'phototroph', niche: region.niches[2] ?? region.niches[0], hue: 0.42 },
		{ name: 'Lithara', genus: 'Lith', body: 'radial', diet: 'mineral', niche: region.niches[0], hue: 0.09 },
		{ name: 'Koru', genus: 'Kor', body: 'crawler', diet: 'herbivore', niche: region.niches[3] ?? region.niches[1], hue: 0.31 }
	];
	return plans.map((plan, i) =>
		createSpecies({
			id: speciesId(base, i),
			name: plan.name,
			genus: plan.genus,
			regionId: region.id,
			niche: plan.niche,
			diet: plan.diet,
			morphology: {
				bodyPlan: plan.body,
				sizeCm: 20 + noise01(seed, `size:${region.id}:${i}`) * 90,
				segments: 3 + Math.floor(noise01(seed, `seg:${region.id}:${i}`) * 6),
				symmetry: plan.body === 'radial' ? 5 : 2,
				hue: plan.hue,
				glow: 0.3 + noise01(seed, `glow:${region.id}:${i}`) * 0.6,
				appendages: [
					{ type: plan.body === 'crawler' ? 'leg' : plan.body === 'stalk' ? 'frond' : 'tendril', count: 2 + Math.floor(noise01(seed, `app:${region.id}:${i}`) * 4), lengthCm: 6 + noise01(seed, `appl:${region.id}:${i}`) * 20 }
				]
			},
			traits: {
				metabolicRate: 0.8 + noise01(seed, `met:${region.id}:${i}`) * 0.6,
				growthRate: 0.7 + noise01(seed, `gro:${region.id}:${i}`) * 0.9,
				mobility: plan.body === 'crawler' ? 0.8 : plan.body === 'stalk' ? 0.1 : 0.3,
				photosensitivity: plan.diet === 'phototroph' ? 0.9 : 0.3,
				vibrationSensitivity: 0.3 + noise01(seed, `vib:${region.id}:${i}`) * 0.6,
				resilience: 0.3 + noise01(seed, `res:${region.id}:${i}`) * 0.5
			},
			population: 30 + Math.floor(noise01(seed, `pop:${region.id}:${i}`) * 80),
			carryingCapacity: 120 + Math.floor(noise01(seed, `k:${region.id}:${i}`) * 180),
			discovered: true,
			source: 'seed',
			tick
		})
	);
}

export interface WorldRegions {
	regions: RegionDefinition[];
	states: Record<string, RegionState>;
	currentRegionId: string;
}

/** Create the persistent world of regions. Only the first is discovered. */
export function createWorldRegions(seed: number, tick = 0): WorldRegions {
	const regions = REGION_ORDER.map((_, i) => generateRegion(seed, i, tick));
	const states: Record<string, RegionState> = {};
	for (const region of regions) {
		states[region.id] = createRegionState(region.id, initialSpecies(region, seed, tick));
	}
	return { regions, states, currentRegionId: regions[0].id };
}

export function travelTo(world: WorldRegions, regionId: string): { ok: boolean; world: WorldRegions; error?: string } {
	const region = world.regions.find((r) => r.id === regionId);
	if (!region) return { ok: false, world, error: 'Région inconnue.' };
	if (!region.discovered) return { ok: false, world, error: 'Région non découverte : explorez la carte avant d’y voyager.' };
	return { ok: true, world: { ...world, currentRegionId: regionId } };
}

export function discoverRegion(world: WorldRegions, regionId: string): WorldRegions {
	return {
		...world,
		regions: world.regions.map((r) => (r.id === regionId ? { ...r, discovered: true } : r))
	};
}

export function currentRegion(world: WorldRegions): RegionDefinition {
	return world.regions.find((r) => r.id === world.currentRegionId) ?? world.regions[0];
}

export function currentRegionState(world: WorldRegions): RegionState {
	return world.states[world.currentRegionId];
}

/**
 * Points of interest of a region. The Shallows keep the hand-authored field
 * sites; other regions derive explorable sites from their living species, so a
 * newly generated species becomes a real place in the world.
 */
export function regionPois(region: RegionDefinition, state: RegionState): PointOfInterest[] {
	if (region.biome === 'SHALLOWS') return SHALLOWS_POIS;
	const pois: PointOfInterest[] = [
		{
			id: `POI-${region.id}-STATION`,
			name: 'Station de transit',
			kind: 'STATION',
			position: { x: 220, y: 470 },
			radius: 44,
			description: 'Une station de transit légère, alimentée par la résonance locale. Elle recharge le kit de terrain.',
			observedHint: 'Équipement de recharge, archives régionales.'
		}
	];
	const visible = state.species.filter((s) => s.discovered).slice(0, 4);
	visible.forEach((species, i) => {
		const kind =
			species.morphology.bodyPlan === 'crawler'
				? 'KORU'
				: species.morphology.bodyPlan === 'stalk' || species.morphology.bodyPlan === 'drift'
					? 'AURALIS'
					: 'LITHARA';
		pois.push({
			id: `POI-SPECIES-${species.id}`,
			name: species.name,
			kind,
			position: { x: 620 + i * 420, y: 470 },
			radius: 46,
			description: `${species.name} (${species.genus}) · ${species.diet}. Population locale ${Math.round(species.population)} individus, niche « ${species.niche} ».`,
			observedHint: `Niche ${species.niche} · régime ${species.diet} · lignée gén. ${species.lineage.generation}`
		});
	});
	return pois;
}
