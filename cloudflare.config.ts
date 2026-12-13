import { bindings, defineConfig } from '@cloudflare/config';

/**
 * Cloudflare build configuration (read by @cloudflare/vite-plugin through
 * adapter-cloudflare). `wrangler.jsonc` remains for the D1 CLI commands.
 */
export default defineConfig({
	worker: {
		name: 'genesis',
		compatibilityDate: '2026-12-08',
		compatibilityFlags: ['nodejs_compat'],
		env: {
			DB: bindings.d1({ name: 'genesis-db' })
		}
	}
});
