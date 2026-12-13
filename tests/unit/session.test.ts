import { describe, expect, it } from 'vitest';
import { createSession, actionCollect, actionRecharge, actionScan, serializeSession, deserializeSession } from '$lib/game/session';

const T0 = 1_800_000_000_000;

describe('Expedition session', () => {
	it('round-trips through serialization (save/resume)', () => {
		let session = createSession(1337, T0);
		session = actionScan(session, 'POI-VEYRITE', 'SCANNER', T0 + 1).session;
		const raw = serializeSession(session);
		const restored = deserializeSession(raw);
		expect(restored).not.toBeNull();
		expect(restored!.observations.length).toBe(1);
		expect(restored!.sequence).toBe(session.sequence);
		expect(JSON.stringify(restored!.world)).toEqual(JSON.stringify(session.world));
	});

	it('rejects an incompatible save version', () => {
		const raw = JSON.stringify({ version: 99, world: {}, inventory: {} });
		expect(deserializeSession(raw)).toBeNull();
	});

	it('spends energy on scans and does not go below zero', () => {
		let session = createSession(1337, T0);
		for (let i = 0; i < 60; i++) {
			session = actionScan(session, 'POI-VEYRITE', 'SCANNER', T0 + i).session;
		}
		expect(session.inventory.energy).toBe(0);
		const blocked = actionScan(session, 'POI-VEYRITE', 'SCANNER', T0 + 100);
		expect(blocked.ok).toBe(false);
		expect(blocked.message).toContain('energy');
	});

	it('recharges at the station', () => {
		let session = createSession(1337, T0);
		session = actionScan(session, 'POI-VEYRITE', 'SCANNER', T0 + 1).session;
		expect(session.inventory.energy).toBe(98);
		session = actionRecharge(session, T0 + 2).session;
		expect(session.inventory.energy).toBe(100);
	});

	it('enforces sample capacity', () => {
		let session = createSession(1337, T0);
		for (let i = 0; i < 6; i++) {
			const r = actionCollect(session, 'POI-LITHARA', T0 + i);
			expect(r.ok).toBe(true);
			session = r.session;
		}
		const seventh = actionCollect(session, 'POI-LITHARA', T0 + 10);
		expect(seventh.ok).toBe(false);
		expect(seventh.message).toContain('capacity');
		expect(session.specimens.length).toBe(6);
	});

	it('appends every recorded action to the dossier immutably', () => {
		let session = createSession(1337, T0);
		const before = session.dossier.length;
		session = actionScan(session, 'POI-KORU', 'BIOASSAY', T0 + 1).session;
		expect(session.dossier.length).toBe(before + 1);
		expect(session.dossier[0].provenance.simVersion).toBe('1.0.0');
		expect(session.dossier[0].sourceId).toBe(session.observations[0].id);
	});
});
