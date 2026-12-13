/**
 * Genesis 2.0 long-context evaluation runner.
 *
 * Runs the same questions against four dossier configurations and saves every
 * raw result (including failures) to docs/evaluation/v2/.
 *
 * Usage: node scripts/run-evaluation.mjs [baseUrl]
 */
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';

const BASE = process.argv[2] ?? process.env.GENESIS_URL ?? 'http://localhost:5173';
const OUT_DIR = 'docs/evaluation/v2';
mkdirSync(OUT_DIR, { recursive: true });

const CONFIGS = [
	{ id: 'full', mode: 'full', k: undefined },
	{ id: 'retrieval300', mode: 'retrieval', k: 300 },
	{ id: 'retrieval40', mode: 'retrieval', k: 40 },
	{ id: 'reduced', mode: 'reduced' }
];

// Bounded matrix: full + generous RAG on every question; cheap baselines on Q1/Q4.
const MATRIX = [
	['Q1', 'full'], ['Q1', 'retrieval300'], ['Q1', 'retrieval40'], ['Q1', 'reduced'],
	['Q2', 'full'], ['Q2', 'retrieval300'],
	['Q3', 'full'], ['Q3', 'retrieval300'],
	['Q4', 'full'], ['Q4', 'retrieval300'], ['Q4', 'reduced']
];

const summary = [];
for (const [questionId, configId] of MATRIX) {
	const config = CONFIGS.find((c) => c.id === configId);
	const path = `${OUT_DIR}/${questionId}_${configId}.json`;
	if (existsSync(path)) {
		const existing = JSON.parse(readFileSync(path, 'utf8'));
		summary.push({ questionId, configId, cached: true, ok: existing.ok, tokens: existing.usage?.inputTokens, recall: existing.score?.keyEvidenceRecall });
		console.log(`${questionId}/${configId}: already saved, skipped`);
		continue;
	}
	process.stdout.write(`${questionId}/${configId} … `);
	const started = Date.now();
	try {
		const res = await fetch(`${BASE}/api/evaluation`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ mode: config.mode, k: config.k, questionId })
		});
		const data = await res.json();
		const record = res.ok
			? {
					ok: true,
					questionId,
					configId,
					mode: config.mode,
					k: config.k ?? null,
					question: data.question,
					durationMs: Date.now() - started,
					context: data.context,
					usage: data.usage,
					score: data.score,
					investigation: data.investigation,
					responseId: data.responseId,
					model: data.model,
					recordedAt: new Date().toISOString()
				}
			: { ok: false, questionId, configId, status: res.status, error: data.error, recordedAt: new Date().toISOString() };
		writeFileSync(path, JSON.stringify(record, null, 2) + '\n');
		summary.push({ questionId, configId, ok: record.ok, tokens: record.usage?.inputTokens, recall: record.score?.keyEvidenceRecall });
		console.log(record.ok ? `${record.usage.inputTokens} in · recall ${((record.score.keyEvidenceRecall ?? 0) * 100).toFixed(0)}%` : `FAILED ${record.error}`);
	} catch (err) {
		const record = { ok: false, questionId, configId, error: err instanceof Error ? err.message : String(err) };
		writeFileSync(path, JSON.stringify(record, null, 2) + '\n');
		summary.push({ questionId, configId, ok: false });
		console.log('NETWORK FAILURE', record.error);
	}
}
writeFileSync(`${OUT_DIR}/INDEX.json`, JSON.stringify({ generatedAt: new Date().toISOString(), base: BASE, matrix: MATRIX, summary }, null, 2) + '\n');
console.log('\\nSaved index to', `${OUT_DIR}/INDEX.json`);
