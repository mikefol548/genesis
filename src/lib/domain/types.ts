/**
 * Genesis domain contracts.
 *
 * The simulation version participates in every derived record so that a
 * scientific result can always be traced to the rules that produced it.
 */
export const SIM_VERSION = '1.0.0';
export const DOSSIER_VERSION = 1;

export type Millis = number;

export interface Vec2 {
	x: number;
	y: number;
}

/* ------------------------------------------------------------------ */
/* World ground truth (authoritative, never sent to NOVA/Savant)        */
/* ------------------------------------------------------------------ */

export interface Environment {
	/** Simulation tick, monotonic. */
	tick: number;
	/** Basin air temperature, °C. */
	temperatureC: number;
	/** Atmospheric pressure, bar. */
	pressureBar: number;
	/** Surface gravity, g. */
	gravityG: number;
	/** Local hour on Veyra (0–29). */
	hour: number;
	/** Ambient illumination, lux (0–8000). */
	ambientLux: number;
	/** Shallow water saturation 0–1. */
	waterSaturation: number;
	/** Tide phase 0–1. */
	tidePhase: number;
}

export interface VeyriteNode {
	id: string;
	name: string;
	/** Natural resonance frequency of the vein, Hz (hidden). */
	naturalFrequencyHz: number;
	/** Quality factor of the vein (hidden). */
	qualityFactor: number;
	/** Piezoelectric gain, V per mm of peak displacement (hidden). */
	piezoGain: number;
	/** Fraction of the vein covered by Lithara biofilm 0–1 (hidden). */
	biofilmCoverage: number;
	/** Vein length, mm (hidden). */
	lengthMm: number;
	/** Electrical resistance, kΩ (hidden). */
	resistanceKOhm: number;
}

export interface HiddenOrganism {
	id: string;
	code: string;
	name: string;
	/** Hidden biological parameters. */
	traits: Record<string, number>;
}

export interface WorldTruth {
	seed: number;
	simVersion: string;
	environment: Environment;
	veyrite: VeyriteNode[];
	organisms: HiddenOrganism[];
	/** Resonance coupling of the basin (hidden). */
	coupling: number;
	/** Number of actions applied, used for deterministic sequencing. */
	sequence: number;
}

/* ------------------------------------------------------------------ */
/* Player-visible layer                                                */
/* ------------------------------------------------------------------ */

export type Instrument = 'SCANNER' | 'SEISMOMETER' | 'SPECTROMETER' | 'LUMINOMETER' | 'BIOASSAY' | 'RESONANCE_SCANNER';

export interface Measurement {
	key: string;
	label: string;
	value: number;
	unit: string;
	/** 1-sigma measurement uncertainty, same unit as value. */
	uncertainty: number;
}

export interface Observation {
	id: string;
	/** Monotonic simulation sequence at the time of the observation. */
	sequence: number;
	timestamp: Millis;
	locationId: string;
	locationName: string;
	targetId: string;
	targetName: string;
	instrument: Instrument;
	measurements: Measurement[];
	notes: string;
	provenance: {
		simVersion: string;
		worldSeed: number;
		instrument: Instrument;
		procedure: string;
	};
}

export interface Specimen {
	id: string;
	targetId: string;
	targetName: string;
	kind: 'MINERAL' | 'BIOFILM' | 'FLORA' | 'FAUNA';
	locationId: string;
	collectedAt: Millis;
	massG: number;
	/** Energy spent to collect, percent points. */
	energyCost: number;
	provenance: { simVersion: string; worldSeed: number };
}

export interface PlayerInventory {
	specimenIds: string[];
	/** Equipment charge 0–100. */
	energy: number;
	capacity: number;
	resonanceScanner: boolean;
}

/* ------------------------------------------------------------------ */
/* Experiments                                                         */
/* ------------------------------------------------------------------ */

export interface ExperimentParameterSpec {
	key: string;
	label: string;
	min: number;
	max: number;
	step: number;
	defaultValue: number;
	unit: string;
}

export interface ExperimentDefinition {
	id: string;
	code: 'E001' | 'E002' | 'E003';
	title: string;
	subtitle: string;
	target: string;
	requiresSpecimen: 'MINERAL' | 'BIOFILM' | 'FLORA' | 'FAUNA';
	description: string;
	parameters: ExperimentParameterSpec[];
	/** Human-readable expected measurement keys. */
	measures: string[];
}

export interface ExperimentRun {
	id: string;
	experimentId: string;
	sequence: number;
	timestamp: Millis;
	parameters: Record<string, number | string>;
	measurements: Measurement[];
	summary: string;
	provenance: { simVersion: string; worldSeed: number; worldTick: number };
	/** Optional link to the hypothesis it was designed to test. */
	hypothesisId?: string;
}

/* ------------------------------------------------------------------ */
/* Knowledge                                                           */
/* ------------------------------------------------------------------ */

export type EvidenceStance = 'supports' | 'contradicts';

export interface EvidenceReference {
	/** Observation or experiment-run id. */
	sourceId: string;
	sourceKind: 'observation' | 'experiment';
	stance: EvidenceStance;
	note?: string;
}

export type HypothesisState = 'open' | 'supported' | 'invalidated' | 'validated';

export interface Hypothesis {
	id: string;
	question: string;
	statement: string;
	createdAt: Millis;
	evidence: EvidenceReference[];
	state: HypothesisState;
	stateHistory: { state: HypothesisState; at: Millis; reason: string }[];
	discoveryId?: string;
}

export interface Discovery {
	id: string;
	title: string;
	mechanism: string;
	evidenceIds: string[];
	validatedAt: Millis;
	simVersion: string;
}

export interface TechnologyUnlock {
	id: string;
	technology: 'RESONANCE_SCANNER';
	discoveryId: string;
	unlockedAt: Millis;
}

/* ------------------------------------------------------------------ */
/* Dossier                                                             */
/* ------------------------------------------------------------------ */

export type DossierEventKind =
	| 'observation'
	| 'specimen'
	| 'experiment'
	| 'hypothesis'
	| 'discovery'
	| 'unlock'
	| 'archive-record'
	| 'player-question'
	| 'nova-insight'
	| 'ecology'
	| 'generation'
	| 'invention'
	| 'protocol'
	| 'station';

export interface DossierEvent {
	id: string;
	kind: DossierEventKind;
	sequence: number;
	recordedAt: Millis;
	sourceId: string;
	title: string;
	/** Human-readable summary, always player-accessible. */
	summary: string;
	/** Structured, player-accessible payload. Never hidden truth. */
	payload: Record<string, unknown>;
	provenance: { simVersion: string; worldSeed: number; origin: string };
}

/* ------------------------------------------------------------------ */
/* Locations / expedition                                              */
/* ------------------------------------------------------------------ */

export type PoiKind = 'STATION' | 'VEYRITE' | 'LITHARA' | 'AURALIS' | 'KORU' | 'SEALED_FAULT';

export type DiscoveryState = 'undiscovered' | 'observed' | 'identified';

export interface PointOfInterest {
	id: string;
	name: string;
	kind: PoiKind;
	position: Vec2;
	radius: number;
	description: string;
	/** Hidden-mechanism-free hint shown once observed. */
	observedHint: string;
	requiresResonanceScanner?: boolean;
}

export interface MapLocation {
	id: string;
	name: string;
	x: number;
	y: number;
	revealed: boolean;
	signalStrength: number;
	kind: PoiKind;
}

/* ------------------------------------------------------------------ */
/* NOVA                                                                */
/* ------------------------------------------------------------------ */

export interface NovaClaim {
	text: string;
	/** "observation" means directly recorded; "inference" is model reasoning. */
	kind: 'observation' | 'inference' | 'hypothesis';
	evidenceIds: string[];
}

export interface NovaProtocolProposal {
	title: string;
	rationale: string;
	steps: {
		stimulus: 'vibration' | 'light' | 'heat' | 'chemical';
		frequencyHz?: number;
		amplitudeMm?: number;
		lightLux?: number;
		temperatureDeltaC?: number;
		chemicalGradient?: number;
		durationS: number;
		measure: string[];
	}[];
}

export interface NovaBlueprintProposal {
	name: string;
	rationale: string;
	components: string[];
	connections: { from: string; to: string; port: string }[];
}

export interface NovaInvestigation {
	researchInsight: string;
	claims: NovaClaim[];
	supportingEvidence: string[];
	contradictoryEvidence: string[];
	alternativeHypotheses: string[];
	confidence: number;
	missingInformation: string[];
	suggestedExperiments: string[];
	knowledgeEntities: string[];
	/** Editable protocol proposal; never executed automatically. */
	suggestedProtocol?: NovaProtocolProposal | null;
	/** Editable blueprint proposal; never integrated automatically. */
	suggestedBlueprint?: NovaBlueprintProposal | null;
	/** True when every cited id resolved against the dossier. */
	evidenceVerified: boolean;
	unsupportedCitations: string[];
}

/* ------------------------------------------------------------------ */
/* Session                                                             */
/* ------------------------------------------------------------------ */

export interface ExpeditionMeta {
	id: string;
	seed: number;
	startedAt: Millis;
	savedAt: Millis;
	simVersion: string;
}

export interface GameSession {
	version: number;
	meta: ExpeditionMeta;
	world: WorldTruth;
	inventory: PlayerInventory;
	observations: Observation[];
	specimens: Specimen[];
	runs: ExperimentRun[];
	hypotheses: Hypothesis[];
	discoveries: Discovery[];
	unlocks: TechnologyUnlock[];
	dossier: DossierEvent[];
	poiStates: Record<string, DiscoveryState>;
	mapLocations: MapLocation[];
	/** Last NOVA investigations, keyed by id. */
	novaInsights: { id: string; question: string; investigation: NovaInvestigation; contextTokens: number; createdAt: Millis }[];
	sequence: number;
}
