/**
 * Scientific dossier assembly and context modes for the long-context demo.
 *
 * The dossier is assembled from player-accessible records only: field
 * observations, experiment runs, hypotheses, discoveries and the Kestrel
 * archive. Hidden World Truth fields are never serialized here.
 */
import type { GameSession } from '$lib/domain/types';
import type { ArchiveRecord } from './archive';

export type ContextMode = 'full' | 'reduced' | 'retrieval';

export interface DossierRecord {
	id: string;
	kind: string;
	title: string;
	text: string;
	source: 'expedition' | 'archive';
	cycle?: number;
	station?: string;
}

export interface AssembledContext {
	mode: ContextMode;
	question: string;
	text: string;
	estimatedTokens: number;
	recordCount: number;
	archiveRecords: number;
	expeditionRecords: number;
	includedIds: string[];
	/** Fraction of the complete archive included, 0–1. */
	coverage: number;
}

export const TOKEN_ESTIMATE_NOTE =
	'Token counts are estimated as characters/4 (documented limitation; SubQ usage counters are authoritative).';

export function archiveToDossierRecords(archive: ArchiveRecord[]): DossierRecord[] {
	return archive.map((r) => ({
		id: r.id,
		kind: r.kind,
		title: `${r.id} · ${r.station} · cycle ${r.cycle} · ${r.kind}`,
		text: [
			`### ${r.id} · ${r.station} · cycle ${String(r.cycle).padStart(2, '0')} · ${r.date}`,
			`Source: ${r.source}`,
			`Purpose: ${r.purpose}`,
			`Relation: ${r.relation}`,
			r.relatedRecords.length ? `Cross-references: ${r.relatedRecords.join(', ')}` : '',
			'',
			r.body
		]
			.filter(Boolean)
			.join('\n'),
		source: 'archive',
		cycle: r.cycle,
		station: r.station
	}));
}

export function expeditionDossierRecords(session: GameSession): DossierRecord[] {
	return session.dossier
		.filter((e) => e.kind !== 'archive-record')
		.map((e) => ({
			id: e.sourceId,
			kind: e.kind,
			title: e.title,
			text: [
				`### ${e.id} · ${e.kind} · ${new Date(e.recordedAt).toISOString()}`,
				`Source: ${e.sourceId} (${e.provenance.origin})`,
				e.summary,
				JSON.stringify(e.payload, null, 0)
			].join('\n'),
			source: 'expedition'
		}));
}

export function estimateTokens(text: string): number {
	return Math.ceil(text.length / 4);
}

/* ------------------------- retrieval baseline ------------------------- */

const STOPWORDS = new Set(
	'the a an and or of to in on at for with from by is are was were be been what which who why how does do did not no than that this these those it its as into about over under between during after before'.split(
		' '
	)
);

function terms(text: string): string[] {
	return text
		.toLowerCase()
		.replace(/[^a-z0-9_.-]+/g, ' ')
		.split(' ')
		.filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

function scoreRecord(record: DossierRecord, queryTerms: Map<string, number>): number {
	const text = `${record.title} ${record.text}`.toLowerCase();
	let score = 0;
	for (const [term, weight] of queryTerms) {
		const occurrences = text.split(term).length - 1;
		if (occurrences > 0) score += weight * (1 + Math.log(occurrences));
	}
	// Modest boost for synthesis records so the baseline is reasonable, not strawman.
	if (record.kind === 'MISSION_REPORT') score *= 1.15;
	return score;
}

export function retrievalSelect(records: DossierRecord[], question: string, k: number): DossierRecord[] {
	const queryTerms = new Map<string, number>();
	for (const t of terms(question)) queryTerms.set(t, (queryTerms.get(t) ?? 0) + 1);
	return [...records]
		.map((r) => ({ r, s: scoreRecord(r, queryTerms) }))
		.filter((x) => x.s > 0)
		.sort((a, b) => b.s - a.s || a.r.id.localeCompare(b.r.id))
		.slice(0, k)
		.map((x) => x.r);
}

/* --------------------------- context modes --------------------------- */

export interface AssembleOptions {
	mode: ContextMode;
	question: string;
	/** Retrieval baseline size. */
	k?: number;
	/** Reduced baseline: only this many most recent archive cycles. */
	reducedCycles?: number;
}

export function assembleContext(
	session: GameSession,
	archive: ArchiveRecord[],
	options: AssembleOptions
): AssembledContext {
	const archiveRecords = archiveToDossierRecords(archive);
	const expedition = expeditionDossierRecords(session);
	let selectedArchive: DossierRecord[] = [];

	if (options.mode === 'full') {
		selectedArchive = archiveRecords;
	} else if (options.mode === 'retrieval') {
		selectedArchive = retrievalSelect(archiveRecords, options.question, options.k ?? 40);
	} else {
		const cycles = options.reducedCycles ?? 2;
		const maxCycle = archive.reduce((m, r) => Math.max(m, r.cycle), 0);
		selectedArchive = archiveRecords.filter((r) => (r.cycle ?? 0) > maxCycle - cycles);
	}

	const records = [...expedition, ...selectedArchive];
	const header = [
		'# GENESIS · Scientific dossier',
		`Expedition: ${session.meta.id} · seed ${session.meta.seed} · simulation ${session.meta.simVersion}`,
		`Context mode: ${options.mode.toUpperCase()} · ${records.length} records · ~${estimateTokens(records.map((r) => r.text).join('\n\n'))} tokens`,
		'All records below are player-accessible. Hidden simulation truth is excluded.',
		'',
		`# Investigation question`,
		options.question
	].join('\n');
	const text = `${header}\n\n${records.map((r) => r.text).join('\n\n')}`;
	return {
		mode: options.mode,
		question: options.question,
		text,
		estimatedTokens: estimateTokens(text),
		recordCount: records.length,
		archiveRecords: selectedArchive.length,
		expeditionRecords: expedition.length,
		includedIds: records.map((r) => r.id),
		coverage: archiveRecords.length ? selectedArchive.length / archiveRecords.length : 0
	};
}

/** Validate model-cited evidence ids against the assembled dossier. */
export function verifyEvidenceIds(ids: string[], context: AssembledContext): { valid: string[]; invalid: string[] } {
	const set = new Set(context.includedIds);
	const valid: string[] = [];
	const invalid: string[] = [];
	for (const id of ids) {
		if (set.has(id)) valid.push(id);
		else invalid.push(id);
	}
	return { valid, invalid };
}
