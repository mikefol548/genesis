import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1';
import * as schema from './schema';

export type GenesisDb = DrizzleD1Database<typeof schema>;

/**
 * Build a Drizzle client from the Cloudflare runtime binding.
 *
 * SvelteKit 3's Cloudflare adapter exposes bindings on the
 * `cloudflare:workers` module rather than `event.platform`. Returns null
 * outside the Cloudflare runtime (plain node/vitest), so callers degrade
 * gracefully to local persistence.
 */
export async function getDb(): Promise<GenesisDb | null> {
	try {
		const { env } = await import('cloudflare:workers');
		const db = env?.DB;
		if (!db) return null;
		return drizzle(db, { schema });
	} catch {
		return null;
	}
}

export { schema };
