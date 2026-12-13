/**
 * Generation validation pipeline:
 * proposal → schema → references/units → control simulation → accept/reject.
 *
 * This is deterministic engine work; the LLM has no vote in the outcome.
 */
import type { RegionDefinition, RegionState, Species } from './contracts';
import { createSpecies, speciesId, stepRegion, type EcologyContext } from './ecology';
import type { SpeciesProposal } from '$lib/ai/generator';

export interface GenerationValidation {
	accepted: boolean;
	errors: string[];
	warnings: string[];
	controlSimulation: { finalPopulation: number; finalTick: number; viable: boolean } | null;
	species?: Species;
}

/**
 * Validate a proposal against the region and simulate it as a control.
 * Rejections are explicit and recorded.
 */
export function validateSpeciesProposal(
	proposal: SpeciesProposal,
	region: RegionDefinition,
	state: RegionState,
	seed: number,
	index: number
): GenerationValidation {
	const errors: string[] = [];
	const warnings: string[] = [];

	if (!region.niches.includes(proposal.niche)) {
		errors.push(`Niche inconnue pour la région : ${proposal.niche} (disponibles : ${region.niches.join(', ')})`);
	}
	if (state.species.some((s) => s.name.toLowerCase() === proposal.name.toLowerCase())) {
		errors.push(`Une espèce nommée ${proposal.name} existe déjà dans cette région.`);
	}
	for (const rel of proposal.relationships) {
		if (!state.species.some((s) => s.id === rel.targetSpeciesId)) {
			errors.push(`Relation vers une espèce inexistante : ${rel.targetSpeciesId}`);
		}
	}
	if (proposal.morphology.sizeCm > 150) warnings.push('Grande taille : vérifier la plausibilité morphologique.');
	if (proposal.diet === 'parasite' && !proposal.relationships.some((r) => r.type === 'predation' || r.type === 'mutualism')) {
		warnings.push('Parasite sans relation écologique déclarée.');
	}
	if (errors.length) return { accepted: false, errors, warnings, controlSimulation: null };

	const species = createSpecies({
		id: speciesId(seed + index, index),
		name: proposal.name,
		genus: proposal.genus,
		regionId: region.id,
		niche: proposal.niche,
		diet: proposal.diet,
		morphology: proposal.morphology,
		traits: proposal.traits,
		relationships: proposal.relationships,
		population: 25,
		carryingCapacity: 160,
		discovered: true,
		source: 'savant',
		tick: state.tick
	});

	const ctx: EcologyContext = { seed, region, resonanceHz: 7.83, tidePhase: 0.2 };
	const control = stepRegion({ ...state, species: [...state.species, species] }, ctx, 24);
	const simulated = control.species.find((s) => s.id === species.id)!;
	const viable = simulated.population > 1 && simulated.population < species.carryingCapacity * 1.4;
	if (!viable) {
		errors.push(`La simulation de contrôle rejette l’espèce : population ${simulated.population.toFixed(1)} après 24 jours (non viable).`);
		return {
			accepted: false,
			errors,
			warnings,
			controlSimulation: { finalPopulation: simulated.population, finalTick: control.tick, viable }
		};
	}
	return {
		accepted: true,
		errors,
		warnings,
		controlSimulation: { finalPopulation: simulated.population, finalTick: control.tick, viable },
		species
	};
}
