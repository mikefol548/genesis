/**
 * V2 expedition actions: ecology, travel, generation, protocols, inventions.
 * Every action appends player-accessible records to the scientific dossier.
 */
import { dossierEvent, touched } from '$lib/game/session';
import type { Species } from './contracts';
import { ensureV2, type GameSessionV2 } from './session';
import { currentRegion, currentRegionState, discoverRegion, travelTo } from './regions';
import { stepRegion, type EcologyContext } from './ecology';
import { executeProtocol } from './protocol';
import { integrateInvention } from './invention';
import type { GenerationProposal, Invention, Protocol } from './contracts';
import type { SpeciesProposal } from '$lib/ai/generator';

export interface V2Result {
	session: GameSessionV2;
	ok: boolean;
	message: string;
}

function ecologyContext(session: GameSessionV2): EcologyContext {
	const region = currentRegion(session.v2!.worldRegions);
	return {
		seed: session.meta.seed,
		region,
		resonanceHz: session.world.veyrite[0]?.naturalFrequencyHz ?? 7.83,
		tidePhase: session.world.environment.tidePhase
	};
}

/** Advance the living world of the current region. */
export function actionAdvanceEcology(session: GameSessionV2, days: number, at: number): V2Result {
	const s = ensureV2(session);
	const region = currentRegion(s.v2!.worldRegions);
	const state = currentRegionState(s.v2!.worldRegions);
	const next = stepRegion(state, ecologyContext(s), Math.max(1, Math.min(60, days)));
	const seq = s.sequence + 1;
	const visible = next.species.filter((x) => x.discovered);
	const event = dossierEvent(
		'ecology',
		seq,
		at,
		`ECO-${region.id}-${next.tick}`,
		`Cycle écologique · ${region.name}`,
		`${days} jours simulés · ${visible.length} espèces connues · ${next.events.length} événements`,
		{
			regionId: region.id,
			tick: next.tick,
			populations: visible.map((x) => ({ speciesId: x.id, name: x.name, population: Math.round(x.population) })),
			recentEvents: next.events.slice(-4)
		},
		'ecology-engine',
		s.meta.seed
	);
	const worldRegions = { ...s.v2!.worldRegions, states: { ...s.v2!.worldRegions.states, [region.id]: next } };
	return {
		session: touched({ ...s, v2: { ...s.v2!, worldRegions } }, seq, at, [event]),
		ok: true,
		message: `${days} jours simulés dans ${region.name}.`
	};
}

export function actionDiscoverRegion(session: GameSessionV2, regionId: string, at: number): V2Result {
	const s = ensureV2(session);
	const region = s.v2!.worldRegions.regions.find((r) => r.id === regionId);
	if (!region) return { session: s, ok: false, message: 'Région inconnue.' };
	if (region.discovered) return { session: s, ok: false, message: 'Région déjà découverte.' };
	const seq = s.sequence + 1;
	const event = dossierEvent('ecology', seq, at, region.id, `Nouvelle région découverte : ${region.name}`, `Biome ${region.biome}, niches ${region.niches.join(', ')}.`, { regionId, definitionHash: region.provenance.definitionHash }, 'survey-engine', s.meta.seed);
	return {
		session: touched({ ...s, v2: { ...s.v2!, worldRegions: discoverRegion(s.v2!.worldRegions, regionId) } }, seq, at, [event]),
		ok: true,
		message: `${region.name} ajoutée à la carte.`
	};
}

export function actionTravel(session: GameSessionV2, regionId: string, at: number): V2Result {
	const s = ensureV2(session);
	const res = travelTo(s.v2!.worldRegions, regionId);
	if (!res.ok) return { session: s, ok: false, message: res.error ?? 'Voyage impossible.' };
	const region = res.world.regions.find((r) => r.id === regionId)!;
	const seq = s.sequence + 1;
	const event = dossierEvent('ecology', seq, at, region.id, `Transit vers ${region.name}`, 'État régional conservé (populations, historique).', { regionId }, 'navigation', s.meta.seed);
	return {
		session: touched({ ...s, v2: { ...s.v2!, worldRegions: res.world } }, seq, at, [event]),
		ok: true,
		message: `Arrivée dans ${region.name}.`
	};
}

/** Commit an accepted generated species atomically. */
export function actionCommitSpecies(
	session: GameSessionV2,
	species: Species,
	proposal: SpeciesProposal,
	responseId: string,
	model: string,
	at: number
): V2Result {
	const s = ensureV2(session);
	const region = currentRegion(s.v2!.worldRegions);
	if (species.regionId !== region.id) return { session: s, ok: false, message: 'La région a changé : proposition refusée.' };
	const state = currentRegionState(s.v2!.worldRegions);
	if (state.species.some((x) => x.id === species.id || x.name === species.name)) {
		return { session: s, ok: false, message: 'Espèce déjà enregistrée : commit idempotent refusé.' };
	}
	const seq = s.sequence + 1;
	const record: GenerationProposal = {
		schemaVersion: 2,
		proposalId: `GEN-${seq}`,
		kind: 'species',
		regionId: region.id,
		niche: species.niche,
		payload: proposal as unknown as Record<string, unknown>,
		provenance: { model, responseId, createdAtTick: state.tick, instructionsVersion: 'gen-1.0.0' },
		validation: { accepted: true, errors: [], warnings: [] }
	};
	const event = dossierEvent(
		'generation',
		seq,
		at,
		species.id,
		`Espèce générée : ${species.name}`,
		proposal.rationale,
		{ speciesId: species.id, niche: species.niche, morphology: species.morphology, traits: species.traits, provenance: record.provenance },
		'savant-generator',
		s.meta.seed
	);
	const nextState = { ...state, species: [...state.species, species] };
	return {
		session: touched(
			{
				...s,
				v2: {
					...s.v2!,
					worldRegions: { ...s.v2!.worldRegions, states: { ...s.v2!.worldRegions.states, [region.id]: nextState } },
					generationLog: [...s.v2!.generationLog, record]
				}
			},
			seq,
			at,
			[event]
		),
		ok: true,
		message: `${species.name} observée et enregistrée dans ${region.name}.`
	};
}

export function actionRunProtocol(session: GameSessionV2, protocol: Protocol, at: number): V2Result {
	const s = ensureV2(session);
	const region = currentRegion(s.v2!.worldRegions);
	const context = ecologyContext(s);
	const species = currentRegionState(s.v2!.worldRegions).species.find((x) => x.id === protocol.subject.id);
	const organism = species
		? {
				vibrationSensitivity: species.traits.vibrationSensitivity,
				photosensitivity: species.traits.photosensitivity,
				metabolicRate: species.traits.metabolicRate,
				population: species.population,
				carryingCapacity: species.carryingCapacity
			}
		: undefined;
	try {
		const run = executeProtocol(protocol, {
			tick: s.v2!.worldRegions.states[region.id].tick,
			seed: s.meta.seed,
			environment: {
				temperatureC: region.climate.temperatureC,
				pressureBar: region.climate.pressureBar,
				humidity: region.climate.humidity,
				illuminationLux: region.climate.illuminationLux,
				waterSaturation: region.climate.waterSaturation
			},
			substrate: {
				resonanceHz: context.resonanceHz,
				qualityFactor: s.world.veyrite[0]?.qualityFactor ?? 6.5,
				piezoGain: s.world.veyrite[0]?.piezoGain ?? 0.92,
				biofilmCoverage: s.world.veyrite[0]?.biofilmCoverage ?? 0.28
			},
			organism
		});
		const seq = s.sequence + 1;
		const event = dossierEvent(
			'protocol',
			seq,
			at,
			run.id,
			`Protocole ${protocol.title} · ${run.id}`,
			`${run.aggregate.length} mesures agrégées${run.negative ? ' · résultat négatif' : ''}`,
			{ protocolId: protocol.id, steps: protocol.steps, aggregate: run.aggregate, negative: run.negative },
			'experiment-engine',
			s.meta.seed
		);
		return {
			session: touched({ ...s, v2: { ...s.v2!, protocolRuns: [...s.v2!.protocolRuns, run] } }, seq, at, [event]),
			ok: true,
			message: `Protocole exécuté : ${run.id}${run.negative ? ' (résultat négatif)' : ''}.`
		};
	} catch (err) {
		return { session: s, ok: false, message: (err as Error).message };
	}
}

export function actionIntegrateInvention(session: GameSessionV2, invention: Invention, at: number): V2Result {
	const s = ensureV2(session);
	if (!invention.validated) return { session: s, ok: false, message: 'Le prototype n’a pas passé le banc de test.' };
	const equipment = integrateInvention(s.v2!.equipment, invention);
	const seq = s.sequence + 1;
	const event = dossierEvent(
		'invention',
		seq,
		at,
		invention.id,
		`Invention intégrée : ${invention.name}`,
		`Capacités : portée ${equipment.scanRange}, sensibilité ${equipment.sensitivity}, résonance ${equipment.resonanceDetection}, échantillons ${equipment.sampleCapacity}.`,
		{ inventionId: invention.id, blueprintId: invention.blueprintId, capabilities: equipment },
		'engineering-bench',
		s.meta.seed
	);
	return {
		session: touched(
			{
				...s,
				inventory: { ...s.inventory, capacity: Math.max(s.inventory.capacity, equipment.sampleCapacity) },
				v2: { ...s.v2!, equipment, inventions: [...s.v2!.inventions, { ...invention, integratedAtTick: seq }] }
			},
			seq,
			at,
			[event]
		),
		ok: true,
		message: `${invention.name} intégrée à l’équipement.`
	};
}
