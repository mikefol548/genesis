import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { callSavant, SavantError } from '$lib/server/savant';
import { NOVA_INSTRUCTIONS, NOVA_JSON_SCHEMA, buildNovaInput, finalizeInvestigation, novaInvestigationSchema } from '$lib/ai/nova';
import type { AssembledContext } from '$lib/dossier/context';

interface NovaRequestBody {
	question?: string;
	context?: Pick<AssembledContext, 'text' | 'estimatedTokens' | 'includedIds' | 'mode' | 'recordCount' | 'archiveRecords' | 'coverage'>;
	hypothesis?: { statement: string; state: string };
	previousResponseId?: string;
	effort?: 'low' | 'high' | 'max';
}

/**
 * POST /api/nova
 * Runs an evidence-grounded investigation over a client-assembled dossier
 * (player-accessible records only). The API key never leaves the server.
 */
export const POST: RequestHandler = async ({ request, fetch }) => {
	void fetch;
	let body: NovaRequestBody;
	try {
		body = (await request.json()) as NovaRequestBody;
	} catch {
		return json({ error: 'Invalid JSON body.' }, { status: 400 });
	}
	const question = (body.question ?? '').trim();
	if (question.length < 3) return json({ error: 'A research question is required.' }, { status: 400 });
	if (!body.context?.text || !Array.isArray(body.context.includedIds)) {
		return json({ error: 'A scientific dossier context is required.' }, { status: 400 });
	}
	if (body.context.text.length > 6_000_000) {
		return json({ error: 'Dossier exceeds the supported context size.' }, { status: 413 });
	}

	const context: AssembledContext = {
		mode: body.context.mode ?? 'full',
		question,
		text: body.context.text,
		estimatedTokens: body.context.estimatedTokens ?? Math.ceil(body.context.text.length / 4),
		recordCount: body.context.recordCount ?? body.context.includedIds.length,
		archiveRecords: body.context.archiveRecords ?? 0,
		expeditionRecords: 0,
		includedIds: body.context.includedIds,
		coverage: body.context.coverage ?? 0
	};

	try {
		let response: Awaited<ReturnType<typeof callSavant>> | null = null;
		let validated: ReturnType<typeof novaInvestigationSchema.safeParse> | null = null;
		for (let attempt = 0; attempt < 2; attempt++) {
			response = await callSavant({
				instructions: NOVA_INSTRUCTIONS,
				input:
					buildNovaInput(context, question, body.hypothesis) +
					(attempt > 0
						? '\n\n## Correction required\nYour previous answer was not valid. Return ONLY a JSON object matching the requested schema, with a non-empty claims array and every string field filled.'
						: ''),
				jsonSchema: { name: 'nova_investigation', schema: NOVA_JSON_SCHEMA as unknown as Record<string, unknown> },
				previousResponseId: body.previousResponseId,
				effort: body.effort ?? 'high',
				maxOutputTokens: 8000
			});
			let parsed: unknown;
			try {
				parsed = JSON.parse(response.outputText);
			} catch {
				validated = null;
				continue;
			}
			validated = novaInvestigationSchema.safeParse(parsed);
			if (validated.success) break;
		}
		if (!response || !validated?.success) {
			return json(
				{
					error: 'NOVA returned an invalid investigation after retry. The investigation was not recorded.',
					issues: validated && !validated.success ? validated.error.issues.slice(0, 8) : [],
					raw: response?.outputText.slice(0, 4000)
				},
				{ status: 502 }
			);
		}
		const investigation = finalizeInvestigation(validated.data, context);
		return json({
			ok: true,
			investigation,
			responseId: response.id,
			model: response.model,
			usage: response.usage,
			contextTokens: context.estimatedTokens,
			contextRecords: context.recordCount
		});
	} catch (err) {
		if (err instanceof SavantError) {
			const status = err.code === 'MISSING_KEY' ? 503 : err.code === 'RATE_LIMIT' ? 429 : err.code === 'TIMEOUT' ? 504 : 502;
			return json({ error: err.message, code: err.code }, { status });
		}
		return json({ error: 'Unexpected NOVA failure.', code: 'UNKNOWN' }, { status: 500 });
	}
};
