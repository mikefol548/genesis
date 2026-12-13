import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	return json({
		ok: true,
		app: 'genesis',
		simVersion: '1.0.0',
		time: new Date().toISOString()
	});
};
