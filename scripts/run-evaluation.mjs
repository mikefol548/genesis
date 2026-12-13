/**
 * Runs the reproducible long-context evaluation against a local Genesis server
 * and saves the verbatim results (including failures) to docs/evaluation/.
 *
 * Usage: node scripts/run-evaluation.mjs [baseUrl]
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.argv[2] ?? process.env.GENESIS_URL ?? 'http://localhost:5173';
const MODES = ['full', 'retrieval', 'reduced'];
const out = { startedAt: new Date().toISOString(), baseUrl: BASE, question: null, modes: {} };

mkdirSync('docs/evaluation', { recursive: true });

for (const mode of MODES) {
	const started = Date.now();
	process.stdout.write(`\n=== ${mode.toUpperCase()} ===\n`);
	try {
		const res = await fetch(`${BASE}/api/evaluation`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ mode })
		});
		const data = await res.json();
		out.question = data.question ?? out.question;
		out.modes[mode] = res.ok
			? {
					ok: true,
					durationMs: Date.now() - started,
					context: data.context,
					usage: data.usage,
					score: data.score,
					investigation: data.investigation,
					responseId: data.responseId
				}
			: { ok: false, status: res.status, error: data.error };
		if (res.ok) {
			console.log(`context ≈ ${data.context.estimatedTokens} tokens, ${data.context.recordCount} records, coverage ${(data.context.coverage * 100).toFixed(1)}%`);
			console.log(`usage: in ${data.usage.inputTokens} out ${data.usage.outputTokens} (reasoning ${data.usage.reasoningTokens})`);
			console.log(`key evidence recall: ${(data.score.keyEvidenceRecall * 100).toFixed(0)}% → ${data.score.keyEvidenceFound.join(', ') || 'none'}`);
			console.log(`gain fault: ${data.score.faultGainDetected} · light leak: ${data.score.faultLightLeakDetected} · unsupported: ${data.score.unsupportedCitationCount}`);
			console.log(`insight: ${data.investigation.researchInsight.slice(0, 300)}…`);
		} else {
			console.log('FAILED:', res.status, data.error);
		}
	} catch (err) {
		out.modes[mode] = { ok: false, error: err instanceof Error ? err.message : String(err) };
		console.log('FAILED:', out.modes[mode].error);
	}
}

out.finishedAt = new Date().toISOString();
writeFileSync('docs/evaluation/results.json', JSON.stringify(out, null, 2) + '\n');
console.log('\nSaved docs/evaluation/results.json');
