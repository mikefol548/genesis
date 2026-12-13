/**
 * Persistence repository for expeditions.
 *
 * Records are append-only: saving the same expedition twice never duplicates
 * evidence, because every entity id is a stable primary key and inserts use
 * ON CONFLICT DO NOTHING. Hidden world truth lives only in world_states and is
 * never selected by the dossier query used for NOVA context.
 */
import { eq } from 'drizzle-orm';
import type { GameSession, Observation, ExperimentRun } from '$lib/domain/types';
import type { GenesisDb } from './index';
import {
	discoveries,
	dossierEvents,
	evidenceReferences,
	expeditions,
	experimentRuns,
	hypotheses,
	measurements,
	observations,
	playerInventory,
	specimens,
	technologyUnlocks,
	worldStates
} from './schema';

function now(): number {
	return Date.now();
}

export async function saveExpedition(db: GenesisDb, session: GameSession): Promise<void> {
	const at = now();
	await db
		.insert(expeditions)
		.values({
			id: session.meta.id,
			seed: session.meta.seed,
			simVersion: session.meta.simVersion,
			status: 'active',
			startedAt: session.meta.startedAt,
			savedAt: at,
			summary: `sequence ${session.sequence}`
		})
		.onConflictDoUpdate({
			target: expeditions.id,
			set: { savedAt: at, summary: `sequence ${session.sequence}`, status: 'active' }
		});

	await db
		.insert(worldStates)
		.values({
			id: `${session.meta.id}-W${session.sequence}`,
			expeditionId: session.meta.id,
			tick: session.world.environment.tick,
			payload: JSON.stringify(session.world),
			createdAt: at
		})
		.onConflictDoNothing();

	await db
		.insert(playerInventory)
		.values({
			expeditionId: session.meta.id,
			energy: session.inventory.energy,
			capacity: session.inventory.capacity,
			resonanceScanner: session.inventory.resonanceScanner ? 1 : 0,
			specimenIds: JSON.stringify(session.inventory.specimenIds)
		})
		.onConflictDoUpdate({
			target: playerInventory.expeditionId,
			set: {
				energy: session.inventory.energy,
				resonanceScanner: session.inventory.resonanceScanner ? 1 : 0,
				specimenIds: JSON.stringify(session.inventory.specimenIds)
			}
		});

	if (session.observations.length) {
		await db
			.insert(observations)
			.values(
				session.observations.map((o: Observation) => ({
					id: o.id,
					expeditionId: session.meta.id,
					sequence: o.sequence,
					timestamp: o.timestamp,
					locationId: o.locationId,
					locationName: o.locationName,
					targetId: o.targetId,
					targetName: o.targetName,
					instrument: o.instrument,
					measurements: JSON.stringify(o.measurements),
					notes: o.notes,
					provenance: JSON.stringify(o.provenance)
				}))
			)
			.onConflictDoNothing();
	}

	if (session.specimens.length) {
		await db
			.insert(specimens)
			.values(
				session.specimens.map((s) => ({
					id: s.id,
					expeditionId: session.meta.id,
					targetId: s.targetId,
					targetName: s.targetName,
					kind: s.kind,
					massG: s.massG,
					energyCost: s.energyCost,
					collectedAt: s.collectedAt,
					provenance: JSON.stringify(s.provenance)
				}))
			)
			.onConflictDoNothing();
	}

	if (session.runs.length) {
		await db
			.insert(experimentRuns)
			.values(
				session.runs.map((r: ExperimentRun) => ({
					id: r.id,
					expeditionId: session.meta.id,
					experimentId: r.experimentId,
					sequence: r.sequence,
					timestamp: r.timestamp,
					parameters: JSON.stringify(r.parameters),
					measurements: JSON.stringify(r.measurements),
					summary: r.summary,
					provenance: JSON.stringify(r.provenance),
					hypothesisId: r.hypothesisId ?? null
				}))
			)
			.onConflictDoNothing();
		const rows = session.runs.flatMap((r) =>
			r.measurements.map((m) => ({
				runId: r.id,
				observationId: null,
				key: m.key,
				label: m.label,
				value: m.value,
				unit: m.unit,
				uncertainty: m.uncertainty
			}))
		);
		if (rows.length) await db.insert(measurements).values(rows).onConflictDoNothing();
	}

	if (session.hypotheses.length) {
		for (const h of session.hypotheses) {
			await db
				.insert(hypotheses)
				.values({
					id: h.id,
					expeditionId: session.meta.id,
					question: h.question,
					statement: h.statement,
					state: h.state,
					createdAt: h.createdAt,
					discoveryId: h.discoveryId ?? null
				})
				.onConflictDoUpdate({ target: hypotheses.id, set: { state: h.state, discoveryId: h.discoveryId ?? null } });
		}
		for (const h of session.hypotheses) {
			if (!h.evidence.length) continue;
			await db
				.insert(evidenceReferences)
				.values(h.evidence.map((e) => ({ hypothesisId: h.id, sourceId: e.sourceId, sourceKind: e.sourceKind, stance: e.stance, note: e.note ?? null })))
				.onConflictDoNothing();
		}
	}

	if (session.discoveries.length) {
		await db
			.insert(discoveries)
			.values(
				session.discoveries.map((d) => ({
					id: d.id,
					expeditionId: session.meta.id,
					title: d.title,
					mechanism: d.mechanism,
					evidenceIds: JSON.stringify(d.evidenceIds),
					validatedAt: d.validatedAt,
					simVersion: d.simVersion
				}))
			)
			.onConflictDoNothing();
	}

	if (session.unlocks.length) {
		await db
			.insert(technologyUnlocks)
			.values(
				session.unlocks.map((u) => ({
					id: u.id,
					expeditionId: session.meta.id,
					technology: u.technology,
					discoveryId: u.discoveryId,
					unlockedAt: u.unlockedAt
				}))
			)
			.onConflictDoNothing();
	}

	if (session.dossier.length) {
		const existing = new Set(
			(await db.select({ id: dossierEvents.id }).from(dossierEvents).where(eq(dossierEvents.expeditionId, session.meta.id))).map((r) => r.id)
		);
		const fresh = session.dossier.filter((e) => !existing.has(e.id));
		if (fresh.length) {
			await db.insert(dossierEvents).values(
				fresh.map((e) => ({
					id: e.id,
					expeditionId: session.meta.id,
					kind: e.kind,
					sequence: e.sequence,
					recordedAt: e.recordedAt,
					sourceId: e.sourceId,
					title: e.title,
					summary: e.summary,
					payload: JSON.stringify(e.payload),
					provenance: JSON.stringify(e.provenance)
				}))
			);
		}
	}
}

export interface StoredExpedition {
	expedition: typeof expeditions.$inferSelect;
	world: unknown | null;
	inventory: typeof playerInventory.$inferSelect | null;
	observations: (typeof observations.$inferSelect)[];
	runs: (typeof experimentRuns.$inferSelect)[];
	hypotheses: (typeof hypotheses.$inferSelect)[];
	discoveries: (typeof discoveries.$inferSelect)[];
	unlocks: (typeof technologyUnlocks.$inferSelect)[];
	dossier: (typeof dossierEvents.$inferSelect)[];
}

/** Rebuild a stored expedition. World truth is returned only to the owner client. */
export async function loadExpedition(db: GenesisDb, id: string): Promise<StoredExpedition | null> {
	const [expedition] = await db.select().from(expeditions).where(eq(expeditions.id, id)).limit(1);
	if (!expedition) return null;
	const [world] = await db.select().from(worldStates).where(eq(worldStates.expeditionId, id)).limit(1);
	const [inventory] = await db.select().from(playerInventory).where(eq(playerInventory.expeditionId, id)).limit(1);
	return {
		expedition,
		world: world ? JSON.parse(world.payload) : null,
		inventory: inventory ?? null,
		observations: await db.select().from(observations).where(eq(observations.expeditionId, id)),
		runs: await db.select().from(experimentRuns).where(eq(experimentRuns.expeditionId, id)),
		hypotheses: await db.select().from(hypotheses).where(eq(hypotheses.expeditionId, id)),
		discoveries: await db.select().from(discoveries).where(eq(discoveries.expeditionId, id)),
		unlocks: await db.select().from(technologyUnlocks).where(eq(technologyUnlocks.expeditionId, id)),
		dossier: await db.select().from(dossierEvents).where(eq(dossierEvents.expeditionId, id))
	};
}
