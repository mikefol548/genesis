/**
 * Genesis 2.0 contracts.
 *
 * V2 keeps the V1 evidence/dossier contracts intact and adds the living world:
 * regions, species, populations, mechanisms, free protocols and inventions.
 * Everything is versioned; persisted records carry provenance.
 */
export const V2_VERSION = '2.0.0';
export const ECOLOGY_RULES_VERSION = 1;
export const MECHANISM_GRAMMAR_VERSION = 1;

/* ------------------------------------------------------------------ */
/* Regions   (geography is generated once and never rewritten)          */
/* ------------------------------------------------------------------ */

export type Biome = 'SHALLOWS' | 'GLASS_TERRACE' | 'DEEP_GALLERY';

export interface RegionClimate {
	temperatureC: number;
	pressureBar: number;
	humidity: number;
	illuminationLux: number;
	waterSaturation: number;
}

export interface RegionTerrain {
	/** 0–1 roughness used by the renderer and by movement. */
	roughness: number;
	waterLevel: number;
	/** Palette indexes resolved by the art layer. */
	palette: { sky: number; ground: number; accent: number };
	groundAmplitude: number;
	groundFrequency: number;
}

export interface RegionDefinition {
	id: string;
	version: number;
	name: string;
	biome: Biome;
	seed: number;
	climate: RegionClimate;
	terrain: RegionTerrain;
	/** Ecological niches available in this region. */
	niches: string[];
	discovered: boolean;
	source: 'seed' | 'savant';
	provenance: { createdAtTick: number; proposalId?: string; definitionHash: string };
}

/* ------------------------------------------------------------------ */
/* Species and ecology                                                */
/* ------------------------------------------------------------------ */

export type BodyPlan = 'radial' | 'stalk' | 'crawler' | 'filament' | 'drift';
export type Diet = 'mineral' | 'phototroph' | 'herbivore' | 'detritivore' | 'parasite';
export type RelationshipType = 'predation' | 'mutualism' | 'competition' | 'substrate';

export interface Appendage {
	type: 'tendril' | 'fin' | 'spore' | 'leg' | 'frond';
	count: number;
	lengthCm: number;
}

/** Parametric morphology: rendered procedurally, never a fixed asset. */
export interface SpeciesMorphology {
	bodyPlan: BodyPlan;
	sizeCm: number;
	segments: number;
	symmetry: number;
	hue: number;
	glow: number;
	appendages: Appendage[];
}

export interface SpeciesTraits {
	metabolicRate: number;
	growthRate: number;
	mobility: number;
	photosensitivity: number;
	vibrationSensitivity: number;
	resilience: number;
}

export interface SpeciesRelationship {
	targetSpeciesId: string;
	type: RelationshipType;
	strength: number;
}

export interface Species {
	id: string;
	version: number;
	name: string;
	genus: string;
	regionId: string;
	niche: string;
	diet: Diet;
	morphology: SpeciesMorphology;
	traits: SpeciesTraits;
	relationships: SpeciesRelationship[];
	population: number;
	/** Carrying capacity in this region. */
	carryingCapacity: number;
	lineage: { parentId?: string; generation: number };
	discovered: boolean;
	provenance: {
		source: 'seed' | 'savant' | 'evolution';
		proposalId?: string;
		createdAtTick: number;
	};
}

export interface PopulationSnapshot {
	tick: number;
	regionId: string;
	speciesId: string;
	population: number;
}

export interface EcologicalEvent {
	id: string;
	tick: number;
	regionId: string;
	kind: 'growth' | 'crash' | 'speciation' | 'extinction' | 'interaction';
	speciesId: string;
	message: string;
}

export interface RegionState {
	regionId: string;
	tick: number;
	species: Species[];
	history: PopulationSnapshot[];
	events: EcologicalEvent[];
}

/* ------------------------------------------------------------------ */
/* Mechanism grammar                                                  */
/* ------------------------------------------------------------------ */

export interface MechanismEnvironment {
	temperatureC: number;
	pressureBar: number;
	humidity: number;
	illuminationLux: number;
	waterSaturation: number;
}

export interface Substrate {
	resonanceHz: number;
	qualityFactor: number;
	piezoGain: number;
	biofilmCoverage: number;
}

export interface MechanismContext {
	tick: number;
	seed: number;
	environment: MechanismEnvironment;
	substrate: Substrate;
	organism?: {
		vibrationSensitivity: number;
		photosensitivity: number;
		metabolicRate: number;
		population: number;
		carryingCapacity: number;
	};
}

export interface MechanismValue {
	key: string;
	value: number;
	unit: string;
	uncertainty: number;
}

export interface MechanismInput {
	frequencyHz?: number;
	amplitudeMm?: number;
	durationS?: number;
	lightLux?: number;
	chemicalGradient?: number;
	population?: number;
	[key: string]: number | undefined;
}

export interface Mechanism {
	id: string;
	version: number;
	label: string;
	/** Input keys this mechanism reads (must be provided or produced upstream). */
	consumes: string[];
	/** Output keys this mechanism produces. */
	produces: string[];
	preconditions(ctx: MechanismContext, input: MechanismInput): string[];
	apply(ctx: MechanismContext, input: MechanismInput): { outputs: MechanismValue[]; state: Record<string, number> };
}

export interface MechanismResolution {
	ok: boolean;
	order: string[];
	outputs: MechanismValue[];
	state: Record<string, number>;
	errors: string[];
	trace: { mechanismId: string; outputs: string[] }[];
}

/* ------------------------------------------------------------------ */
/* Free protocols (composable experimentation)                        */
/* ------------------------------------------------------------------ */

export type StimulusType = 'vibration' | 'light' | 'heat' | 'chemical';

export interface ProtocolStep {
	id: string;
	stimulus: StimulusType;
	frequencyHz?: number;
	amplitudeMm?: number;
	durationS: number;
	lightLux?: number;
	chemicalGradient?: number;
	temperatureDeltaC?: number;
	/** Measure these mechanism outputs. */
	measure: string[];
}

export interface Protocol {
	id: string;
	version: number;
	title: string;
	subject: { kind: 'MINERAL' | 'FLORA' | 'BIOFILM' | 'FAUNA' | 'SPECIES'; id?: string; label: string };
	steps: ProtocolStep[];
	/** Repetitions and whether a no-stimulus control is run. */
	repetitions: number;
	control: boolean;
	createdAtTick: number;
	author: 'player' | 'nova-proposal';
}

export interface ProtocolRun {
	id: string;
	protocolId: string;
	protocolVersion: number;
	tick: number;
	steps: { stepId: string; outputs: MechanismValue[]; controlOutputs?: MechanismValue[] }[];
	aggregate: MechanismValue[];
	negative: boolean;
	provenance: { engine: string; seed: number; grammarVersion: number };
}

/* ------------------------------------------------------------------ */
/* Invention workshop                                                 */
/* ------------------------------------------------------------------ */

export type ComponentPort = 'power' | 'signal' | 'optical' | 'mechanical' | 'sample';

export interface ComponentDef {
	id: string;
	label: string;
	category: 'sensor' | 'energy' | 'actuator' | 'analysis' | 'structure';
	ports: { port: ComponentPort; direction: 'in' | 'out' }[];
	cost: number;
	massKg: number;
	effects: {
		scanRange?: number;
		sensitivity?: number;
		energyDraw?: number;
		sampleCapacity?: number;
		resonanceDetection?: number;
	};
	description: string;
}

export interface BlueprintConnection {
	from: string;
	to: string;
	port: ComponentPort;
}

export interface Blueprint {
	id: string;
	version: number;
	name: string;
	components: string[];
	connections: BlueprintConnection[];
	createdAtTick: number;
}

export interface InventionCapabilities {
	scanRange: number;
	sensitivity: number;
	energyDraw: number;
	sampleCapacity: number;
	resonanceDetection: number;
}

export interface Invention {
	id: string;
	blueprintId: string;
	name: string;
	capabilities: InventionCapabilities;
	validated: boolean;
	validationScore: number;
	integratedAtTick?: number;
	notes: string[];
}

/* ------------------------------------------------------------------ */
/* Autonomous stations                                                */
/* ------------------------------------------------------------------ */

export interface StationMeasurement {
	key: string;
	value: number;
	unit: string;
	uncertainty: number;
}

export interface StationReading {
	tick: number;
	recordedAt: number;
	measurements: StationMeasurement[];
	note: string;
}

export interface AutonomousStation {
	id: string;
	regionId: string;
	poiId: string;
	poiName: string;
	deployedAtTick: number;
	deployedAt: number;
	lastTick: number;
	readings: StationReading[];
}

/* ------------------------------------------------------------------ */
/* Savant generation                                                   */
/* ------------------------------------------------------------------ */

export interface GenerationProposal {
	schemaVersion: number;
	proposalId: string;
	kind: 'species';
	regionId: string;
	niche: string;
	/** Structured proposal returned by the generator. */
	payload: Record<string, unknown>;
	provenance: {
		model: string;
		responseId?: string;
		createdAtTick: number;
		instructionsVersion: string;
	};
	/** Validation outcome recorded whether accepted or rejected. */
	validation: { accepted: boolean; errors: string[]; warnings: string[] };
}
