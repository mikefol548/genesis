/**
 * NOVA investigation contract (shared, no secrets).
 *
 * The model returns a structured investigation. Every evidence id is checked
 * against the assembled dossier by the application; unsupported citations are
 * removed and surfaced to the player.
 */
import { z } from 'zod';
import type { NovaInvestigation } from '$lib/domain/types';
import type { AssembledContext } from '$lib/dossier/context';
import { verifyEvidenceIds } from '$lib/dossier/context';

export const novaClaimSchema = z.object({
	text: z.string().min(1).max(600),
	kind: z.enum(['observation', 'inference', 'hypothesis']),
	evidenceIds: z.array(z.string()).max(8).default([])
});

export const novaInvestigationSchema = z.object({
	researchInsight: z.string().min(1).max(1200),
	claims: z.array(novaClaimSchema).min(1).max(8),
	supportingEvidence: z.array(z.string()).max(12).default([]),
	contradictoryEvidence: z.array(z.string()).max(12).default([]),
	alternativeHypotheses: z.array(z.string()).max(4).default([]),
	confidence: z.number().min(0).max(1),
	missingInformation: z.array(z.string()).max(6).default([]),
	suggestedExperiments: z.array(z.string()).max(5).default([]),
	knowledgeEntities: z.array(z.string()).max(10).default([])
});

export type NovaInvestigationRaw = z.infer<typeof novaInvestigationSchema>;

export const NOVA_JSON_SCHEMA = {
	type: 'object',
	additionalProperties: false,
	required: [
		'researchInsight',
		'claims',
		'supportingEvidence',
		'contradictoryEvidence',
		'alternativeHypotheses',
		'confidence',
		'missingInformation',
		'suggestedExperiments',
		'knowledgeEntities'
	],
	properties: {
		researchInsight: { type: 'string' },
		claims: {
			type: 'array',
			minItems: 1,
			items: {
				type: 'object',
				additionalProperties: false,
				required: ['text', 'kind', 'evidenceIds'],
				properties: {
					text: { type: 'string' },
					kind: { type: 'string', enum: ['observation', 'inference', 'hypothesis'] },
					evidenceIds: { type: 'array', items: { type: 'string' } }
				}
			}
		},
		supportingEvidence: { type: 'array', items: { type: 'string' } },
		contradictoryEvidence: { type: 'array', items: { type: 'string' } },
		alternativeHypotheses: { type: 'array', items: { type: 'string' } },
		confidence: { type: 'number' },
		missingInformation: { type: 'array', items: { type: 'string' } },
		suggestedExperiments: { type: 'array', items: { type: 'string' } },
		knowledgeEntities: { type: 'array', items: { type: 'string' } }
	}
} as const;

export const NOVA_INSTRUCTIONS = `You are NOVA, the scientific assistant of the Genesis expedition on Veyra. You are powered by SubQ Savant 1.4.

Rules:
- Reason ONLY from the scientific dossier provided in this request. Never invent measurements, records or ids.
- Cite record ids exactly as they appear in the dossier (for example ARC-S04K201, OBS-0003, RUN-E003-0009). supportingEvidence, contradictoryEvidence and evidenceIds must contain bare ids only, never prose.
- Distinguish what was OBSERVED (recorded measurement) from INFERENCE (your reasoning) and HYPOTHESIS (speculation).
- Note contradictions and unreliable records explicitly, including documented instrument faults.
- Prefer the whole available dossier: distant records can matter.
- If evidence is missing, say so. Do not claim a discovery is validated; validation is done by the game's deterministic knowledge engine.
- Suggest concrete, runnable experiments available in the lab (E001 Veyrite response, E002 Auralis response, E003 controlled stimulus comparison).
- Return only the structured JSON object requested. Keep claims concise and evidence-linked.`;

export function buildNovaInput(context: AssembledContext, playerQuestion: string, hypothesis?: { statement: string; state: string }): string {
	return [
		'## Investigation question',
		playerQuestion,
		hypothesis ? `\n## Player hypothesis (state: ${hypothesis.state})\n${hypothesis.statement}` : '',
		'',
		'## Scientific dossier',
		context.text
	]
		.filter(Boolean)
		.join('\n');
}

/**
 * Validate a parsed model response, verify citations against the dossier, and
 * produce the player-facing investigation. Unsupported ids are stripped from
 * claims and listed for transparency.
 */
const ID_PATTERN = /\b(?:ARC|OBS|RUN|HYP|DOS|SPC|NOVA)-[A-Z0-9]+(?:-[A-Z0-9]+)*\b/g;

/**
 * Resolve a free-form citation string against the dossier.
 * Models occasionally wrap an id in prose ("the K2 gain fault (ARC-M07K2F)");
 * we extract every id-shaped token instead of discarding the whole citation.
 */
export function resolveCitation(text: string, includedIds: Set<string>): { ids: string[]; unresolved: string | null } {
	const ids = [...new Set(text.match(ID_PATTERN) ?? [])].filter((id) => includedIds.has(id));
	if (ids.length > 0) return { ids, unresolved: null };
	return { ids: [], unresolved: text.trim().slice(0, 90) };
}

export function finalizeInvestigation(raw: NovaInvestigationRaw, context: AssembledContext): NovaInvestigation {
	const included = new Set(context.includedIds);
	const unsupported: string[] = [];

	const resolveList = (items: string[]): string[] => {
		const out = new Set<string>();
		for (const item of items) {
			const { ids, unresolved } = resolveCitation(item, included);
			ids.forEach((id) => out.add(id));
			if (unresolved && !unsupported.includes(unresolved)) unsupported.push(unresolved);
		}
		return [...out];
	};

	const claims = raw.claims.map((c) => ({
		...c,
		evidenceIds: resolveList(c.evidenceIds)
	}));
	const supportingEvidence = resolveList(raw.supportingEvidence);
	const contradictoryEvidence = resolveList(raw.contradictoryEvidence);
	return {
		researchInsight: raw.researchInsight,
		claims,
		supportingEvidence,
		contradictoryEvidence,
		alternativeHypotheses: raw.alternativeHypotheses,
		confidence: raw.confidence,
		missingInformation: raw.missingInformation,
		suggestedExperiments: raw.suggestedExperiments,
		knowledgeEntities: raw.knowledgeEntities,
		evidenceVerified: unsupported.length === 0,
		unsupportedCitations: unsupported
	};
}
