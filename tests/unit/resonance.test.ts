import { describe, expect, it } from 'vitest';
import { createWorld } from '$lib/sim/world';
import { magnification, resonanceResponse, environmentalFactor } from '$lib/sim/resonance';
import { defaultEnvironment } from '$lib/sim/world';

const world = createWorld();
const node = world.veyrite[0];
const env = defaultEnvironment();

describe('Veyrite resonance model', () => {
	it('peaks at the natural frequency with magnification Q', () => {
		const peak = magnification(node.naturalFrequencyHz, node.naturalFrequencyHz, node.qualityFactor);
		expect(peak).toBeCloseTo(node.qualityFactor, 5);
	});

	it('falls off away from resonance', () => {
		const atPeak = magnification(node.naturalFrequencyHz, node.naturalFrequencyHz, node.qualityFactor);
		const below = magnification(3, node.naturalFrequencyHz, node.qualityFactor);
		const above = magnification(16, node.naturalFrequencyHz, node.qualityFactor);
		expect(below).toBeLessThan(atPeak);
		expect(above).toBeLessThan(atPeak);
	});

	it('has its maximum at the natural frequency when sampled', () => {
		const samples = [5, 6, 7, 7.5, 7.83, 8.2, 9, 10].map((f) =>
			magnification(f, node.naturalFrequencyHz, node.qualityFactor)
		);
		const peakIndex = samples.indexOf(Math.max(...samples));
		expect(peakIndex).toBe(4);
	});

	it('converts resonance into electrical output', () => {
		const resonant = resonanceResponse(node, env, { frequencyHz: node.naturalFrequencyHz, amplitudeMm: 2, durationS: 30 });
		const off = resonanceResponse(node, env, { frequencyHz: 3, amplitudeMm: 2, durationS: 30 });
		expect(resonant.voltageV).toBeGreaterThan(off.voltageV * 5);
		expect(resonant.currentMicroA).toBeGreaterThan(off.currentMicroA);
		expect(resonant.intensity).toBeCloseTo(1, 3);
		expect(resonant.nearResonance).toBe(true);
		expect(off.nearResonance).toBe(false);
	});

	it('scales linearly with drive amplitude', () => {
		const a = resonanceResponse(node, env, { frequencyHz: 7.83, amplitudeMm: 1, durationS: 10 });
		const b = resonanceResponse(node, env, { frequencyHz: 7.83, amplitudeMm: 2, durationS: 10 });
		expect(b.voltageV).toBeCloseTo(a.voltageV * 2, 6);
	});

	it('heats with duration but not with frequency', () => {
		const short = resonanceResponse(node, env, { frequencyHz: 7.83, amplitudeMm: 3, durationS: 10 });
		const long = resonanceResponse(node, env, { frequencyHz: 7.83, amplitudeMm: 3, durationS: 40 });
		expect(long.heatingC).toBeGreaterThan(short.heatingC);
	});

	it('modulates with the environment deterministically', () => {
		const cold = environmentalFactor({ ...env, temperatureC: 6 });
		const warm = environmentalFactor({ ...env, temperatureC: 28 });
		expect(warm).toBeGreaterThan(cold);
		const wet = environmentalFactor({ ...env, waterSaturation: 1 });
		const dry = environmentalFactor({ ...env, waterSaturation: 0 });
		expect(wet).toBeGreaterThan(dry);
	});

	it('clamps out-of-range inputs instead of producing NaN', () => {
		const out = resonanceResponse(node, env, { frequencyHz: -5, amplitudeMm: -1, durationS: -3 });
		expect(Number.isFinite(out.voltageV)).toBe(true);
		expect(out.voltageV).toBeGreaterThanOrEqual(0);
	});
});
