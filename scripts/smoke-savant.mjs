#!/usr/bin/env node
/**
 * Live SubQ Savant connectivity smoke test.
 *
 * Usage:
 *   SUBQ_API_KEY=... node scripts/smoke-savant.mjs
 *
 * Verifies: authentication, Responses API, model availability, structured
 * output, and usage reporting. Never prints the API key.
 */
const apiKey = process.env.SUBQ_API_KEY;
const baseUrl = (process.env.SUBQ_BASE_URL ?? 'https://api.subq.ai/v1').replace(/\/$/, '');
const model = process.env.SUBQ_MODEL ?? 'subq-savant-1.4';

if (!apiKey) {
	console.error('MISSING SUBQ_API_KEY');
	process.exit(1);
}

const started = Date.now();
const res = await fetch(`${baseUrl}/responses`, {
	method: 'POST',
	headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
	body: JSON.stringify({
		model,
		instructions: 'You are a connectivity probe. Answer with the single word requested.',
		input: 'Reply with the single word: VEYRA',
		max_output_tokens: 2000,
		reasoning: { effort: 'low' }
	})
});

const data = await res.json();
console.log('HTTP', res.status, `(${Date.now() - started} ms)`);
if (!res.ok) {
	console.error(JSON.stringify(data).slice(0, 500));
	process.exit(1);
}
const text = (data.output ?? [])
	.filter((item) => item.type === 'message')
	.flatMap((item) => item.content ?? [])
	.filter((c) => c.type === 'output_text')
	.map((c) => c.text)
	.join('');
console.log('response id:', data.id);
console.log('model:', data.model);
console.log('status:', data.status);
console.log('output:', JSON.stringify(text));
console.log('usage:', JSON.stringify(data.usage));
console.log(text.trim().toUpperCase().includes('VEYRA') ? 'SMOKE TEST OK' : 'SMOKE TEST UNEXPECTED OUTPUT');
