import { describe, expect, it } from 'vitest';
import { createWorld, BASIN_RESONANCE_HZ, GENESIS_SEED } from '$lib/sim/world';
import { scanPoi } from '$lib/services/observations';
import { runExperiment, getExperimentDefinition } from '$lib/sim/experiments';
import { SHALLOWS_POIS } from '$lib/sim/world';

describe('World Engine determinism', () => {
	it('produces identical world state for the same seed', () => {
		const a = createWorld(GENESIS_SEED);
		const b = createWorld(GENESIS_SEED);
		expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
	});

	it('produces different measurement noise for a different seed', () => {
		const a = createWorld(1337);
		const b = createWorld(4242);
		const poi = SHALLOWS_POIS[1];
		const oa = scanPoi(a, poi, 'SCANNER', 1, 1000);
		const ob = scanPoi(b, poi, 'SCANNER', 1, 1000);
		expect(JSON.stringify(oa.measurements)).not.toEqual(JSON.stringify(ob.measurements));
	});

	it('repeats an identical scan exactly', () => {
		const world = createWorld();
		const poi = SHALLOWS_POIS[0];
		const a = scanPoi(world, poi, 'SEISMOMETER', 7, 5000);
		const b = scanPoi(world, poi, 'SEISMOMETER', 7, 5000);
		expect(a).toEqual(b);
	});

	it('repeats an identical experiment exactly', () => {
		const world = createWorld();
		const def = getExperimentDefinition('EXP-E001')!;
		const params = { frequencyHz: 7.8, amplitudeMm: 2, durationS: 20 };
		const a = runExperiment(world, def, params, 3, 1000);
		const b = runExperiment(world, def, params, 3, 1000);
		expect(a).toEqual(b);
	});

	it('is independent of wall-clock time (timestamp is an explicit input)', () => {
		const world = createWorld();
		const def = getExperimentDefinition('EXP-E002')!;
		const params = { frequencyHz: 7.83, amplitudeMm: 2, lightPct: 30 };
		const a = runExperiment(world, def, params, 4, 111);
		const b = runExperiment(world, def, params, 4, 111);
		expect(a.measurements).toEqual(b.measurements);
		expect(a.provenance.worldSeed).toBe(GENESIS_SEED);
	});

	it('exposes the basin resonance as the hidden natural frequency', () => {
		const world = createWorld();
		expect(world.veyrite[0].naturalFrequencyHz).toBe(BASIN_RESONANCE_HZ);
	});
});
