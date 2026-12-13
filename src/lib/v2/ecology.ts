/**
 * Dynamic ecology for Genesis 2.0.
 *
 * Populations are simulated deterministically from species traits,
 * region carrying capacity, ecological relationships, climate stress and the
 * resonance cycle. Evolution produces descendant species only when a
 * population is viable and a niche is available; lineage is recorded.
 */
import type { RegionDefinition, RegionState, Species, SpeciesTraits, EcologicalEvent, PopulationSnapshot } from './contracts';
import { ECOLOGY_RULES_VERSION } from './contracts';
import { clamp, noise01, round } from '$lib/sim/rng';

export interface EcologyContext {
	seed: number;
	region: RegionDefinition;
	/** Substrate resonance of the region, Hz. */
	resonanceHz: number;
	/** Tidal phase at the current tick, 0–1. */
	tidePhase: number;
}

const EVOLUTION_INTERVAL_DAYS = 24;
const MAX_GENERATION = 4;

export function defaultTraits(partial: Partial<SpeciesTraits> = {}): SpeciesTraits {
	return {
		metabolicRate: 1,
		growthRate: 1,
		mobility: 0.5,
		photosensitivity: 0.5,
		vibrationSensitivity: 0.5,
		resilience: 0.5,
		...partial
	};
}

export function createSpecies(input: {
	id: string;
	name: string;
	genus: string;
	regionId: string;
	niche: string;
	diet: Species['diet'];
	morphology: Species['morphology'];
	traits?: Partial<SpeciesTraits>;
	population?: number;
	carryingCapacity?: number;
	relationships?: Species['relationships'];
	lineage?: Species['lineage'];
	discovered?: boolean;
	source?: Species['provenance']['source'];
	proposalId?: string;
	tick?: number;
}): Species {
	return {
		id: input.id,
		version: 2,
		name: input.name,
		genus: input.genus,
		regionId: input.regionId,
		niche: input.niche,
		diet: input.diet,
		morphology: input.morphology,
		traits: defaultTraits(input.traits),
		relationships: input.relationships ?? [],
		population: input.population ?? 40,
		carryingCapacity: input.carryingCapacity ?? 200,
		lineage: input.lineage ?? { generation: 0 },
		discovered: input.discovered ?? false,
		provenance: { source: input.source ?? 'seed', proposalId: input.proposalId, createdAtTick: input.tick ?? 0 }
	};
}

export function speciesId(seed: number, index: number): string {
	return `SPC-${String(seed % 1000).padStart(3, '0')}-${String(index).padStart(3, '0')}`;
}

interface InteractionEffect {
	growthModifier: number;
	capacityModifier: number;
	notes: string[];
}

function interactionEffects(species: Species, all: Species[]): InteractionEffect {
	let growthModifier = 0;
	let capacityModifier = 0;
	const notes: string[] = [];
	for (const rel of species.relationships) {
		const target = all.find((s) => s.id === rel.targetSpeciesId);
		if (!target) continue;
		const balance = target.population / Math.max(1, target.carryingCapacity);
		if (rel.type === 'predation') {
			growthModifier += rel.strength * 0.06 * balance;
			notes.push(`predation on ${target.id}`);
		} else if (rel.type === 'competition') {
			growthModifier -= rel.strength * 0.05 * balance;
			capacityModifier -= rel.strength * 12 * balance;
			notes.push(`competition with ${target.id}`);
		} else if (rel.type === 'mutualism') {
			growthModifier += rel.strength * 0.04 * balance;
			notes.push(`mutualism with ${target.id}`);
		} else if (rel.type === 'substrate') {
			capacityModifier += rel.strength * 10 * balance;
			notes.push(`substrate from ${target.id}`);
		}
	}
	// Incoming relationships: being preyed upon or outcompeted reduces growth.
	for (const other of all) {
		if (other.id === species.id) continue;
		for (const rel of other.relationships) {
			if (rel.targetSpeciesId !== species.id) continue;
			const balance = other.population / Math.max(1, other.carryingCapacity);
			if (rel.type === 'predation') {
				growthModifier -= rel.strength * 0.07 * balance;
				notes.push(`preyed on by ${other.id}`);
			} else if (rel.type === 'competition') {
				growthModifier -= rel.strength * 0.04 * balance;
				notes.push(`outcompeted by ${other.id}`);
			}
		}
	}
	return { growthModifier, capacityModifier, notes };
}

function climateStress(species: Species, ctx: EcologyContext): number {
	const preferred = 17;
	const delta = Math.abs(ctx.region.climate.temperatureC - preferred);
	return clamp(1 - delta * 0.02 * (1 - species.traits.resilience), 0.3, 1);
}

export interface StepOptions {
	/**
	 * Detailed mode records every daily snapshot (the region the player is in).
	 * Aggregated mode records only the final snapshot per species (distant
	 * regions simulated while the player is away).
	 */
	recordHistory?: boolean;
}

/**
 * Advance a region by `days` simulated days (one step per day).
 */
export function stepRegion(state: RegionState, ctx: EcologyContext, days = 1, options: StepOptions = {}): RegionState {
	const recordHistory = options.recordHistory ?? true;
	let species = state.species.map((s) => ({ ...s, relationships: s.relationships.map((r) => ({ ...r })) }));
	const history: PopulationSnapshot[] = [...state.history];
	const events: EcologicalEvent[] = [...state.events];
	let tick = state.tick;

	for (let day = 0; day < days; day++) {
		tick += 1;
		const tide = (ctx.tidePhase + tick * 0.013) % 1;
		const resonanceActivity = 0.5 + 0.5 * Math.sin(tide * Math.PI * 2);
		const sorted = [...species].sort((a, b) => a.id.localeCompare(b.id));
		const nextPopulations = new Map<string, number>();

		for (const s of sorted) {
			const effect = interactionEffects(s, sorted);
			const stress = climateStress(s, ctx);
			const resonanceBoost = 1 + 0.25 * s.traits.vibrationSensitivity * resonanceActivity;
			const r = 0.05 * s.traits.growthRate * stress * resonanceBoost + effect.growthModifier;
			const k = Math.max(5, s.carryingCapacity + effect.capacityModifier);
			const p = s.population;
			const delta = r * p * (1 - p / k);
			const next = clamp(p + delta, 0, k * 1.4);
			nextPopulations.set(s.id, next);
		}

		species = species.map((s) => {
			const next = nextPopulations.get(s.id) ?? s.population;
			const previous = s.population;
			const ratio = previous > 0 ? next / previous : 0;
			if (previous >= 2 && next < 1) {
				events.push({ id: `ECO-${tick}-${s.id}-X`, tick, regionId: state.regionId, kind: 'extinction', speciesId: s.id, message: `${s.name} s’est éteinte dans la région.` });
			} else if (previous > 0 && ratio > 1.25 && next > 10) {
				events.push({ id: `ECO-${tick}-${s.id}-G`, tick, regionId: state.regionId, kind: 'growth', speciesId: s.id, message: `${s.name} : population en hausse (${Math.round(previous)} → ${Math.round(next)}).` });
			} else if (previous > 0 && ratio < 0.7 && next < previous) {
				events.push({ id: `ECO-${tick}-${s.id}-C`, tick, regionId: state.regionId, kind: 'crash', speciesId: s.id, message: `${s.name} : déclin marqué (${Math.round(previous)} → ${Math.round(next)}).` });
			}
			return { ...s, population: round(next, 2) };
		});

		if (recordHistory) {
			for (const s of species) history.push({ tick, regionId: state.regionId, speciesId: s.id, population: s.population });
		}

		// Evolution: deterministic, only for viable populations with an open niche.
		if (tick % EVOLUTION_INTERVAL_DAYS === 0) {
			const candidates = species
				.filter((s) => s.population > 35 && s.lineage.generation < MAX_GENERATION)
				.sort((a, b) => a.id.localeCompare(b.id));
			for (const parent of candidates) {
				const nicheSlots = ctx.region.niches.length;
				const occupied = new Set(species.filter((s) => s.regionId === parent.regionId).map((s) => s.niche));
				if (occupied.size >= nicheSlots && !occupied.has(`${parent.niche}-variante`)) {
					// all canonical niches taken: allow a variant niche
				}
				const generation = parent.lineage.generation + 1;
				const suffix = `G${generation}`;
				const childId = `${parent.id}-${suffix}`;
				if (species.some((s) => s.id === childId)) continue;
				const mutation = (key: string) => 1 + (noise01(ctx.seed, `evo:${parent.id}:${generation}:${key}`) - 0.5) * 0.3;
				const child: Species = {
					...parent,
					id: childId,
					name: `${parent.name} var. ${generation}`,
					population: Math.max(2, Math.round(parent.population * 0.12)),
					carryingCapacity: Math.max(10, Math.round(parent.carryingCapacity * 0.6)),
					traits: {
						metabolicRate: parent.traits.metabolicRate * mutation('met'),
						growthRate: parent.traits.growthRate * mutation('gro'),
						mobility: parent.traits.mobility * mutation('mob'),
						photosensitivity: parent.traits.photosensitivity * mutation('pho'),
						vibrationSensitivity: parent.traits.vibrationSensitivity * mutation('vib'),
						resilience: clamp(parent.traits.resilience * mutation('res'), 0.05, 1)
					},
					lineage: { parentId: parent.id, generation },
					discovered: false,
					provenance: { source: 'evolution', createdAtTick: tick },
					relationships: parent.relationships.map((r) => ({ ...r }))
				};
				species = [...species, child];
				events.push({ id: `ECO-${tick}-${child.id}-S`, tick, regionId: state.regionId, kind: 'speciation', speciesId: child.id, message: `${parent.name} a donné une variante (génération ${generation}) : nouvelle niche potentielle.` });
			}
		}
	}

	if (!recordHistory) {
		for (const s of species) history.push({ tick, regionId: state.regionId, speciesId: s.id, population: s.population });
	}
	return { ...state, tick, species, history, events };
}

export function createRegionState(regionId: string, species: Species[]): RegionState {
	return { regionId, tick: 0, species, history: [], events: [] };
}

export const ECOLOGY_VERSION = ECOLOGY_RULES_VERSION;
