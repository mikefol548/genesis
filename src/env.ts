import { defineEnvVars } from '@sveltejs/kit/env';

/**
 * Typed environment for Genesis.
 * Private variables are only importable from server code ($app/env/private)
 * and can never appear in the browser bundle.
 *
 * All variables are optional at build time; the Savant adapter reports a
 * clear MISSING_KEY error at request time when SUBQ_API_KEY is absent.
 */
export const variables = defineEnvVars({
	SUBQ_API_KEY: {
		description: 'SubQ API key used server-side for NOVA (Savant 1.4).',
		schema: (value) => value ?? ''
	},
	SUBQ_BASE_URL: {
		description: 'SubQ API base URL.',
		schema: (value) => value ?? 'https://api.subq.ai/v1'
	},
	SUBQ_MODEL: {
		description: 'SubQ model id.',
		schema: (value) => value ?? 'subq-savant-1.4'
	}
});
