import { describe, expect, it } from 'vitest';
import { createWorld } from '$lib/sim/world';
import { getExperimentDefinition, runExperiment, getMeasurement, validateParameters } from '$lib/sim/experiments';

const world = createWorld();

describe('Experiment execution', () => {
	it('E001 shows a resonant voltage peak near the basin frequency', () => {
		const def = getExperimentDefinition('EXP-E001')!;
		const atResonance = runExperiment(world, def, { frequencyHz: 7.83, amplitudeMm: 2, durationS: 20 }, 1, 1000);
		const offResonance = runExperiment(world, def, { frequencyHz: 4, amplitudeMm: 2, durationS: 20 }, 2, 1000);
		expect(getMeasurement(atResonance, 'voltageV')!).toBeGreaterThan(getMeasurement(offResonance, 'voltageV')! * 4);
		expect(getMeasurement(atResonance, 'resonanceIntensity')!).toBeGreaterThan(0.9);
	});

	it('E002 shows maximum Auralis luminescence near resonance', () => {
		const def = getExperimentDefinition('EXP-E002')!;
		const resonant = runExperiment(world, def, { frequencyHz: 7.83, amplitudeMm: 2, lightPct: 30 }, 3, 1000);
		const off = runExperiment(world, def, { frequencyHz: 3, amplitudeMm: 2, lightPct: 30 }, 4, 1000);
		expect(getMeasurement(resonant, 'luminescenceLux')!).toBeGreaterThan(getMeasurement(off, 'luminescenceLux')!);
		expect(getMeasurement(resonant, 'latencyMs')!).toBeLessThan(getMeasurement(off, 'latencyMs')!);
	});

	it('E003 isolates vibration from light at resonance', () => {
		const def = getExperimentDefinition('EXP-E003')!;
		const run = runExperiment(world, def, { frequencyHz: 7.83, amplitudeMm: 2, lightPct: 50 }, 5, 1000);
		const vib = getMeasurement(run, 'vibrationEffectLux')!;
		const light = getMeasurement(run, 'lightEffectLux')!;
		expect(vib).toBeGreaterThan(0.35);
		expect(Math.abs(light)).toBeLessThan(vib * 0.65);
	});

	it('E003 at off-resonance does not satisfy the discovery predicate', () => {
		const def = getExperimentDefinition('EXP-E003')!;
		const run = runExperiment(world, def, { frequencyHz: 3, amplitudeMm: 2, lightPct: 50 }, 6, 1000);
		expect(getMeasurement(run, 'vibrationEffectLux')!).toBeLessThan(0.35);
	});

	it('rejects out-of-range parameters with actionable errors', () => {
		const def = getExperimentDefinition('EXP-E001')!;
		const bad = validateParameters(def, { frequencyHz: 200, amplitudeMm: 2, durationS: 20 });
		expect(bad.ok).toBe(false);
		expect(bad.errors.join(' ')).toContain('Drive frequency');
		const missing = validateParameters(def, { frequencyHz: 7 });
		expect(missing.ok).toBe(false);
		expect(missing.errors.length).toBeGreaterThan(0);
	});

	it('records provenance and immutable parameters on every run', () => {
		const def = getExperimentDefinition('EXP-E001')!;
		const params = { frequencyHz: 7.8, amplitudeMm: 2, durationS: 20 };
		const run = runExperiment(world, def, params, 9, 1234);
		expect(run.provenance.simVersion).toBe('1.0.0');
		expect(run.provenance.worldSeed).toBe(world.seed);
		expect(run.parameters).toEqual(params);
		expect(run.id).toBe('RUN-E001-0009');
	});

	it('never leaks hidden world fields into run output', () => {
		const def = getExperimentDefinition('EXP-E002')!;
		const run = runExperiment(world, def, { frequencyHz: 7.83, amplitudeMm: 2, lightPct: 10 }, 10, 1000);
		const serialized = JSON.stringify(run);
		for (const hidden of ['piezoGain', 'qualityFactor', 'naturalFrequencyHz', 'traits', 'coupling', 'biofilmCoverage']) {
			expect(serialized).not.toContain(hidden);
		}
	});
});
