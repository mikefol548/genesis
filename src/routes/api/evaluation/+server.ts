import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createSession, actionCollect, actionRunExperiment, actionScan } from '$lib/game/session';
import { generateArchive } from '$lib/dossier/archive';
import { assembleContext, type ContextMode } from '$lib/dossier/context';
import { callSavant, SavantError } from '$lib/server/savant';
import { NOVA_INSTRUCTIONS, NOVA_JSON_SCHEMA, buildNovaInput, finalizeInvestigation, novaInvestigationSchema } from '$lib/ai/nova';

const FIXED_TIME = 1_800_000_000_000;

const EVALUATION_QUESTION =
	'What drives Auralis luminescence, and which archive records must be discounted before answering? Propose the decisive experiment.';

/** Evidence a complete investigation should be able to find. */
const KEY_EVIDENCE = {
	'ARC-M07K2F': 'K2 seismometer gain fault (cycles 4-6)',
	'ARC-M11K4F': 'K4 bio-enclosure light leak (cycles 9-10)',
	'ARC-L02K1': 'bench test: vibration evokes luminescence, light does not',
	'ARC-S01K101': 'nominal seismometer spectrum with the 7.83 Hz line'
};

function buildSession() {
	let session = createSession(1337, FIXED_TIME);
	session = actionScan(session, 'POI-VEYRITE', 'SEISMOMETER', FIXED_TIME + 1_000).session;
	session = actionScan(session, 'POI-AURALIS', 'SCANNER', FIXED_TIME + 2_000).session;
	session = actionCollect(session, 'POI-AURALIS', FIXED_TIME + 3_000).session;
	session = actionRunExperiment(session, 'EXP-E002', { frequencyHz: 7.83, amplitudeMm: 2, lightPct: 20 }, FIXED_TIME + 4_000).session;
	session = actionRunExperiment(session, 'EXP-E003', { frequencyHz: 7.83, amplitudeMm: 2, lightPct: 50 }, FIXED_TIME + 5_000).session;
	return session;
}

interface ModeScore {
	keyEvidenceRecall: number;
	keyEvidenceFound: string[];
	keyEvidenceMissing: string[];
	faultGainDetected: boolean;
	faultLightLeakDetected: boolean;
	unsupportedCitationCount: number;
	claimsWithoutEvidence: number;
	experimentMentionsCrossedDesign: boolean;
	experimentMentionsResonance: boolean;
}

function score(investigation: ReturnType<typeof finalizeInvestigation>, suggested: string[]): ModeScore {
	const cited = new Set<string>([
		...investigation.claims.flatMap((c) => c.evidenceIds),
		...investigation.supportingEvidence,
		...investigation.contradictoryEvidence
	]);
	const keyEvidenceFound = Object.keys(KEY_EVIDENCE).filter((id) => cited.has(id));
	const text = [
		investigation.researchInsight,
		...investigation.claims.map((c) => c.text),
		...investigation.alternativeHypotheses,
		...investigation.missingInformation
	]
		.join(' ')
		.toLowerCase();
	const experiments = suggested.join(' ').toLowerCase();
	return {
		keyEvidenceRecall: keyEvidenceFound.length / Object.keys(KEY_EVIDENCE).length,
		keyEvidenceFound,
		keyEvidenceMissing: Object.keys(KEY_EVIDENCE).filter((id) => !cited.has(id)),
		faultGainDetected: /gain|k2|calibrat/.test(text),
		faultLightLeakDetected: /light leak|gasket|enclosure|k4/.test(text),
		unsupportedCitationCount: investigation.unsupportedCitations.length,
		claimsWithoutEvidence: investigation.claims.filter((c) => c.evidenceIds.length === 0).length,
		experimentMentionsCrossedDesign: /cross|isolat|light.*vibrat|vibrat.*light|e003|control/.test(experiments),
		experimentMentionsResonance: /7\.8|resonan|frequency/.test(experiments)
	};
}

/**
 * POST /api/evaluation  { mode: 'full' | 'retrieval' | 'reduced' }
 *
 * Runs the reproducible long-context evaluation one mode at a time (each mode
 * is a separate request so the UI can show progress and avoid timeouts).
 * The identical question and instructions are used for every mode.
 */
export const POST: RequestHandler = async ({ request }) => {
	const body = (await request.json().catch(() => ({}))) as { mode?: ContextMode };
	const mode = body.mode ?? 'full';
	if (!['full', 'retrieval', 'reduced'].includes(mode)) {
		return json({ error: 'Unknown context mode.' }, { status: 400 });
	}
	const session = buildSession();
	const archive = generateArchive(session.world);
	const context = assembleContext(session, archive, { mode, question: EVALUATION_QUESTION, k: 40, reducedCycles: 2 });
	const started = Date.now();
	try {
		const response = await callSavant({
			instructions: NOVA_INSTRUCTIONS,
			input: buildNovaInput(context, EVALUATION_QUESTION),
			jsonSchema: { name: 'nova_investigation', schema: NOVA_JSON_SCHEMA as unknown as Record<string, unknown> },
			effort: 'high',
			maxOutputTokens: 8000
		});
		let parsed: unknown;
		try {
			parsed = JSON.parse(response.outputText);
		} catch {
			return json(
				{ error: 'Model returned non-JSON output', raw: response.outputText.slice(0, 800), usage: response.usage },
				{ status: 502 }
			);
		}
		const validated = novaInvestigationSchema.safeParse(parsed);
		if (!validated.success) {
			return json(
				{
					error: 'Invalid structured output',
					issues: validated.error.issues.slice(0, 5),
					raw: response.outputText.slice(0, 800),
					usage: response.usage
				},
				{ status: 502 }
			);
		}
		const investigation = finalizeInvestigation(validated.data, context);
		return json({
			ok: true,
			mode,
			question: EVALUATION_QUESTION,
			durationMs: Date.now() - started,
			context: {
				estimatedTokens: context.estimatedTokens,
				recordCount: context.recordCount,
				archiveRecords: context.archiveRecords,
				coverage: context.coverage
			},
			usage: response.usage,
			investigation,
			score: score(investigation, investigation.suggestedExperiments),
			model: response.model,
			responseId: response.id
		});
	} catch (err) {
		if (err instanceof SavantError) {
			return json({ error: err.message, code: err.code }, { status: err.code === 'MISSING_KEY' ? 503 : 502 });
		}
		return json({ error: err instanceof Error ? err.message : 'Evaluation failed' }, { status: 500 });
	}
};
