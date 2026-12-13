import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db';
import { loadExpedition, saveExpedition } from '$lib/server/db/repository';
import type { GameSession } from '$lib/domain/types';
import { deserializeSession } from '$lib/game/session';

/** POST /api/expedition · persist an expedition snapshot to D1. */
export const POST: RequestHandler = async ({ request }) => {
	const db = await getDb();
	if (!db) {
		return json({ error: 'D1 is not available in this environment; the expedition is saved locally.', code: 'NO_D1' }, { status: 503 });
	}
	let session: GameSession | null = null;
	try {
		const body = (await request.json()) as { session?: unknown };
		session = typeof body.session === 'string' ? deserializeSession(body.session) : (body.session as GameSession);
	} catch {
		return json({ error: 'Invalid expedition payload.' }, { status: 400 });
	}
	if (!session?.meta?.id) return json({ error: 'Invalid expedition payload.' }, { status: 400 });
	await saveExpedition(db, session);
	return json({ ok: true, id: session.meta.id, savedAt: session.meta.savedAt });
};

/** GET /api/expedition?id=… · load a stored expedition. */
export const GET: RequestHandler = async ({ url }) => {
	const db = await getDb();
	if (!db) return json({ error: 'D1 is not available in this environment.', code: 'NO_D1' }, { status: 503 });
	const id = url.searchParams.get('id');
	if (!id) return json({ error: 'Missing expedition id.' }, { status: 400 });
	const stored = await loadExpedition(db, id);
	if (!stored) return json({ error: 'Expedition not found.' }, { status: 404 });
	return json({ ok: true, expedition: stored });
};
