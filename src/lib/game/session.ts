/**
 * Expedition session: the player-facing state machine.
 *
 * The session owns the World Truth (single-player, client-side), while every
 * record added to it is derived through the simulation services. Dossier
 * events are append-only and contain only player-accessible information.
 */
import type {
	DossierEvent,
	DossierEventKind,
	DiscoveryState,
	ExperimentRun,
	GameSession,
	Hypothesis,
	MapLocation,
	Observation,
	PlayerInventory,
	PointOfInterest,
	Specimen,
	TechnologyUnlock
} from '$lib/domain/types';
import { DOSSIER_VERSION, SIM_VERSION } from '$lib/domain/types';
import { SHALLOWS_POIS, SECONDARY_DESTINATION, STATION_ID, createWorld } from '$lib/sim/world';
import { collectSpecimen, scanPoi } from '$lib/services/observations';
import { getExperimentDefinition, runExperiment } from '$lib/sim/experiments';
import { addEvidence, evaluateHypothesis, validateHypothesis } from '$lib/knowledge/hypotheses';

export const SESSION_VERSION = 1;

export function createSession(seed: number, now: number): GameSession {
	const world = createWorld(seed);
	const mapLocations: MapLocation[] = SHALLOWS_POIS.map((poi) => ({
		id: poi.id,
		name: poi.name,
		x: poi.position.x,
		y: poi.position.y,
		revealed: poi.id === STATION_ID,
		signalStrength: poi.kind === 'SEALED_FAULT' ? 0.15 : 0.4,
		kind: poi.kind
	}));
	return {
		version: SESSION_VERSION,
		meta: { id: `EXP-${seed}-${now.toString(36)}`, seed, startedAt: now, savedAt: now, simVersion: SIM_VERSION },
		world,
		inventory: { specimenIds: [], energy: 100, capacity: 6, resonanceScanner: false },
		observations: [],
		specimens: [],
		runs: [],
		hypotheses: [],
		discoveries: [],
		unlocks: [],
		dossier: [],
		poiStates: Object.fromEntries(SHALLOWS_POIS.map((p) => [p.id, 'undiscovered' as DiscoveryState])),
		mapLocations,
		novaInsights: [],
		sequence: 0
	};
}

export function getPoi(id: string): PointOfInterest | undefined {
	return SHALLOWS_POIS.find((p) => p.id === id);
}

function nextSequence(session: GameSession): number {
	return session.sequence + 1;
}

export function dossierEvent(
	kind: DossierEventKind,
	sequence: number,
	at: number,
	sourceId: string,
	title: string,
	summary: string,
	payload: Record<string, unknown>,
	origin: string,
	seed: number
): DossierEvent {
	return {
		id: `DOS-${String(sequence).padStart(5, '0')}`,
		kind,
		sequence,
		recordedAt: at,
		sourceId,
		title,
		summary,
		payload,
		provenance: { simVersion: SIM_VERSION, worldSeed: seed, origin }
	};
}

export function touched<T extends GameSession>(session: T, sequence: number, at: number, events: DossierEvent[]): T {
	return {
		...session,
		sequence,
		meta: { ...session.meta, savedAt: at },
		world: { ...session.world, sequence },
		dossier: [...session.dossier, ...events]
	};
}

export interface ActionResult {
	session: GameSession;
	ok: boolean;
	message: string;
	observation?: Observation;
	specimen?: Specimen;
	run?: ExperimentRun;
}

/** Scan a POI with a given instrument. */
export function actionScan(session: GameSession, poiId: string, instrument: Parameters<typeof scanPoi>[2], at: number, pois: PointOfInterest[] = SHALLOWS_POIS): ActionResult {
	const poi = pois.find((p) => p.id === poiId);
	if (!poi) return { session, ok: false, message: 'Unknown location.' };
	if (session.inventory.energy < 2) return { session, ok: false, message: 'Equipment energy too low. Return to the station to recharge.' };
	if (poi.requiresResonanceScanner && instrument !== 'RESONANCE_SCANNER' && poiId === 'POI-FAULT' && session.inventory.resonanceScanner) {
		return { session, ok: false, message: 'Use the Resonance Scanner on this aperture.' };
	}
	if (instrument === 'RESONANCE_SCANNER' && !session.inventory.resonanceScanner) {
		return { session, ok: false, message: 'The Resonance Scanner is not installed.' };
	}
	const seq = nextSequence(session);
	const observation = scanPoi(session.world, poi, instrument, seq, at);
	const state = session.poiStates[poiId];
	const newState: DiscoveryState =
		state === 'undiscovered' ? 'observed' : instrument !== 'SCANNER' ? 'identified' : state;
	const mapLocations = session.mapLocations.map((m) =>
		m.id === poiId ? { ...m, revealed: true, signalStrength: Math.min(1, m.signalStrength + 0.25) } : m
	);
	const event = dossierEvent(
		'observation',
		seq,
		at,
		observation.id,
		`${observation.instrument} survey: ${poi.name}`,
		observation.notes,
		{
			locationId: poiId,
			instrument,
			measurements: observation.measurements,
			provenance: observation.provenance
		},
		'field-scanner',
		session.world.seed
	);
	const next: GameSession = {
		...session,
		observations: [...session.observations, observation],
		inventory: { ...session.inventory, energy: Math.max(0, session.inventory.energy - 2) },
		poiStates: { ...session.poiStates, [poiId]: newState },
		mapLocations
	};
	return {
		session: touched(next, seq, at, [event]),
		ok: true,
		message: `${observation.instrument} survey recorded at ${poi.name}.`,
		observation
	};
}

/** Collect a specimen at a POI. */
export function actionCollect(session: GameSession, poiId: string, at: number, pois: PointOfInterest[] = SHALLOWS_POIS): ActionResult {
	const poi = pois.find((p) => p.id === poiId);
	if (!poi) return { session, ok: false, message: 'Unknown location.' };
	if (poi.kind === 'STATION' || poi.kind === 'SEALED_FAULT') {
		return { session, ok: false, message: 'Nothing collectable here.' };
	}
	const seq = nextSequence(session);
	const result = collectSpecimen(poi, session.inventory, seq, at, session.world.seed);
	if (!result.ok || !result.specimen) {
		return { session, ok: false, message: result.error ?? 'Collection failed.' };
	}
	const specimen = result.specimen;
	const event = dossierEvent(
		'specimen',
		seq,
		at,
		specimen.id,
		`Specimen collected: ${poi.name}`,
		`${specimen.kind} sample, ${specimen.massG} g, collected at ${poi.name}.`,
		{ specimenId: specimen.id, kind: specimen.kind, massG: specimen.massG, locationId: poiId },
		'field-sampler',
		session.world.seed
	);
	const next: GameSession = {
		...session,
		specimens: [...session.specimens, specimen],
		inventory: result.inventory,
		poiStates: { ...session.poiStates, [poiId]: 'identified' }
	};
	return { session: touched(next, seq, at, [event]), ok: true, message: `Specimen ${specimen.id} stored.`, specimen };
}

/** Recharge equipment at the station. */
export function actionRecharge(session: GameSession, at: number): ActionResult {
	if (session.inventory.energy >= 100) return { session, ok: false, message: 'Equipment already fully charged.' };
	const next = {
		...session,
		inventory: { ...session.inventory, energy: 100 },
		meta: { ...session.meta, savedAt: at }
	};
	return { session: next, ok: true, message: 'Equipment recharged at Field Station Meridian.' };
}

/** Run an experiment. */
export function actionRunExperiment(
	session: GameSession,
	experimentId: string,
	params: Record<string, number | string>,
	at: number
): ActionResult {
	const def = getExperimentDefinition(experimentId);
	if (!def) return { session, ok: false, message: 'Unknown experiment.' };
	if (session.inventory.energy < 10) return { session, ok: false, message: 'Equipment energy too low to run an experiment.' };
	const requiredKind = def.requiresSpecimen;
	if (!session.specimens.some((s) => s.kind === requiredKind)) {
		return { session, ok: false, message: `This experiment requires a ${requiredKind.toLowerCase()} specimen. Collect one in the field.` };
	}
	const seq = nextSequence(session);
	const run = runExperiment(session.world, def, params, seq, at);
	const event = dossierEvent(
		'experiment',
		seq,
		at,
		run.id,
		`${def.code} · ${def.title}`,
		run.summary,
		{ experimentId: def.id, parameters: run.parameters, measurements: run.measurements, provenance: run.provenance },
		'laboratory',
		session.world.seed
	);
	const next: GameSession = {
		...session,
		runs: [...session.runs, run],
		inventory: { ...session.inventory, energy: Math.max(0, session.inventory.energy - 10) }
	};
	return { session: touched(next, seq, at, [event]), ok: true, message: `Run ${run.id} recorded.`, run };
}

/** Create a player-authored hypothesis. */
export function actionCreateHypothesis(session: GameSession, question: string, statement: string, at: number): { session: GameSession; hypothesis: Hypothesis } {
	const max = session.hypotheses.reduce((acc, h) => Math.max(acc, Number(h.id.split('-')[1]) || 0), 0);
	const hypothesis: Hypothesis = {
		id: `HYP-${String(max + 1).padStart(3, '0')}`,
		question,
		statement,
		createdAt: at,
		evidence: [],
		state: 'open',
		stateHistory: [{ state: 'open', at, reason: 'Hypothesis created by the player.' }]
	};
	const seq = nextSequence(session);
	const event = dossierEvent(
		'hypothesis',
		seq,
		at,
		hypothesis.id,
		`Hypothesis ${hypothesis.id}`,
		`${question} — ${statement}`,
		{ hypothesisId: hypothesis.id, question, statement, state: 'open' },
		'player',
		session.world.seed
	);
	return {
		session: touched({ ...session, hypotheses: [...session.hypotheses, hypothesis] }, seq, at, [event]),
		hypothesis
	};
}

/** Link evidence to a hypothesis and re-evaluate its state. */
export function actionLinkEvidence(
	session: GameSession,
	hypothesisId: string,
	sourceId: string,
	sourceKind: 'observation' | 'experiment',
	stance: 'supports' | 'contradicts',
	at: number
): ActionResult {
	const h = session.hypotheses.find((x) => x.id === hypothesisId);
	if (!h) return { session, ok: false, message: 'Unknown hypothesis.' };
	const exists =
		sourceKind === 'observation'
			? session.observations.some((o) => o.id === sourceId)
			: session.runs.some((r) => r.id === sourceId);
	if (!exists) return { session, ok: false, message: 'Evidence source not found in the expedition record.' };
	const updated = addEvidence(h, { sourceId, sourceKind, stance }, at);
	const seq = nextSequence(session);
	const event = dossierEvent(
		'hypothesis',
		seq,
		at,
		updated.id,
		`Hypothesis ${updated.id} ${stance === 'supports' ? 'gains support' : 'gains contradictory evidence'}`,
		`Linked ${sourceId}. State is now ${updated.state}.`,
		{ hypothesisId: updated.id, sourceId, stance, state: updated.state },
		'player',
		session.world.seed
	);
	return {
		session: touched({ ...session, hypotheses: session.hypotheses.map((x) => (x.id === updated.id ? updated : x)) }, seq, at, [event]),
		ok: true,
		message: `Evidence linked. Hypothesis state: ${updated.state}.`
	};
}

/** Validate a hypothesis, creating a discovery and a technology unlock. */
export function actionValidateHypothesis(
	session: GameSession,
	hypothesisId: string,
	at: number
): { session: GameSession; ok: boolean; message: string; discoveryId?: string } {
	const h = session.hypotheses.find((x) => x.id === hypothesisId);
	if (!h) return { session, ok: false, message: 'Unknown hypothesis.' };
	const result = validateHypothesis(h, session, at);
	if (!result.ok || !result.discovery || !result.unlock) {
		return { session, ok: false, message: result.error ?? 'Validation failed.' };
	}
	const seq = nextSequence(session);
	const events = [
		dossierEvent(
			'discovery',
			seq,
			at,
			result.discovery.id,
			`Discovery: ${result.discovery.title}`,
			result.discovery.mechanism,
			{ discoveryId: result.discovery.id, mechanism: result.discovery.mechanism, evidenceIds: result.discovery.evidenceIds },
			'knowledge-engine',
			session.world.seed
		),
		dossierEvent(
			'unlock',
			seq + 1,
			at,
			result.unlock.id,
			'Technology unlocked: Resonance Scanner',
			'The Resonance Scanner is now part of the field kit. It can resolve signals ordinary instruments cannot.',
			{ technology: 'RESONANCE_SCANNER', discoveryId: result.discovery.id },
			'knowledge-engine',
			session.world.seed
		)
	];
	const mapLocations = session.mapLocations.map((m) =>
		m.id === 'POI-FAULT' ? { ...m, revealed: true, signalStrength: 0.9 } : m
	);
	const next: GameSession = {
		...session,
		hypotheses: session.hypotheses.map((x) => (x.id === h.id ? result.hypothesis : x)),
		discoveries: [...session.discoveries, result.discovery],
		unlocks: [...session.unlocks, result.unlock],
		inventory: { ...session.inventory, resonanceScanner: true },
		poiStates: { ...session.poiStates, 'POI-FAULT': 'observed' },
		mapLocations
	};
	return {
		session: touched(next, seq + 1, at, events),
		ok: true,
		message: 'Discovery validated. Resonance Scanner unlocked.',
		discoveryId: result.discovery.id
	};
}

/** Store a NOVA investigation in the session (never authoritative). */
export function actionRecordNova(session: GameSession, question: string, investigation: GameSession['novaInsights'][number]['investigation'], contextTokens: number, at: number): GameSession {
	const seq = nextSequence(session);
	const id = `NOVA-${String(seq).padStart(4, '0')}`;
	const event = dossierEvent(
		'nova-insight',
		seq,
		at,
		id,
		'NOVA investigation',
		investigation.researchInsight,
		{ question, confidence: investigation.confidence, claims: investigation.claims },
		'nova',
		session.world.seed
	);
	return touched(
		{
			...session,
			novaInsights: [
				...session.novaInsights,
				{ id, question, investigation, contextTokens, createdAt: at }
			]
		},
		seq,
		at,
		[event]
	);
}

/* ----------------------------- persistence ----------------------------- */

export function serializeSession(session: GameSession): string {
	return JSON.stringify({ ...session, meta: { ...session.meta, savedAt: Date.now() } });
}

export function deserializeSession(raw: string): GameSession | null {
	try {
		const parsed = JSON.parse(raw) as GameSession;
		if (parsed.version !== SESSION_VERSION) return null;
		if (!parsed.world || !parsed.inventory) return null;
		return parsed;
	} catch {
		return null;
	}
}

export const SAVE_KEY = 'genesis.expedition.v1';

export function saveSession(session: GameSession): void {
	if (typeof localStorage === 'undefined') return;
	localStorage.setItem(SAVE_KEY, serializeSession(session));
}

export function loadSession(): GameSession | null {
	if (typeof localStorage === 'undefined') return null;
	const raw = localStorage.getItem(SAVE_KEY);
	return raw ? deserializeSession(raw) : null;
}

export function clearSession(): void {
	if (typeof localStorage === 'undefined') return;
	localStorage.removeItem(SAVE_KEY);
}

export { evaluateHypothesis, SECONDARY_DESTINATION, DOSSIER_VERSION };
