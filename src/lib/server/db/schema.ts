/**
 * D1 persistence schema (Drizzle ORM, SQLite dialect).
 *
 * Authoritative simulation data (world_states) is stored separately from
 * player-visible evidence (observations, experiment_runs, dossier_events) and
 * from NOVA session metadata (savant_sessions). Hidden truth columns are never
 * joined into the dossier queries in repository.ts.
 */
import { index, integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const expeditions = sqliteTable('expeditions', {
	id: text('id').primaryKey(),
	seed: integer('seed').notNull(),
	simVersion: text('sim_version').notNull(),
	status: text('status').notNull().default('active'),
	startedAt: integer('started_at').notNull(),
	savedAt: integer('saved_at').notNull(),
	summary: text('summary')
});

export const worldStates = sqliteTable('world_states', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	tick: integer('tick').notNull(),
	/** Authoritative world truth. Never included in NOVA context. */
	payload: text('payload').notNull(),
	createdAt: integer('created_at').notNull()
});

export const locations = sqliteTable('locations', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	name: text('name').notNull(),
	kind: text('kind').notNull(),
	x: real('x').notNull(),
	y: real('y').notNull(),
	revealed: integer('revealed').notNull().default(0),
	discoveryState: text('discovery_state').notNull().default('undiscovered')
});

export const organisms = sqliteTable('organisms', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	code: text('code').notNull(),
	name: text('name').notNull(),
	discovered: integer('discovered').notNull().default(0),
	/** Player-visible profile only. */
	payload: text('payload')
});

export const specimens = sqliteTable('specimens', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	targetId: text('target_id').notNull(),
	targetName: text('target_name').notNull(),
	kind: text('kind').notNull(),
	massG: real('mass_g').notNull(),
	energyCost: integer('energy_cost').notNull(),
	collectedAt: integer('collected_at').notNull(),
	provenance: text('provenance').notNull()
});

export const observations = sqliteTable(
	'observations',
	{
		id: text('id').primaryKey(),
		expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
		sequence: integer('sequence').notNull(),
		timestamp: integer('timestamp').notNull(),
		locationId: text('location_id').notNull(),
		locationName: text('location_name').notNull(),
		targetId: text('target_id').notNull(),
		targetName: text('target_name').notNull(),
		instrument: text('instrument').notNull(),
		measurements: text('measurements').notNull(),
		notes: text('notes').notNull(),
		provenance: text('provenance').notNull()
	},
	(t) => [index('observations_expedition').on(t.expeditionId)]
);

export const experimentDefinitions = sqliteTable('experiment_definitions', {
	id: text('id').primaryKey(),
	code: text('code').notNull(),
	title: text('title').notNull(),
	description: text('description').notNull(),
	parameters: text('parameters').notNull(),
	simVersion: text('sim_version').notNull()
});

export const experimentRuns = sqliteTable(
	'experiment_runs',
	{
		id: text('id').primaryKey(),
		expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
		experimentId: text('experiment_id').notNull(),
		sequence: integer('sequence').notNull(),
		timestamp: integer('timestamp').notNull(),
		parameters: text('parameters').notNull(),
		measurements: text('measurements').notNull(),
		summary: text('summary').notNull(),
		provenance: text('provenance').notNull(),
		hypothesisId: text('hypothesis_id')
	},
	(t) => [index('runs_expedition').on(t.expeditionId)]
);

export const measurements = sqliteTable(
	'measurements',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		runId: text('run_id').references(() => experimentRuns.id),
		observationId: text('observation_id').references(() => observations.id),
		key: text('key').notNull(),
		label: text('label').notNull(),
		value: real('value').notNull(),
		unit: text('unit').notNull(),
		uncertainty: real('uncertainty')
	},
	(t) => [uniqueIndex('measurements_run_key').on(t.runId, t.key)]
);

export const hypotheses = sqliteTable('hypotheses', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	question: text('question').notNull(),
	statement: text('statement').notNull(),
	state: text('state').notNull().default('open'),
	createdAt: integer('created_at').notNull(),
	discoveryId: text('discovery_id')
});

export const evidenceReferences = sqliteTable('evidence_references', {
	id: integer('id').primaryKey({ autoIncrement: true }),
	hypothesisId: text('hypothesis_id').notNull().references(() => hypotheses.id),
	sourceId: text('source_id').notNull(),
	sourceKind: text('source_kind').notNull(),
	stance: text('stance').notNull(),
	note: text('note')
});

export const discoveries = sqliteTable('discoveries', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	title: text('title').notNull(),
	mechanism: text('mechanism').notNull(),
	evidenceIds: text('evidence_ids').notNull(),
	validatedAt: integer('validated_at').notNull(),
	simVersion: text('sim_version').notNull()
});

export const technologyUnlocks = sqliteTable('technology_unlocks', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	technology: text('technology').notNull(),
	discoveryId: text('discovery_id').notNull(),
	unlockedAt: integer('unlocked_at').notNull()
});

export const playerInventory = sqliteTable('player_inventory', {
	expeditionId: text('expedition_id').primaryKey().references(() => expeditions.id),
	energy: integer('energy').notNull(),
	capacity: integer('capacity').notNull(),
	resonanceScanner: integer('resonance_scanner').notNull().default(0),
	specimenIds: text('specimen_ids').notNull()
});

export const researchDossiers = sqliteTable('research_dossiers', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	version: integer('version').notNull(),
	recordCount: integer('record_count').notNull(),
	tokensEstimate: integer('tokens_estimate').notNull(),
	exportedAt: integer('exported_at').notNull()
});

export const dossierEvents = sqliteTable(
	'dossier_events',
	{
		id: text('id').primaryKey(),
		expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
		kind: text('kind').notNull(),
		sequence: integer('sequence').notNull(),
		recordedAt: integer('recorded_at').notNull(),
		sourceId: text('source_id').notNull(),
		title: text('title').notNull(),
		summary: text('summary').notNull(),
		payload: text('payload').notNull(),
		provenance: text('provenance').notNull()
	},
	(t) => [index('dossier_expedition').on(t.expeditionId)]
);

export const savantSessions = sqliteTable('savant_sessions', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').references(() => expeditions.id),
	responseId: text('response_id').notNull(),
	model: text('model').notNull(),
	contextMode: text('context_mode').notNull(),
	contextTokens: integer('context_tokens').notNull(),
	contextRecords: integer('context_records').notNull(),
	inputTokens: integer('input_tokens').notNull(),
	outputTokens: integer('output_tokens').notNull(),
	reasoningTokens: integer('reasoning_tokens').notNull(),
	question: text('question').notNull(),
	createdAt: integer('created_at').notNull()
});

/** All tables, used by tests and documentation. */
export const TABLES = {
	expeditions,
	worldStates,
	locations,
	organisms,
	specimens,
	observations,
	experimentDefinitions,
	experimentRuns,
	measurements,
	hypotheses,
	evidenceReferences,
	discoveries,
	technologyUnlocks,
	playerInventory,
	researchDossiers,
	dossierEvents,
	savantSessions
};

/** Stable composite key helper for join tables. */
export const compositeKey = primaryKey;

/* ------------------------- Genesis 2.0 entities ------------------------- */

export const regions = sqliteTable('regions', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	name: text('name').notNull(),
	biome: text('biome').notNull(),
	seed: integer('seed').notNull(),
	discovered: integer('discovered').notNull().default(0),
	source: text('source').notNull(),
	definitionHash: text('definition_hash').notNull(),
	definition: text('definition').notNull(),
	createdAt: integer('created_at').notNull()
});

export const species = sqliteTable('species', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	regionId: text('region_id').notNull(),
	name: text('name').notNull(),
	genus: text('genus').notNull(),
	niche: text('niche').notNull(),
	diet: text('diet').notNull(),
	population: real('population').notNull(),
	carryingCapacity: real('carrying_capacity').notNull(),
	parentId: text('parent_id'),
	generation: integer('generation').notNull().default(0),
	source: text('source').notNull(),
	discovered: integer('discovered').notNull().default(0),
	morphology: text('morphology').notNull(),
	traits: text('traits').notNull()
});

export const populations = sqliteTable(
	'populations',
	{
		id: integer('id').primaryKey({ autoIncrement: true }),
		expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
		regionId: text('region_id').notNull(),
		speciesId: text('species_id').notNull(),
		tick: integer('tick').notNull(),
		population: real('population').notNull()
	},
	(t) => [index('populations_species').on(t.speciesId, t.tick)]
);

export const generationProposals = sqliteTable('generation_proposals', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	regionId: text('region_id').notNull(),
	niche: text('niche').notNull(),
	model: text('model').notNull(),
	responseId: text('response_id').notNull(),
	accepted: integer('accepted').notNull(),
	errors: text('errors').notNull(),
	payload: text('payload').notNull(),
	createdAt: integer('created_at').notNull()
});

export const protocolRuns = sqliteTable('protocol_runs', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	protocolId: text('protocol_id').notNull(),
	protocolVersion: integer('protocol_version').notNull(),
	tick: integer('tick').notNull(),
	negative: integer('negative').notNull(),
	aggregate: text('aggregate').notNull(),
	steps: text('steps').notNull(),
	provenance: text('provenance').notNull()
});

export const inventions = sqliteTable('inventions', {
	id: text('id').primaryKey(),
	expeditionId: text('expedition_id').notNull().references(() => expeditions.id),
	name: text('name').notNull(),
	blueprint: text('blueprint').notNull(),
	capabilities: text('capabilities').notNull(),
	validated: integer('validated').notNull(),
	validationScore: real('validation_score').notNull(),
	integratedAtTick: integer('integrated_at_tick')
});
