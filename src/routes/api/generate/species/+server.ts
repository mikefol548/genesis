import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { callSavant, SavantError } from '$lib/server/savant';
import { GENERATOR_INSTRUCTIONS, buildGeneratorInput, speciesProposalSchema, type SpeciesProposal } from '$lib/ai/generator';
import { validateSpeciesProposal, type GenerationValidation } from '$lib/v2/generation';
import type { RegionDefinition, RegionState } from '$lib/v2/contracts';

const requestSchema = z.object({
	region: z.object({
		id: z.string(),
		name: z.string(),
		biome: z.string(),
		climate: z.record(z.string(), z.number()),
		niches: z.array(z.string())
	}),
	state: z.object({
		regionId: z.string(),
		tick: z.number(),
		species: z.array(z.record(z.string(), z.unknown()))
	}),
	nicheHint: z.string().optional(),
	seed: z.number(),
	index: z.number()
});

async function propose(context: ReturnType<typeof buildContext>, correction?: string): Promise<{ proposal: SpeciesProposal; responseId: string; model: string; usage: unknown }> {
	const input = buildGeneratorInput(context) + (correction ? `\n\n## Correction required\nThe deterministic engine rejected your previous proposal:\n${correction}\nPropose a corrected species.` : '');
	const response = await callSavant({
		instructions: GENERATOR_INSTRUCTIONS,
		input,
		jsonSchema: { name: 'species_proposal', schema: z.toJSONSchema(speciesProposalSchema) as Record<string, unknown> },
		effort: 'high',
		maxOutputTokens: 4000
	});
	const parsed = JSON.parse(response.outputText);
	const validated = speciesProposalSchema.safeParse(parsed);
	if (!validated.success) {
		throw new Error(`Invalid proposal structure: ${validated.error.issues.map((i) => i.path.join('.')).join(', ')}`);
	}
	return { proposal: validated.data, responseId: response.id, model: response.model, usage: response.usage };
}

function buildContext(body: z.infer<typeof requestSchema>) {
	return {
		region: body.region,
		species: (body.state.species as { id: string; name: string; diet: string; niche: string; population: number }[]).map((s) => ({
			id: s.id,
			name: s.name,
			diet: s.diet,
			niche: s.niche,
			population: s.population
		})),
		nicheHint: body.nicheHint
	};
}

/**
 * POST /api/generate/species
 * Savant proposes a species; the deterministic engine validates it with a
 * control simulation. One corrective revision is allowed. The LLM never
 * commits the species: the client commits an accepted proposal atomically.
 */
export const POST: RequestHandler = async ({ request }) => {
	let body: z.infer<typeof requestSchema>;
	try {
		body = requestSchema.parse(await request.json());
	} catch {
		return json({ error: 'Requête de génération invalide.', code: 'BAD_REQUEST' }, { status: 400 });
	}

	const region = body.region as unknown as RegionDefinition;
	// Normalize the client summary into a complete RegionState for the control simulation.
	const state: RegionState = {
		regionId: body.state.regionId,
		tick: body.state.tick,
		species: body.state.species as unknown as RegionState['species'],
		history: [],
		events: []
	};
	const context = buildContext(body);

	try {
		const first = await propose(context);
		let validation: GenerationValidation = validateSpeciesProposal(first.proposal, region, state, body.seed, body.index);
		let attempts = [{ proposal: first.proposal, validation, responseId: first.responseId }];

		if (!validation.accepted) {
			const second = await propose(context, validation.errors.join('\n'));
			const secondValidation = validateSpeciesProposal(second.proposal, region, state, body.seed, body.index);
			attempts = [...attempts, { proposal: second.proposal, validation: secondValidation, responseId: second.responseId }];
			validation = secondValidation;
		}

		return json({
			ok: true,
			accepted: validation.accepted,
			proposal: attempts[attempts.length - 1].proposal,
			species: validation.species ?? null,
			validation,
			attempts: attempts.map((a) => ({ responseId: a.responseId, accepted: a.validation.accepted, errors: a.validation.errors })),
			model: first.model,
			usage: first.usage
		});
	} catch (err) {
		if (err instanceof SavantError) {
			const status = err.code === 'MISSING_KEY' ? 503 : err.code === 'RATE_LIMIT' ? 429 : 502;
			return json({ error: err.message, code: err.code }, { status });
		}
		return json({ error: err instanceof Error ? err.message : 'Génération impossible.', code: 'GENERATION_FAILED' }, { status: 502 });
	}
};
