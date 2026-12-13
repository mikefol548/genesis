// Ambient declaration for the Cloudflare runtime module.
// Bindings are configured in cloudflare.config.ts.
declare module 'cloudflare:workers' {
	export const env: {
		DB?: D1Database;
		ASSETS?: Fetcher;
	};
}
