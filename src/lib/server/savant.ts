/**
 * Server-side SubQ Savant 1.4 provider adapter.
 *
 * Never imported into the browser bundle. The API key stays in the SvelteKit
 * server environment (SUBQ_API_KEY) and is never returned to the client.
 */
import { SUBQ_API_KEY, SUBQ_BASE_URL, SUBQ_MODEL } from '$app/env/private';

export interface SavantRequest {
	instructions: string;
	input: string;
	/** JSON schema for structured output. */
	jsonSchema?: { name: string; schema: Record<string, unknown> };
	/** Continue a previous response (same dossier only). */
	previousResponseId?: string;
	effort?: 'low' | 'high' | 'max';
	maxOutputTokens?: number;
	/** Stream the response when supported (SSE). */
	stream?: boolean;
}

export interface SavantUsage {
	inputTokens: number;
	outputTokens: number;
	reasoningTokens: number;
	totalTokens: number;
	cachedTokens: number;
}

export interface SavantResponse {
	id: string;
	status: string;
	outputText: string;
	usage: SavantUsage;
	model: string;
}

export class SavantError extends Error {
	constructor(
		message: string,
		public code: 'MISSING_KEY' | 'TIMEOUT' | 'RATE_LIMIT' | 'PROVIDER' | 'PARSE',
		public status?: number
	) {
		super(message);
		this.name = 'SavantError';
	}
}

function config() {
	return {
		apiKey: SUBQ_API_KEY,
		baseUrl: (SUBQ_BASE_URL ?? 'https://api.subq.ai/v1').replace(/\/$/, ''),
		model: SUBQ_MODEL ?? 'subq-savant-1.4'
	};
}

interface SavantApiResponse {
	id: string;
	status: string;
	model?: string;
	output?: { type: string; content?: { type: string; text?: string }[] }[];
	usage?: {
		input_tokens?: number;
		output_tokens?: number;
		total_tokens?: number;
		input_tokens_details?: { cached_tokens?: number };
		output_tokens_details?: { reasoning_tokens?: number };
	};
	error?: { message?: string; code?: string };
}

function extractOutputText(data: SavantApiResponse): string {
	const parts: string[] = [];
	for (const item of data.output ?? []) {
		if (item.type !== 'message') continue;
		for (const c of item.content ?? []) {
			if (c.type === 'output_text' && c.text) parts.push(c.text);
		}
	}
	return parts.join('');
}

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

interface StreamEvent {
	type?: string;
	delta?: string;
	response?: SavantApiResponse;
}

/** Consume a Responses API SSE stream, accumulating output text and usage. */
async function consumeStream(res: Response, model: string): Promise<SavantResponse> {
	if (!res.body) throw new SavantError('Streaming response had no body.', 'PROVIDER');
	const reader = res.body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	let text = '';
	let id = '';
	let status = 'completed';
	let usage: SavantApiResponse['usage'] = {};
	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		buffer += decoder.decode(value, { stream: true });
		const lines = buffer.split('\n');
		buffer = lines.pop() ?? '';
		for (const line of lines) {
			if (!line.startsWith('data:')) continue;
			const payload = line.slice(5).trim();
			if (!payload || payload === '[DONE]') continue;
			let event: StreamEvent;
			try {
				event = JSON.parse(payload) as StreamEvent;
			} catch {
				continue;
			}
			if (event.type === 'response.output_text.delta' && event.delta) text += event.delta;
			if (event.response) {
				id = event.response.id ?? id;
				usage = event.response.usage ?? usage;
				status = event.response.status ?? status;
			}
		}
	}
	const u = usage ?? {};
	return {
		id,
		status,
		outputText: text,
		model,
		usage: {
			inputTokens: u.input_tokens ?? 0,
			outputTokens: u.output_tokens ?? 0,
			reasoningTokens: u.output_tokens_details?.reasoning_tokens ?? 0,
			totalTokens: u.total_tokens ?? 0,
			cachedTokens: u.input_tokens_details?.cached_tokens ?? 0
		}
	};
}

/**
 * Call SubQ Savant through the Responses API.
 * Retries transient failures; respects cancellation through AbortSignal.
 */
export async function callSavant(request: SavantRequest, signal?: AbortSignal): Promise<SavantResponse> {
	const { apiKey, baseUrl, model } = config();
	if (!apiKey) {
		throw new SavantError('SUBQ_API_KEY is not configured on the server.', 'MISSING_KEY');
	}

	const body: Record<string, unknown> = {
		model,
		instructions: request.instructions,
		input: request.input,
		reasoning: { effort: request.effort ?? 'high' },
		max_output_tokens: request.maxOutputTokens ?? 8000
	};
	if (request.previousResponseId) body.previous_response_id = request.previousResponseId;
	if (request.stream) body.stream = true;
	if (request.jsonSchema) {
		body.text = {
			format: {
				type: 'json_schema',
				name: request.jsonSchema.name,
				schema: request.jsonSchema.schema,
				strict: true
			}
		};
	}

	let lastError: unknown;
	for (let attempt = 0; attempt < 3; attempt++) {
		const timeout = AbortSignal.timeout(240_000);
		const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
		try {
			const res = await fetch(`${baseUrl}/responses`, {
				method: 'POST',
				headers: {
					Authorization: `Bearer ${apiKey}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify(body),
				signal: combined
			});
			if (!res.ok) {
				const text = await res.text().catch(() => '');
				if (RETRYABLE.has(res.status) && attempt < 2) {
					await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
					continue;
				}
				const code = res.status === 429 ? 'RATE_LIMIT' : 'PROVIDER';
				throw new SavantError(`SubQ API error ${res.status}: ${text.slice(0, 300)}`, code, res.status);
			}
			if (request.stream) {
				return await consumeStream(res, model);
			}
			const data = (await res.json()) as SavantApiResponse;
			if (data.error) throw new SavantError(data.error.message ?? 'Provider error', 'PROVIDER');
			const usage = data.usage ?? {};
			return {
				id: data.id,
				status: data.status,
				outputText: extractOutputText(data),
				model: data.model ?? model,
				usage: {
					inputTokens: usage.input_tokens ?? 0,
					outputTokens: usage.output_tokens ?? 0,
					reasoningTokens: usage.output_tokens_details?.reasoning_tokens ?? 0,
					totalTokens: usage.total_tokens ?? 0,
					cachedTokens: usage.input_tokens_details?.cached_tokens ?? 0
				}
			};
		} catch (err) {
			lastError = err;
			if (err instanceof SavantError) throw err;
			if (signal?.aborted) throw new SavantError('Request cancelled.', 'TIMEOUT');
			if (attempt < 2) {
				await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
				continue;
			}
		}
	}
	const message = lastError instanceof Error ? lastError.message : 'Unknown provider failure';
	throw new SavantError(`SubQ request failed: ${message}`, 'PROVIDER');
}
