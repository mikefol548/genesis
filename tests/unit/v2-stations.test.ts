import { describe, expect, it } from 'vitest';
import { createSession } from '$lib/game/session';
import { ensureV2 } from '$lib/v2/session';
import { actionAdvanceEcology, actionDeployStation } from '$lib/v2/actions';

const T0 = 1_800_000_000_000;

function base() {
	return ensureV2(createSession(1337, T0));
}

describe('V2 autonomous stations', () => {
	it('deploys a durable probe with an energy cost', () => {
		const session = base();
		const res = actionDeployStation(session, 'POI-VEYRITE', 'La Veine de Verre', T0 + 1);
		expect(res.ok).toBe(true);
		expect(res.session.inventory.energy).toBe(85);
		expect(res.session.v2?.stations.length).toBe(1);
		expect(res.session.v2?.stations[0].id).toBe('STA-0001');
		expect(res.session.dossier.at(-1)?.kind).toBe('station');
	});

	it('refuses a second station on the same site', () => {
		const first = actionDeployStation(base(), 'POI-VEYRITE', 'La Veine de Verre', T0 + 1);
		const second = actionDeployStation(first.session, 'POI-VEYRITE', 'La Veine de Verre', T0 + 2);
		expect(second.ok).toBe(false);
		expect(second.session.v2?.stations.length).toBe(1);
	});

	it('records measurements at every ecological cycle', () => {
		let session = actionDeployStation(base(), 'POI-VEYRITE', 'La Veine de Verre', T0 + 1).session;
		session = actionAdvanceEcology(session, 3, T0 + 2).session;
		session = actionAdvanceEcology(session, 2, T0 + 3).session;
		const station = session.v2!.stations[0];
		expect(station.readings.length).toBe(2);
		const keys = station.readings[0].measurements.map((m) => m.key);
		expect(keys).toEqual(expect.arrayContaining(['temperatureC', 'pressureBar', 'substrateHz', 'biomass']));
		expect(station.lastTick).toBeGreaterThan(0);
	});

	it('is deterministic', () => {
		const session = actionDeployStation(base(), 'POI-KORU', 'Creux de Pâture', T0 + 1).session;
		const a = actionAdvanceEcology(session, 4, T0 + 2);
		const b = actionAdvanceEcology(session, 4, T0 + 2);
		expect(a.session.v2?.stations).toEqual(b.session.v2?.stations);
	});

	it('keeps the history of distant regions while the player is away', () => {
		const session = base();
		const before = Object.fromEntries(
			Object.entries(session.v2!.worldRegions.states).map(([id, st]) => [id, st.history.length])
		);
		const advanced = actionAdvanceEcology(session, 2, T0 + 2).session;
		for (const [id, st] of Object.entries(advanced.v2!.worldRegions.states)) {
			if (id === advanced.v2!.worldRegions.currentRegionId) {
				expect(st.history.length).toBeGreaterThan(before[id]);
			} else {
				expect(st.history.length).toBeGreaterThan(before[id]);
				expect(st.tick).toBe(2);
			}
		}
	});
});
